require('dotenv').config();

const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
const { promisify } = require('util');
const nodemailer = require('nodemailer');
const catalog = require('./catalog');
const { getProductOptions } = require('./public/product-options');

const app = express();
const PORT = process.env.PORT || 3000;
const db = new sqlite3.Database(process.env.DATABASE_PATH || path.join(__dirname, 'grocery.db'));
const scrypt = promisify(crypto.scrypt);
const demoAccountsEnabled = process.env.NODE_ENV !== 'production' && process.env.ENABLE_DEMO_ACCOUNTS !== 'false';
const otpChallenges = new Map();
const otpRequestsByEmail = new Map();
const otpRequestsByIp = new Map();
const otpHashKey = crypto.randomBytes(32);
const otpChallengeLifetimeMs = 10 * 60 * 1000;
const demoCustomerAccount = {
  name: 'Customer',
  email: 'customer@smartbasket.demo',
  password: 'SmartBasketCustomer2026!'
};
const demoPrivilegedAccounts = {
  admin: {
    email: 'admin@smartbasket.demo',
    password: 'SmartBasketAdminDemo2026!',
    name: 'Admin'
  },
  vendor: {
    email: 'vendor@smartbasket.demo',
    password: 'SmartBasketVendorDemo2026!',
    name: 'Vendor'
  }
};

app.use(cors());
app.use(express.json());
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use('/vendor/mediapipe', express.static(path.join(__dirname, 'node_modules', '@mediapipe', 'face_detection')));
app.use(express.static(path.join(__dirname, 'public')));

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function createOtpTransporter() {
  const host = process.env.SMTP_HOST;
  const from = process.env.SMTP_FROM;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASS;

  if (!host || !from || !Number.isInteger(port) || port < 1 || port > 65535 || Boolean(user) !== Boolean(password)) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === 'true',
    ...(user ? { auth: { user, pass: password } } : {})
  });
}

function getDemoExpiryDate(category, productIndex) {
  const normalizedCategory = String(category || '').toLowerCase();
  let shelfLifeDays;
  if (normalizedCategory.includes('vegetable') || normalizedCategory.includes('leafy') || normalizedCategory === 'green') {
    shelfLifeDays = 2 + ((productIndex * 5) % 13);
  } else if (normalizedCategory.includes('fruit')) {
    shelfLifeDays = 3 + ((productIndex * 7) % 19);
  } else if (normalizedCategory.includes('dairy') || normalizedCategory.includes('egg') || normalizedCategory.includes('protein')) {
    shelfLifeDays = 3 + ((productIndex * 11) % 18);
  } else if (normalizedCategory.includes('bakery')) {
    shelfLifeDays = 3 + ((productIndex * 5) % 18);
  } else if (normalizedCategory.includes('beverage')) {
    shelfLifeDays = 14 + ((productIndex * 13) % 90);
  } else if (normalizedCategory.includes('household') || normalizedCategory.includes('home care')) {
    shelfLifeDays = 180 + ((productIndex * 23) % 366);
  } else {
    shelfLifeDays = 90 + ((productIndex * 23) % 366);
  }

  const expiryDate = new Date();
  expiryDate.setUTCHours(0, 0, 0, 0);
  expiryDate.setUTCDate(expiryDate.getUTCDate() + shelfLifeDays);
  return expiryDate.toISOString().slice(0, 10);
}

function getCatalogPrice(name, category, productIndex) {
  const normalizedName = String(name || '').toLowerCase();
  const normalizedCategory = String(category || '').toLowerCase();
  const categoryRanges = [
    { match: 'grains, flours & millets', min: 45, max: 320 },
    { match: 'pulses, dals & lentils', min: 65, max: 280 },
    { match: 'vegetables & fresh produce', min: 25, max: 180 },
    { match: 'fruits & berries', min: 45, max: 450 },
    { match: 'dairy, refrigerated & eggs', min: 35, max: 280 },
    { match: 'spices, seeds & seasonings', min: 25, max: 240 },
    { match: 'oils, sweeteners & condiments', min: 70, max: 650 },
    { match: 'snacks, bakery & beverages', min: 30, max: 360 },
    { match: 'household & personal care', min: 45, max: 550 }
  ];
  const range = categoryRanges.find((item) => normalizedCategory === item.match) || { min: 35, max: 300 };
  let price = range.min + ((productIndex * 47 + name.length * 13) % (range.max - range.min + 1));

  if (/\b(almonds|cashews|pistachios|avocado|blueberries|raspberries|blackberries|cherries|maple syrup|olive oil|ghee|saffron)\b/.test(normalizedName)) {
    price = Math.max(price, Math.round(range.max * 0.65));
  } else if (/\b(milk|curd|buttermilk|lassi|bread|bun|poha|semolina|sugar|salt|potato|onion|carrot|banana)\b/.test(normalizedName)) {
    price = Math.min(price, Math.round(range.min + (range.max - range.min) * 0.45));
  }

  return Math.round(price / 5) * 5;
}

function consumeOtpRateLimit(limits, key, maximum, windowMs, now) {
  const recentRequests = (limits.get(key) || []).filter((timestamp) => now - timestamp < windowMs);
  if (recentRequests.length >= maximum) {
    limits.set(key, recentRequests);
    return false;
  }
  recentRequests.push(now);
  limits.set(key, recentRequests);
  return true;
}

function pruneOtpStorage(now) {
  for (const [key, challenge] of otpChallenges) {
    if (challenge.expiresAt <= now) otpChallenges.delete(key);
  }
  for (const [key, timestamps] of otpRequestsByEmail) {
    const recentRequests = timestamps.filter((timestamp) => now - timestamp < 15 * 60 * 1000);
    if (recentRequests.length) otpRequestsByEmail.set(key, recentRequests);
    else otpRequestsByEmail.delete(key);
  }
  for (const [key, timestamps] of otpRequestsByIp) {
    const recentRequests = timestamps.filter((timestamp) => now - timestamp < 15 * 60 * 1000);
    if (recentRequests.length) otpRequestsByIp.set(key, recentRequests);
    else otpRequestsByIp.delete(key);
  }
}

function hashLoginOtp(email, role, code) {
  return crypto.createHmac('sha256', otpHashKey).update(`${email}:${role}:${code}`).digest();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

async function verifyPassword(password, storedPassword) {
  if (storedPassword.startsWith('scrypt$')) {
    const [, saltHex, hashHex] = storedPassword.split('$');
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(hashHex, 'hex');
    const actual = await scrypt(password, salt, expected.length);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  }
  return password === storedPassword;
}

async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  await run('INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)', [userId, tokenHash, expiresAt]);
  return token;
}

async function authenticate(req, res, next) {
  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer ([a-f0-9]{64})$/i);
  if (!match) return res.status(401).json({ success: false, message: 'Please log in again.' });

  try {
    const tokenHash = crypto.createHash('sha256').update(match[1]).digest('hex');
    const session = await get(
      `SELECT u.id, u.name, u.email, u.role, u.avatar
       FROM user_sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND datetime(s.expires_at) > datetime('now')`,
      [tokenHash]
    );
    if (!session) return res.status(401).json({ success: false, message: 'Your session expired. Please log in again.' });
    req.user = session;
    req.sessionTokenHash = tokenHash;
    next();
  } catch (error) {
    console.error('Session validation failed:', error);
    res.status(500).json({ success: false, message: 'Could not validate your session.' });
  }
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ success: false, message: 'Your account does not have permission for this action.' });
    }
    next();
  };
}

async function provisionPrivilegedAccount(role) {
  const prefix = role.toUpperCase();
  const email = String(process.env[`${prefix}_EMAIL`] || '').trim().toLowerCase();
  const password = process.env[`${prefix}_PASSWORD`];
  const name = String(process.env[`${prefix}_NAME`] || role).trim();
  if (!email && !password) return;
  if (!email || !password || password.length < 12) {
    console.warn(`${prefix}_EMAIL and ${prefix}_PASSWORD are incomplete or invalid; ${role} demo login will remain available.`);
    return;
  }

  const existing = await get('SELECT id FROM users WHERE email = ?', [email]);
  const passwordHash = await hashPassword(password);
  if (existing) {
    await run(
      'UPDATE users SET name = ?, password = ?, role = ?, avatar = ? WHERE id = ?',
      [name, passwordHash, role, role === 'admin' ? '📦' : '🏷️', existing.id]
    );
  } else {
    await run(
      'INSERT INTO users (name, email, password, role, phone, avatar) VALUES (?, ?, ?, ?, ?, ?)',
      [name, email, passwordHash, role, '', role === 'admin' ? '📦' : '🏷️']
    );
  }
}

async function provisionDemoPrivilegedAccount(role) {
  const prefix = role.toUpperCase();
  const email = String(process.env[`${prefix}_EMAIL`] || '').trim();
  const password = process.env[`${prefix}_PASSWORD`];
  if (email && password && password.length >= 12) return;
  const account = demoPrivilegedAccounts[role];
  const existing = await get('SELECT id, role FROM users WHERE email = ?', [account.email]);
  if (existing && existing.role !== role) {
    throw new Error(`Demo ${role} account email is already assigned to a different account role.`);
  }

  const passwordHash = await hashPassword(account.password);
  if (existing) {
    await run(
      'UPDATE users SET name = ?, password = ?, avatar = ? WHERE id = ?',
      [account.name, passwordHash, role === 'admin' ? '📦' : '🏷️', existing.id]
    );
  } else {
    await run(
      'INSERT INTO users (name, email, password, role, phone, avatar) VALUES (?, ?, ?, ?, ?, ?)',
      [account.name, account.email, passwordHash, role, '', role === 'admin' ? '📦' : '🏷️']
    );
  }
}

async function provisionDemoCustomerAccount() {
  const passwordHash = await hashPassword(demoCustomerAccount.password);
  const existing = await get('SELECT id, role FROM users WHERE email = ?', [demoCustomerAccount.email]);
  if (existing) {
    await run(
      'UPDATE users SET name = ?, password = ?, role = ?, avatar = ? WHERE id = ?',
      [demoCustomerAccount.name, passwordHash, 'user', '👤', existing.id]
    );
  } else {
    await run(
      'INSERT INTO users (name, email, password, role, phone, avatar) VALUES (?, ?, ?, ?, ?, ?)',
      [demoCustomerAccount.name, demoCustomerAccount.email, passwordHash, 'user', '', '👤']
    );
  }
}

async function createOrderRecord({
  userId,
  cart,
  total,
  paymentMethod,
  paymentStatus,
  address,
  paymentReference,
  paymentIntentId,
  orderStatus = 'Confirmed',
  paymentIntentStatus = 'Paid'
}) {
  await run('BEGIN IMMEDIATE');
  try {
    const order = await run(
      `INSERT INTO orders (user_id, total, status, payment_method, delivery_address, tracking)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, total, orderStatus, paymentMethod, address, `DLV-${crypto.randomInt(100000, 1000000)}`]
    );

    for (const item of cart) {
      await run(
        'INSERT INTO order_items (order_id, product_id, quantity, price, expiry_date, variant) VALUES (?, ?, ?, ?, ?, ?)',
        [order.id, item.id, item.quantity, item.price, item.expiryDate, item.variant]
      );
    }

    await run(
      'INSERT INTO payments (order_id, method, amount, status, reference) VALUES (?, ?, ?, ?, ?)',
      [order.id, paymentMethod, total, paymentStatus, paymentReference || (paymentStatus === 'Paid' ? `PAY-${Date.now()}` : '')]
    );
    if (paymentIntentId) {
      const intentUpdate = await run(
        'UPDATE payment_intents SET status = ?, placed_order_id = ? WHERE id = ? AND status = ?',
        [paymentIntentStatus, order.id, paymentIntentId, 'Pending']
      );
      if (intentUpdate.changes !== 1) {
        const error = new Error('This payment has already been processed.');
        error.statusCode = 409;
        throw error;
      }
    }
    await run('COMMIT');
    return { id: order.id, tracking: `DLV-${order.id}` };
  } catch (error) {
    await run('ROLLBACK');
    throw error;
  }
}

async function getPricedCart(cart) {
  if (!Array.isArray(cart) || cart.length === 0 || cart.length > 100) {
    const error = new Error('Cart is empty or invalid.');
    error.statusCode = 400;
    throw error;
  }

  const normalized = [];
  for (const item of cart) {
    const id = Number(item.id);
    const quantity = Number(item.quantity);
    if (!Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(quantity) || quantity <= 0 || quantity > 100) {
      const error = new Error('Cart contains an invalid product or quantity.');
      error.statusCode = 400;
      throw error;
    }

    const product = await get(
      `SELECT id, name, category, price, unit, expiry_date
       FROM products
       WHERE id = ?
         AND name IS NOT NULL AND trim(name) <> ''
         AND (expiry_date IS NULL OR date(expiry_date) >= date('now'))`,
      [id]
    );
    if (!product) {
      const error = new Error('A product in your cart is no longer available or has expired. Refresh your cart and try again.');
      error.statusCode = 400;
      throw error;
    }
    if (!Number.isFinite(Number(product.price)) || Number(product.price) <= 0) {
      const error = new Error(`${product.name} has no saved price. Please contact the store.`);
      error.statusCode = 409;
      throw error;
    }
    const productOptions = getProductOptions(product);
    const options = productOptions.options;
    const variant = item.variantKey
      ? options.find((option) => option.key === item.variantKey)
      : options.find((option) => option.key === productOptions.defaultKey);
    if (!variant) {
      const error = new Error('A product size in your cart is no longer available. Please refresh your cart and try again.');
      error.statusCode = 400;
      throw error;
    }
    const price = Math.round(Number(product.price) * variant.multiplier * 100) / 100;
    normalized.push({
      id: product.id,
      price,
      quantity,
      expiryDate: product.expiry_date || null,
      variant: variant.label,
      variantKey: variant.key
    });
  }

  const total = normalized.reduce((sum, item) => sum + item.price * item.quantity, 0);
  if (!Number.isFinite(total) || total <= 0) {
    const error = new Error('The order total is invalid.');
    error.statusCode = 400;
    throw error;
  }
  return { cart: normalized, total };
}

async function initDatabase() {
  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      email TEXT UNIQUE,
      password TEXT,
      role TEXT,
      phone TEXT,
      avatar TEXT
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS user_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);
  await run("DELETE FROM user_sessions WHERE datetime(expires_at) <= datetime('now')");
  await run(
    "DELETE FROM user_sessions WHERE user_id IN (SELECT id FROM users WHERE email IN ('admin@smartbasket.com', 'vendor@smartbasket.com', 'user@smartbasket.com'))"
  );
  await run(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      category TEXT,
      price REAL,
      stock INTEGER,
      expiry_date TEXT,
      image TEXT,
      unit TEXT,
      description TEXT,
      nutrition TEXT,
      store TEXT,
      rating REAL
    )
  `);
  const productColumns = await all('PRAGMA table_info(products)');
  if (!productColumns.some((column) => column.name === 'stock_unit')) {
    await run('ALTER TABLE products ADD COLUMN stock_unit TEXT');
  }
  if (!productColumns.some((column) => column.name === 'barcode')) {
    await run('ALTER TABLE products ADD COLUMN barcode TEXT');
  }
  await run("CREATE UNIQUE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode) WHERE barcode IS NOT NULL AND barcode <> ''");
  await run(`
    CREATE TABLE IF NOT EXISTS app_metadata (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      total REAL,
      status TEXT,
      payment_method TEXT,
      delivery_address TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      tracking TEXT
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      product_id INTEGER,
      quantity INTEGER,
      price REAL,
      expiry_date TEXT,
      FOREIGN KEY(order_id) REFERENCES orders(id),
      FOREIGN KEY(product_id) REFERENCES products(id)
    )
  `);
  const orderItemColumns = await all('PRAGMA table_info(order_items)');
  if (!orderItemColumns.some((column) => column.name === 'expiry_date')) {
    await run('ALTER TABLE order_items ADD COLUMN expiry_date TEXT');
  }
  if (!orderItemColumns.some((column) => column.name === 'variant')) {
    await run('ALTER TABLE order_items ADD COLUMN variant TEXT');
  }

  await run(`
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      method TEXT,
      amount REAL,
      status TEXT,
      reference TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS payment_intents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gateway_order_id TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      amount INTEGER NOT NULL,
      address TEXT NOT NULL,
      cart_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending',
      placed_order_id INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS incoming_stock (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      vendor_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      expected_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Expected',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      received_at TEXT,
      FOREIGN KEY(product_id) REFERENCES products(id),
      FOREIGN KEY(vendor_id) REFERENCES users(id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS support_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      subject TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open',
      reply TEXT NOT NULL DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS customer_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      feedback_type TEXT NOT NULL CHECK(feedback_type IN ('dish', 'customer')),
      item_name TEXT NOT NULL DEFAULT '',
      topic TEXT NOT NULL DEFAULT '',
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      message TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);
  await run(`
    CREATE INDEX IF NOT EXISTS idx_customer_feedback_item_created
    ON customer_feedback(feedback_type, item_name, created_at DESC)
  `);

  await run(
    "DELETE FROM users WHERE email IN ('admin@smartbasket.com', 'vendor@smartbasket.com', 'user@smartbasket.com')"
  );
  await provisionPrivilegedAccount('admin');
  await provisionPrivilegedAccount('vendor');
  await provisionDemoPrivilegedAccount('admin');
  await provisionDemoPrivilegedAccount('vendor');
  await provisionDemoCustomerAccount();

  const productsCount = await get('SELECT COUNT(*) as count FROM products');
  if (!productsCount || productsCount.count === 0) {
    const sampleProducts = [
      ['Organic Apples', 'Fruits', 120, 58, '2026-10-12', '🍎', 'kg', 'Crisp and juicy apples harvested fresh from organic farms.', 'Calories 95 | Fiber 4g', 'Green Valley', 4.8],
      ['Farm Milk', 'Dairy', 75, 89, '2026-10-08', '🥛', 'l', 'Rich and creamy fresh milk from local dairy farms.', 'Calories 60 | Protein 8g', 'White Hills', 4.7],
      ['Tomatoes', 'Vegetables', 65, 110, '2026-10-18', '🍅', 'kg', 'Farm-picked tomatoes ideal for salad and cooking.', 'Calories 22 | Vitamin C 14mg', 'Fresh Basket', 4.6],
      ['Rice Pack', 'Staples', 220, 46, '2027-02-10', '🍚', '2kg', 'Premium long-grain rice for family meals.', 'Calories 130 | Carbs 28g', 'Aroma Foods', 4.9],
      ['Spinach', 'Leafy Greens', 50, 76, '2026-10-07', '🥬', 'bundle', 'Fresh green spinach rich in iron and folate.', 'Calories 23 | Iron 2.7mg', 'Green Cart', 4.5],
      ['Egg Tray', 'Protein', 180, 34, '2026-10-21', '🥚', '12 eggs', 'Free-range eggs with protein-rich nutrition.', 'Calories 70 | Protein 6g', 'Nest Fresh', 4.8],
      ['Bananas', 'Fruits', 90, 96, '2026-10-11', '🍌', 'dozen', 'Sweet and ripe bananas great for breakfast.', 'Calories 105 | Potassium 422mg', 'Sunrise Fruits', 4.7],
      ['Greek Yogurt', 'Dairy', 110, 44, '2026-10-09', '🥣', 'box', 'Creamy yogurt loaded with probiotics and protein.', 'Calories 100 | Protein 10g', 'Pure Dairy', 4.9],
      ['Bread Loaf', 'Bakery', 55, 70, '2026-10-08', '🍞', 'loaf', 'Soft bakery bread for breakfast and sandwiches.', 'Calories 80 | Fiber 3g', 'City Oven', 4.4],
      ['Orange Juice', 'Beverages', 130, 65, '2026-10-22', '🍊', '1l', 'Sweet natural orange juice without added preservatives.', 'Calories 110 | Vitamin C 60mg', 'Citrus Plus', 4.6],
      ['Peanut Butter', 'Snacks', 175, 39, '2027-01-15', '🥜', 'jar', 'Protein-packed peanut butter for healthy breakfasts.', 'Calories 190 | Protein 7g', 'Nutty Bliss', 4.8],
      ['Avocados', 'Fruits', 140, 52, '2026-10-15', '🥑', 'kg', 'Creamy avocados packed with healthy fats.', 'Calories 160 | Fiber 7g', 'Fresh Grove', 4.9],
      ['Potatoes', 'Vegetables', 60, 101, '2026-10-24', '🥔', 'kg', 'Everyday potato staple for curries and fries.', 'Calories 77 | Potassium 425mg', 'Root Farm', 4.5],
      ['Cucumber', 'Vegetables', 45, 84, '2026-10-16', '🥒', 'kg', 'Hydrating cucumber for salads and detox dishes.', 'Calories 16 | Water 95%', 'Fresh Field', 4.3],
      ['Toothpaste', 'Home Care', 79, 150, '2027-05-01', '🪥', 'tube', 'Fresh mint flavored family toothpaste.', 'No nutrition data', 'Luxe Care', 4.2]
    ];

    for (const [index, product] of sampleProducts.entries()) {
      product[4] = getDemoExpiryDate(product[1], index);
      await run(`INSERT INTO products (name, category, price, stock, expiry_date, image, unit, description, nutrition, store, rating) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, product);
    }
  }

  const categoryIcons = {
    'Grains, Flours & Millets': '🌾',
    'Pulses, Dals & Lentils': '🫘',
    'Vegetables & Fresh Produce': '🥬',
    'Fruits & Berries': '🍎',
    'Dairy, Refrigerated & Eggs': '🥛',
    'Spices, Seeds & Seasonings': '🌶️',
    'Oils, Sweeteners & Condiments': '🫒',
    'Snacks, Bakery & Beverages': '🍞',
    'Household & Personal Care': '🧴'
  };
  let catalogIndex = 0;
  for (const [category, names] of Object.entries(catalog)) {
    for (const [index, name] of names.entries()) {
      const price = getCatalogPrice(name, category, index + catalogIndex);
      await run(
        `INSERT INTO products (name, category, price, stock, expiry_date, image, unit, description, nutrition, store, rating)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
         WHERE NOT EXISTS (SELECT 1 FROM products WHERE name = ? AND category = ?)`,
        [
          name, category, price, 20 + ((index * 13) % 180),
          getDemoExpiryDate(category, index + catalogIndex),
          categoryIcons[category], 'pack',
          `${name}, selected for everyday grocery shopping.`,
          'Nutrition information varies by product.',
          'SmartBasket Market', 4.2 + ((index % 8) / 10),
          name, category
        ]
      );
      catalogIndex += 1;
    }
  }
  const catalogPriceSeedVersion = await get("SELECT value FROM app_metadata WHERE key = 'catalog_price_seed_v2'");
  if (!catalogPriceSeedVersion) {
    const catalogProducts = await all(
      `SELECT id, name, category
       FROM products
       WHERE store = 'SmartBasket Market'
         AND name IS NOT NULL AND trim(name) <> ''
       ORDER BY id ASC`
    );
    for (const [index, product] of catalogProducts.entries()) {
      await run(
        'UPDATE products SET price = ? WHERE id = ?',
        [getCatalogPrice(product.name, product.category, index), product.id]
      );
    }
    await run(
      "INSERT INTO app_metadata (key, value) VALUES ('catalog_price_seed_v2', 'done')"
    );
  }
  const liveCatalogSeedVersion = await get("SELECT value FROM app_metadata WHERE key = 'live_catalog_seed_v1'");
  if (!liveCatalogSeedVersion) {
    const expiredProducts = await all(
      `SELECT id, category
       FROM products
       WHERE name IS NOT NULL AND trim(name) <> ''
         AND expiry_date IS NOT NULL
         AND date(expiry_date) < date('now')`
    );
    for (const [index, product] of expiredProducts.entries()) {
      await run(
        'UPDATE products SET expiry_date = ? WHERE id = ?',
        [getDemoExpiryDate(product.category, product.id + index), product.id]
      );
    }
    await run(
      "INSERT INTO app_metadata (key, value) VALUES ('live_catalog_seed_v1', 'done')"
    );
  }
  const expiredDemoCatalogProducts = await all(
    `SELECT id, category
     FROM products
     WHERE store = 'SmartBasket Market'
       AND name IS NOT NULL AND trim(name) <> ''
       AND expiry_date IS NOT NULL
       AND date(expiry_date) < date('now')`
  );
  for (const [index, product] of expiredDemoCatalogProducts.entries()) {
    await run(
      'UPDATE products SET expiry_date = ? WHERE id = ?',
      [getDemoExpiryDate(product.category, product.id + index), product.id]
    );
  }
  const expirySeedVersion = await get("SELECT value FROM app_metadata WHERE key = 'varied_demo_expiry_v1'");
  if (!expirySeedVersion) {
    const legacyCatalogProducts = await all(
      `SELECT id, category FROM products
       WHERE store = 'SmartBasket Market'
         AND expiry_date IN ('2026-10-20', '2027-10-20')`
    );
    for (const product of legacyCatalogProducts) {
      await run(
        'UPDATE products SET expiry_date = ? WHERE id = ?',
        [getDemoExpiryDate(product.category, product.id), product.id]
      );
    }
    const sampleStores = [
      'Green Valley', 'White Hills', 'Fresh Basket', 'Aroma Foods', 'Green Cart',
      'Nest Fresh', 'Sunrise Fruits', 'Pure Dairy', 'City Oven', 'Citrus Plus',
      'Nutty Bliss', 'Fresh Grove', 'Root Farm', 'Fresh Field', 'Luxe Care'
    ];
    const legacySampleProducts = await all(
      `SELECT id, category FROM products
       WHERE store IN (${sampleStores.map(() => '?').join(', ')})`,
      sampleStores
    );
    for (const product of legacySampleProducts) {
      await run(
        'UPDATE products SET expiry_date = ? WHERE id = ?',
        [getDemoExpiryDate(product.category, product.id), product.id]
      );
    }
    await run(
      "INSERT INTO app_metadata (key, value) VALUES ('varied_demo_expiry_v1', 'done')"
    );
  }
  console.log(`Catalog ready: ${catalogIndex} requested products across ${Object.keys(catalog).length} categories.`);

  const ordersCount = await get('SELECT COUNT(*) as count FROM orders');
  if (!ordersCount || ordersCount.count === 0) {
    const firstOrderId = await run(`INSERT INTO orders (user_id, total, status, payment_method, delivery_address, tracking) VALUES (?, ?, ?, ?, ?, ?)`, [1, 610, 'Delivered', 'UPI', '12 MG Road, Bengaluru', 'DLV-2047']);
    await run(`INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)`, [firstOrderId.id, 1, 2, 120]);
    await run(`INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)`, [firstOrderId.id, 2, 3, 75]);
    await run(`INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)`, [firstOrderId.id, 7, 2, 90]);
    await run(`INSERT INTO payments (order_id, method, amount, status, reference) VALUES (?, ?, ?, ?, ?)`, [firstOrderId.id, 'UPI', 610, 'Paid', 'UPI-2047']);

    const secondOrderId = await run(`INSERT INTO orders (user_id, total, status, payment_method, delivery_address, tracking) VALUES (?, ?, ?, ?, ?, ?)`, [1, 440, 'In Transit', 'Card', '25 Residency Road, Bengaluru', 'DLV-2018']);
    await run(`INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)`, [secondOrderId.id, 3, 4, 65]);
    await run(`INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)`, [secondOrderId.id, 9, 2, 55]);
    await run(`INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)`, [secondOrderId.id, 12, 1, 60]);
    await run(`INSERT INTO payments (order_id, method, amount, status, reference) VALUES (?, ?, ?, ?, ?)`, [secondOrderId.id, 'Card', 440, 'Paid', 'CARD-2018']);
  }
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'smart-basket-api', time: new Date().toISOString() });
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
    `<url><loc>${baseUrl}/</loc></url>` +
    `</urlset>`
  );
});

app.get('/api/payments/upi/config', (req, res) => {
  res.json({
    configured: true,
    message: 'UPI QR payments are ready.'
  });
});


app.get('/api/auth/demo-accounts', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ enabled: false, accounts: {} });
});

app.get('/api/auth/session', authenticate, (req, res) => {
  res.json({ success: true, user: req.user });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password, role } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !['user', 'admin', 'vendor'].includes(role)) {
    return res.status(400).json({ success: false, message: 'Select an account type and enter your email and password.' });
  }

  try {
    if (role === 'admin' || role === 'vendor') {
      const configuredAccount = await get('SELECT id FROM users WHERE role = ? LIMIT 1', [role]);
      if (!configuredAccount) {
        const prefix = role.toUpperCase();
        return res.status(503).json({
          success: false,
          message: `${role === 'admin' ? 'Admin' : 'Vendor'} login is not configured. Set ${prefix}_EMAIL and ${prefix}_PASSWORD in the ${process.env.NODE_ENV === 'production' ? 'Render Environment dashboard, then redeploy' : 'local .env file, then restart the app'}.`
        });
      }
    }

    const loginIdentifier = email.trim();
    const user = await get(
      role === 'admin' || role === 'vendor'
        ? 'SELECT * FROM users WHERE role = ? AND (email = ? OR CAST(id AS TEXT) = ?) LIMIT 1'
        : 'SELECT * FROM users WHERE email = ? AND role = ?',
      role === 'admin' || role === 'vendor'
        ? [role, loginIdentifier.toLowerCase(), loginIdentifier]
        : [loginIdentifier.toLowerCase(), role]
    );
    if (!user || !(await verifyPassword(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Invalid account type, email, or password.' });
    }
    if (!user.password.startsWith('scrypt$')) {
      await run('UPDATE users SET password = ? WHERE id = ?', [await hashPassword(password), user.id]);
    }
    const token = await createSession(user.id);
    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        avatar: user.avatar
      }
    });
  } catch (error) {
    console.error('Login failed:', error);
    res.status(500).json({ success: false, message: 'Login could not be completed. Please try again.' });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const role = req.body?.role;
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const confirmation = typeof req.body?.confirmation === 'string' ? req.body.confirmation : '';
  if (!email || !['user', 'admin', 'vendor'].includes(role) || password.length < 6 || password !== confirmation) {
    return res.status(400).json({ success: false, message: 'Enter a valid account and matching password values.' });
  }

  try {
    const user = await get('SELECT id FROM users WHERE email = ? AND role = ?', [email, role]);
    if (!user) return res.status(404).json({ success: false, message: 'Account could not be found.' });
    await run('UPDATE users SET password = ? WHERE id = ?', [await hashPassword(password), user.id]);
    await run('DELETE FROM user_sessions WHERE user_id = ?', [user.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Password reset failed:', error);
    res.status(500).json({ success: false, message: 'Password could not be updated. Please try again.' });
  }
});

app.post('/api/auth/request-otp', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const role = req.body?.role;
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !['user', 'admin', 'vendor'].includes(role)) {
    return res.status(400).json({ success: false, message: 'Enter a valid email and choose an account type.' });
  }

  const transporter = createOtpTransporter();
  if (!transporter) {
    return res.status(503).json({
      success: false,
      message: 'Email code login is not configured. Add your email provider SMTP host, port, sender address, and credentials to .env, then restart the app. Password login is still available.'
    });
  }

  const now = Date.now();
  pruneOtpStorage(now);
  const emailRequests = otpRequestsByEmail.get(email) || [];
  const latestEmailRequest = emailRequests[emailRequests.length - 1];
  if ((latestEmailRequest && now - latestEmailRequest < 60 * 1000) ||
      !consumeOtpRateLimit(otpRequestsByEmail, email, 5, 15 * 60 * 1000, now) ||
      !consumeOtpRateLimit(otpRequestsByIp, req.ip, 10, 15 * 60 * 1000, now)) {
    return res.status(429).json({ success: false, message: 'Please wait before requesting another email code.' });
  }

  try {
    const user = await get('SELECT id, name FROM users WHERE email = ? AND role = ?', [email, role]);
    const genericMessage = 'If an account matches those details, a login code will be sent to that email.';
    if (!user) return res.json({ success: true, message: genericMessage });

    const code = String(crypto.randomInt(100000, 1000000));
    const delivery = await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: email,
      subject: 'Your Smart Basket login code',
      text: `Hello ${user.name || 'there'},\n\nYour Smart Basket login code is ${code}. It expires in 10 minutes. If you did not request it, you can ignore this email.`,
      html: `<p>Hello ${escapeHtml(user.name || 'there')},</p><p>Your Smart Basket login code is <strong>${code}</strong>.</p><p>It expires in 10 minutes. If you did not request it, you can ignore this email.</p>`
    });
    const acceptedRecipients = (delivery.accepted || []).map((recipient) =>
      String(recipient).toLowerCase()
    );
    if (!acceptedRecipients.includes(email)) {
      throw new Error('The email provider did not accept the login code recipient.');
    }
    otpChallenges.set(`${email}:${role}`, {
      codeHash: hashLoginOtp(email, role, code),
      expiresAt: now + otpChallengeLifetimeMs,
      attempts: 0
    });
    res.json({ success: true, message: genericMessage });
  } catch (error) {
    console.error('Email login code delivery failed:', error.code || error.name || 'Unknown mail error');
    res.status(503).json({ success: false, message: 'The email code could not be sent. Check the SMTP settings and try again.' });
  }
});

app.post('/api/auth/verify-otp', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const role = req.body?.role;
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !['user', 'admin', 'vendor'].includes(role) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ success: false, message: 'Enter the email, account type, and 6-digit code.' });
  }

  try {
    const challengeKey = `${email}:${role}`;
    const challenge = otpChallenges.get(challengeKey);
    if (!challenge || challenge.expiresAt <= Date.now() || challenge.attempts >= 5) {
      otpChallenges.delete(challengeKey);
      return res.status(401).json({ success: false, message: 'That code is invalid or expired. Request a new code.' });
    }

    const suppliedHash = hashLoginOtp(email, role, code);
    if (!crypto.timingSafeEqual(challenge.codeHash, suppliedHash)) {
      challenge.attempts += 1;
      if (challenge.attempts >= 5) otpChallenges.delete(challengeKey);
      return res.status(401).json({ success: false, message: 'That code is invalid or expired. Request a new code.' });
    }

    const user = await get('SELECT * FROM users WHERE email = ? AND role = ?', [email, role]);
    if (!user) {
      otpChallenges.delete(challengeKey);
      return res.status(401).json({ success: false, message: 'That code is invalid or expired. Request a new code.' });
    }

    otpChallenges.delete(challengeKey);
    const token = await createSession(user.id);
    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        avatar: user.avatar
      }
    });
  } catch (error) {
    console.error('Email login code verification failed:', error);
    res.status(500).json({ success: false, message: 'Email code verification failed. Please try again.' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (typeof name !== 'string' || !name.trim() || !normalizedEmail || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ success: false, message: 'Enter your name, a valid email, and a password with at least 6 characters.' });
  }

  try {
    const passwordHash = await hashPassword(password);
    const result = await run(
      'INSERT INTO users (name, email, password, role, phone, avatar) VALUES (?, ?, ?, ?, ?, ?)',
      [name.trim(), normalizedEmail, passwordHash, 'user', '', '👤']
    );
    const token = await createSession(result.id);
    res.status(201).json({
      success: true,
      token,
      user: { id: result.id, name: name.trim(), email: normalizedEmail, role: 'user', phone: '', avatar: '👤' }
    });
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT') {
      return res.status(409).json({ success: false, message: 'An account with this email already exists. Please log in.' });
    }
    console.error('Account registration failed:', error);
    res.status(500).json({ success: false, message: 'Account could not be created. Please try again.' });
  }
});

app.post('/api/auth/logout', authenticate, async (req, res) => {
  try {
    await run('DELETE FROM user_sessions WHERE token_hash = ?', [req.sessionTokenHash]);
    res.json({ success: true });
  } catch (error) {
    console.error('Logout failed:', error);
    res.status(500).json({ success: false, message: 'Could not sign out cleanly.' });
  }
});

app.get('/api/products', async (req, res) => {
  const products = await all(
    `SELECT * FROM products
     WHERE name IS NOT NULL AND trim(name) <> ''
       AND (expiry_date IS NULL OR date(expiry_date) >= date('now'))
     ORDER BY id ASC`
  );
  res.json(products);
});

app.get('/api/products/:id', async (req, res) => {
  const product = await get(
    `SELECT * FROM products
     WHERE id = ?
       AND name IS NOT NULL AND trim(name) <> ''
       AND (expiry_date IS NULL OR date(expiry_date) >= date('now'))`,
    [req.params.id]
  );
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json(product);
});

app.get('/api/admin/products', authenticate, requireRole('admin'), async (req, res) => {
  const products = await all(
    `SELECT id, name, category, price, stock, unit, stock_unit AS stockUnit,
            expiry_date AS expiryDate, barcode
     FROM products
     WHERE name IS NOT NULL AND trim(name) <> ''
     ORDER BY name COLLATE NOCASE`
  );
  res.json(products);
});

app.patch('/api/admin/products/:id/stock', authenticate, requireRole('admin'), async (req, res) => {
  const productId = Number(req.params.id);
  const stock = Number(req.body?.stock);
  const hasPrice = Object.prototype.hasOwnProperty.call(req.body || {}, 'price');
  const price = hasPrice ? Number(req.body.price) : null;
  if (!Number.isSafeInteger(productId) || productId <= 0 ||
      !Number.isFinite(stock) || stock < 0 || stock > 1000000 ||
      (hasPrice && (!Number.isFinite(price) || price <= 0 || price > 1000000))) {
    return res.status(400).json({ success: false, message: 'Enter a valid non-negative stock quantity and price.' });
  }
  try {
    const updates = ['stock = ?'];
    const values = [Math.round(stock * 1000) / 1000];
    if (hasPrice) {
      updates.push('price = ?');
      values.push(Math.round(price * 100) / 100);
    }
    values.push(productId);
    const result = await run(`UPDATE products SET ${updates.join(', ')} WHERE id = ?`, values);
    if (!result.changes) return res.status(404).json({ success: false, message: 'Product not found.' });
    const product = await get(
      'SELECT id, name, price, stock, unit, stock_unit AS stockUnit FROM products WHERE id = ?',
      [productId]
    );
    res.json({ success: true, product });
  } catch (error) {
    console.error('Stock update failed:', error);
    res.status(500).json({ success: false, message: 'Product stock and price could not be updated.' });
  }
});

app.patch('/api/admin/products/:id/expiry', authenticate, requireRole('admin'), async (req, res) => {
  await updateProductExpiry(req, res);
});

async function updateProductExpiry(req, res) {
  const productId = Number(req.params.id);
  const expiryDate = typeof req.body?.expiryDate === 'string' ? req.body.expiryDate : '';
  const hasBarcode = typeof req.body?.barcode === 'string';
  const barcode = hasBarcode ? req.body.barcode.trim() : '';
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(expiryDate) ? new Date(`${expiryDate}T00:00:00Z`) : null;
  if (!Number.isSafeInteger(productId) || productId <= 0 ||
      !parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== expiryDate ||
      (hasBarcode && (barcode.length > 64 || (barcode !== '' && !/^[A-Za-z0-9._-]+$/.test(barcode))))) {
    return res.status(400).json({
      success: false,
      message: 'Enter a valid expiry date and, if provided, a barcode containing only letters, numbers, dots, underscores, or hyphens.'
    });
  }

  try {
    const updateSql = hasBarcode
      ? 'UPDATE products SET expiry_date = ?, barcode = ? WHERE id = ?'
      : 'UPDATE products SET expiry_date = ? WHERE id = ?';
    const updateValues = hasBarcode ? [expiryDate, barcode || null, productId] : [expiryDate, productId];
    const result = await run(updateSql, updateValues);
    if (!result.changes) return res.status(404).json({ success: false, message: 'Product not found.' });
    const product = await get(
      'SELECT id, name, expiry_date AS expiryDate, barcode FROM products WHERE id = ?',
      [productId]
    );
    res.json({ success: true, product });
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT' && /UNIQUE constraint failed: products\.barcode/.test(error.message)) {
      return res.status(409).json({ success: false, message: 'That barcode is already linked to another product.' });
    }
    console.error('Product expiry update failed:', error);
    res.status(500).json({ success: false, message: 'Product expiry could not be updated.' });
  }
}

app.get('/api/support/tickets', authenticate, requireRole('user'), async (req, res) => {
  try {
    const tickets = await all(
      `SELECT id, subject, description, status, reply, created_at AS createdAt, updated_at AS updatedAt
       FROM support_tickets
       WHERE user_id = ?
       ORDER BY id DESC
       LIMIT 100`,
      [req.user.id]
    );
    res.json(tickets);
  } catch (error) {
    console.error('Customer support tickets lookup failed:', error);
    res.status(500).json({ success: false, message: 'Your support requests could not be loaded.' });
  }
});

app.post('/api/support/tickets', authenticate, requireRole('user'), async (req, res) => {
  const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  if (!subject || subject.length > 120 || !description || description.length > 2000) {
    return res.status(400).json({ success: false, message: 'Enter an issue title (up to 120 characters) and details (up to 2000 characters).' });
  }

  try {
    const result = await run(
      'INSERT INTO support_tickets (user_id, subject, description) VALUES (?, ?, ?)',
      [req.user.id, subject, description]
    );
    res.status(201).json({ success: true, ticketId: result.id, status: 'Open' });
  } catch (error) {
    console.error('Customer support ticket creation failed:', error);
    res.status(500).json({ success: false, message: 'Your issue could not be sent. Please try again.' });
  }
});

app.get('/api/feedback', authenticate, requireRole('user'), async (req, res) => {
  const itemName = typeof req.query.itemName === 'string' ? req.query.itemName.trim() : '';
  const type = typeof req.query.type === 'string' ? req.query.type : '';
  if (itemName && itemName.length > 120) {
    return res.status(400).json({ success: false, message: 'Dish name is too long.' });
  }
  if (!itemName && type && type !== 'customer') {
    return res.status(400).json({ success: false, message: 'Feedback type is invalid.' });
  }

  try {
    const feedback = itemName
      ? await all(
        `SELECT id, rating, message, created_at AS createdAt
         FROM customer_feedback
         WHERE feedback_type = 'dish' AND item_name = ?
         ORDER BY id DESC
         LIMIT 50`,
        [itemName]
      )
      : await all(
        `SELECT id, feedback_type AS feedbackType, item_name AS itemName, topic, rating,
                message, created_at AS createdAt
         FROM customer_feedback
         WHERE user_id = ? AND feedback_type = 'customer'
         ORDER BY id DESC
         LIMIT 50`,
        [req.user.id]
      );
    res.json(feedback);
  } catch (error) {
    console.error('Customer feedback lookup failed:', error);
    res.status(500).json({ success: false, message: 'Feedback could not be loaded.' });
  }
});

app.post('/api/feedback', authenticate, requireRole('user'), async (req, res) => {
  const feedbackType = req.body?.feedbackType;
  const itemName = typeof req.body?.itemName === 'string' ? req.body.itemName.trim() : '';
  const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
  const rating = Number(req.body?.rating);
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const validTopics = ['Website', 'Food & recipes', 'Grocery products', 'Delivery', 'Customer service', 'Other'];

  if (!['dish', 'customer'].includes(feedbackType)) {
    return res.status(400).json({ success: false, message: 'Choose what your feedback is about.' });
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ success: false, message: 'Choose a rating from 1 to 5 stars.' });
  }
  if (feedbackType === 'dish' && (!itemName || itemName.length > 120)) {
    return res.status(400).json({ success: false, message: 'The dish name is invalid.' });
  }
  if (feedbackType === 'customer' && !validTopics.includes(topic)) {
    return res.status(400).json({ success: false, message: 'Choose a valid feedback topic.' });
  }
  if (message.length < 10 || message.length > 2000) {
    return res.status(400).json({ success: false, message: 'Feedback must be between 10 and 2000 characters.' });
  }

  try {
    const result = await run(
      `INSERT INTO customer_feedback (user_id, feedback_type, item_name, topic, rating, message)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.user.id, feedbackType, feedbackType === 'dish' ? itemName : '', feedbackType === 'customer' ? topic : '', rating, message]
    );
    res.status(201).json({ success: true, feedbackId: result.id });
  } catch (error) {
    console.error('Customer feedback submission failed:', error);
    res.status(500).json({ success: false, message: 'Feedback could not be sent. Please try again.' });
  }
});

app.get('/api/admin/feedback', authenticate, requireRole('admin'), async (_req, res) => {
  try {
    const feedback = await all(
      `SELECT f.id, f.feedback_type AS feedbackType, f.item_name AS itemName, f.topic,
              f.rating, f.message, f.created_at AS createdAt,
              u.name AS customerName, u.email AS customerEmail
       FROM customer_feedback f
       JOIN users u ON u.id = f.user_id
       ORDER BY f.id DESC
       LIMIT 200`
    );
    res.json(feedback);
  } catch (error) {
    console.error('Admin feedback lookup failed:', error);
    res.status(500).json({ success: false, message: 'Customer feedback could not be loaded.' });
  }
});

app.get('/api/admin/support/tickets', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const tickets = await all(
      `SELECT t.id, t.subject, t.description, t.status, t.reply, t.created_at AS createdAt,
              t.updated_at AS updatedAt, u.name AS customerName, u.email AS customerEmail
       FROM support_tickets t
       JOIN users u ON u.id = t.user_id
       ORDER BY CASE WHEN t.status = 'Resolved' THEN 1 ELSE 0 END, t.id DESC
       LIMIT 100`
    );
    res.json(tickets);
  } catch (error) {
    console.error('Admin support ticket lookup failed:', error);
    res.status(500).json({ success: false, message: 'Customer issues could not be loaded.' });
  }
});

app.patch('/api/admin/support/tickets/:id', authenticate, requireRole('admin'), async (req, res) => {
  const ticketId = Number(req.params.id);
  const status = typeof req.body?.status === 'string' ? req.body.status : '';
  const reply = typeof req.body?.reply === 'string' ? req.body.reply.trim() : '';
  if (!Number.isSafeInteger(ticketId) || ticketId <= 0) {
    return res.status(400).json({ success: false, message: 'Support request ID is invalid.' });
  }
  if (!['Open', 'In progress', 'Resolved'].includes(status) || reply.length > 2000) {
    return res.status(400).json({ success: false, message: 'Choose a valid issue status and keep the reply under 2000 characters.' });
  }

  try {
    const result = await run(
      `UPDATE support_tickets
       SET status = ?, reply = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [status, reply, ticketId]
    );
    if (!result.changes) return res.status(404).json({ success: false, message: 'Support request not found.' });
    res.json({ success: true, ticketId, status });
  } catch (error) {
    console.error('Support ticket update failed:', error);
    res.status(500).json({ success: false, message: 'The support request could not be updated.' });
  }
});

app.get('/api/admin/upi-payments', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const payments = await all(
      `SELECT o.id AS orderId, o.total, o.delivery_address AS address, o.tracking, o.created_at AS createdAt,
              u.name AS customerName, u.email AS customerEmail, p.reference
       FROM orders o
       JOIN payments p ON p.order_id = o.id
       JOIN users u ON u.id = o.user_id
       WHERE o.status = 'Awaiting payment verification'
         AND p.method = 'UPI QR'
         AND p.status = 'Pending verification'
       ORDER BY o.id DESC`
    );
    res.json(payments);
  } catch (error) {
    console.error('Pending UPI payment lookup failed:', error);
    res.status(500).json({ success: false, message: 'Pending UPI payments could not be loaded.' });
  }
});

app.patch('/api/admin/orders/:id/verify-upi', authenticate, requireRole('admin'), async (req, res) => {
  const orderId = Number(req.params.id);
  if (!Number.isSafeInteger(orderId) || orderId <= 0) {
    return res.status(400).json({ success: false, message: 'Order ID is invalid.' });
  }

  try {
    await run('BEGIN IMMEDIATE');
    const payment = await get(
      `SELECT p.reference, p.status, o.status AS orderStatus
       FROM payments p JOIN orders o ON o.id = p.order_id
       WHERE p.order_id = ? AND p.method = 'UPI QR'`,
      [orderId]
    );
    if (!payment || payment.status !== 'Pending verification' || payment.orderStatus !== 'Awaiting payment verification') {
      await run('ROLLBACK');
      return res.status(409).json({ success: false, message: 'This order is not awaiting UPI verification.' });
    }

    const paymentUpdate = await run(
      "UPDATE payments SET status = 'Paid' WHERE order_id = ? AND method = 'UPI QR' AND status = 'Pending verification'",
      [orderId]
    );
    const orderUpdate = await run(
      "UPDATE orders SET status = 'Confirmed' WHERE id = ? AND status = 'Awaiting payment verification'",
      [orderId]
    );
    const intentUpdate = await run(
      "UPDATE payment_intents SET status = 'Paid' WHERE gateway_order_id = ? AND placed_order_id = ? AND status = 'Submitted'",
      [`upi_${payment.reference}`, orderId]
    );
    if (paymentUpdate.changes !== 1 || orderUpdate.changes !== 1 || intentUpdate.changes !== 1) {
      throw new Error('UPI payment records changed during verification.');
    }
    await run('COMMIT');
    res.json({ success: true, orderId, paymentStatus: 'Paid', orderStatus: 'Confirmed' });
  } catch (error) {
    await run('ROLLBACK');
    console.error('UPI payment verification failed:', error);
    res.status(500).json({ success: false, message: 'UPI payment could not be verified. Please try again.' });
  }
});

app.get('/api/vendor/products', authenticate, requireRole('vendor'), async (req, res) => {
  const products = await all(
    `SELECT id, name, category, price, stock, unit, expiry_date AS expiryDate, barcode
     FROM products
     WHERE name IS NOT NULL AND trim(name) <> ''
     ORDER BY name COLLATE NOCASE`
  );
  res.json(products);
});

app.get('/api/vendor/incoming-stock', authenticate, requireRole('vendor'), async (req, res) => {
  try {
    const deliveries = await all(
      `SELECT s.id, s.product_id AS productId, p.name AS productName, p.unit, s.quantity,
              s.expected_date AS expectedDate, s.status, s.created_at AS createdAt,
              s.received_at AS receivedAt
       FROM incoming_stock s
       JOIN products p ON p.id = s.product_id
       WHERE s.vendor_id = ?
       ORDER BY CASE WHEN s.status = 'Expected' THEN 0 ELSE 1 END, date(s.expected_date), s.id DESC
       LIMIT 100`,
      [req.user.id]
    );
    res.json(deliveries);
  } catch (error) {
    console.error('Incoming stock lookup failed:', error);
    res.status(500).json({ success: false, message: 'Incoming goods could not be loaded.' });
  }
});

app.post('/api/vendor/incoming-stock', authenticate, requireRole('vendor'), async (req, res) => {
  const productId = Number(req.body?.productId);
  const quantity = Number(req.body?.quantity);
  const expectedDate = typeof req.body?.expectedDate === 'string' ? req.body.expectedDate : '';
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(expectedDate) ? new Date(`${expectedDate}T00:00:00Z`) : null;
  if (!Number.isSafeInteger(productId) || productId <= 0 ||
      !Number.isSafeInteger(quantity) || quantity <= 0 || quantity > 1000000 ||
      !parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== expectedDate) {
    return res.status(400).json({ success: false, message: 'Choose a product, enter a valid quantity, and provide an expected arrival date.' });
  }

  try {
    const product = await get('SELECT id FROM products WHERE id = ?', [productId]);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });
    const result = await run(
      'INSERT INTO incoming_stock (product_id, vendor_id, quantity, expected_date) VALUES (?, ?, ?, ?)',
      [productId, req.user.id, quantity, expectedDate]
    );
    res.status(201).json({ success: true, deliveryId: result.id, status: 'Expected' });
  } catch (error) {
    console.error('Incoming goods record creation failed:', error);
    res.status(500).json({ success: false, message: 'Incoming goods could not be recorded.' });
  }
});

app.patch('/api/vendor/incoming-stock/:id/receive', authenticate, requireRole('vendor'), async (req, res) => {
  const deliveryId = Number(req.params.id);
  if (!Number.isSafeInteger(deliveryId) || deliveryId <= 0) {
    return res.status(400).json({ success: false, message: 'Incoming delivery ID is invalid.' });
  }

  try {
    await run('BEGIN IMMEDIATE');
    const delivery = await get(
      `SELECT id, product_id AS productId, quantity, status
       FROM incoming_stock
       WHERE id = ? AND vendor_id = ?`,
      [deliveryId, req.user.id]
    );
    if (!delivery) {
      await run('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Incoming delivery not found.' });
    }
    if (delivery.status !== 'Expected') {
      await run('ROLLBACK');
      return res.status(409).json({ success: false, message: 'This delivery has already been received.' });
    }

    const stockUpdate = await run(
      'UPDATE products SET stock = stock + ? WHERE id = ? AND stock <= ?',
      [delivery.quantity, delivery.productId, 1000000 - delivery.quantity]
    );
    if (stockUpdate.changes !== 1) {
      await run('ROLLBACK');
      return res.status(409).json({ success: false, message: 'The received quantity would exceed the allowed stock limit.' });
    }
    const deliveryUpdate = await run(
      `UPDATE incoming_stock SET status = 'Received', received_at = CURRENT_TIMESTAMP
       WHERE id = ? AND vendor_id = ? AND status = 'Expected'`,
      [deliveryId, req.user.id]
    );
    if (deliveryUpdate.changes !== 1) throw new Error('Incoming stock status changed during receipt.');
    await run('COMMIT');
    res.json({ success: true, deliveryId, status: 'Received' });
  } catch (error) {
    await run('ROLLBACK');
    console.error('Incoming stock receipt failed:', error);
    res.status(500).json({ success: false, message: 'Goods could not be marked as received.' });
  }
});

app.patch('/api/vendor/products/:id/price', authenticate, requireRole('vendor'), async (req, res) => {
  const productId = Number(req.params.id);
  const price = Number(req.body?.price);
  if (!Number.isSafeInteger(productId) || productId <= 0 || !Number.isFinite(price) || price <= 0 || price > 1000000) {
    return res.status(400).json({ success: false, message: 'Enter a valid product and price greater than zero.' });
  }
  try {
    const result = await run('UPDATE products SET price = ? WHERE id = ?', [price, productId]);
    if (!result.changes) return res.status(404).json({ success: false, message: 'Product not found.' });
    const product = await get('SELECT id, name, price FROM products WHERE id = ?', [productId]);
    res.json({ success: true, product });
  } catch (error) {
    console.error('Product price update failed:', error);
    res.status(500).json({ success: false, message: 'Product price could not be updated.' });
  }
});

app.patch('/api/vendor/products/:id/expiry', authenticate, requireRole('vendor'), async (req, res) => {
  await updateProductExpiry(req, res);
});

app.get('/api/expiry-alerts', async (req, res) => {
  try {
    const urgent = await all(
      `SELECT *, CAST(julianday(date(expiry_date)) - julianday(date('now')) AS INTEGER) AS daysToExpiry
       FROM products
       WHERE expiry_date IS NOT NULL
         AND stock > 0
         AND date(expiry_date) BETWEEN date('now') AND date('now', '+3 days')
       ORDER BY date(expiry_date) ASC, name COLLATE NOCASE`
    );
    res.json(urgent);
  } catch (error) {
    console.error('Expiry alert lookup failed:', error);
    res.status(500).json({ success: false, message: 'Expiry alerts could not be loaded.' });
  }
});

app.get('/api/ai/suggestions', async (req, res) => {
  const query = (req.query.query || 'daily groceries').toLowerCase();
  const budget = Number(req.query.budget || 1000);
  const products = await all(
    `SELECT * FROM products
     WHERE name IS NOT NULL AND trim(name) <> ''
       AND (expiry_date IS NULL OR date(expiry_date) >= date('now'))
     ORDER BY price ASC`
  );

  const keywordMap = {
    breakfast: ['Egg Tray', 'Bread Loaf', 'Milk', 'Bananas', 'Peanut Butter', 'Orange Juice'],
    family: ['Rice Pack', 'Milk', 'Tomatoes', 'Spinach', 'Apples', 'Egg Tray'],
    healthy: ['Spinach', 'Avocados', 'Greek Yogurt', 'Orange Juice', 'Organic Apples'],
    snacks: ['Peanut Butter', 'Bananas', 'Avocados', 'Greek Yogurt'],
    pantry: ['Rice Pack', 'Tomatoes', 'Bread Loaf', 'Peanut Butter']
  };

  let matches = products.filter((product) => {
    const q = query.toLowerCase();
    const category = String(product.category || '').toLowerCase();
    const name = String(product.name || '').toLowerCase();
    const categoryMatch = category.includes(q) || name.includes(q);
    const keywordMatch = keywordMap[query]
      ? keywordMap[query].some((item) => name.includes(item.toLowerCase()))
      : true;
    return categoryMatch || keywordMatch;
  });

  if (matches.length === 0) {
    matches = products.slice(0, 5);
  }

  const filtered = matches.filter((product) => product.price <= budget);
  const suggestions = filtered.length ? filtered.slice(0, 5) : matches.slice(0, 5);

  res.json({
    query,
    budget,
    suggestions: suggestions.map((product) => ({
      id: product.id,
      name: product.name,
      price: product.price,
      category: product.category,
      reason: 'Suggested based on your shopping pattern and budget.'
    }))
  });
});

app.get('/api/admin/orders', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const orders = await all(
      `SELECT o.id, u.name AS customerName, o.total, o.status, o.tracking,
              o.delivery_address AS address, o.created_at AS createdAt
       FROM orders o
       JOIN users u ON u.id = o.user_id
       ORDER BY o.id DESC
       LIMIT 50`
    );
    res.json(orders);
  } catch (error) {
    console.error('Admin order list failed:', error);
    res.status(500).json({ success: false, message: 'Orders could not be loaded.' });
  }
});

app.patch('/api/admin/orders/:id/status', authenticate, requireRole('admin'), async (req, res) => {
  const orderId = Number(req.params.id);
  const nextStatus = req.body?.status;
  const statuses = ['Confirmed', 'Packed', 'Out for delivery', 'Delivered'];
  if (!Number.isSafeInteger(orderId) || orderId <= 0 || !statuses.includes(nextStatus)) {
    return res.status(400).json({ success: false, message: 'Choose a valid order and delivery status.' });
  }

  try {
    const order = await get('SELECT status FROM orders WHERE id = ?', [orderId]);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    const currentStatus = order.status === 'In Transit' ? 'Out for delivery' : order.status;
    const currentIndex = statuses.indexOf(currentStatus);
    if (currentIndex < 0 || statuses[currentIndex + 1] !== nextStatus) {
      return res.status(409).json({ success: false, message: 'Orders can only move forward one delivery step at a time.' });
    }

    const update = await run(
      'UPDATE orders SET status = ? WHERE id = ? AND status = ?',
      [nextStatus, orderId, order.status]
    );
    if (update.changes !== 1) {
      return res.status(409).json({ success: false, message: 'The order status changed. Refresh and try again.' });
    }
    res.json({ success: true, orderId, status: nextStatus });
  } catch (error) {
    console.error('Admin order status update failed:', error);
    res.status(500).json({ success: false, message: 'Order status could not be updated.' });
  }
});

app.get('/api/admin/summary', authenticate, requireRole('admin'), async (req, res) => {
  const productCount = await get('SELECT COUNT(*) as count FROM products');
  const orderCount = await get('SELECT COUNT(*) as count FROM orders');
  const revenue = await get('SELECT COALESCE(SUM(total), 0) as total FROM orders');
  const usersCount = await get('SELECT COUNT(*) as count FROM users');
  const recentOrders = await all('SELECT o.id, u.name as user_name, o.total, o.status, o.created_at FROM orders o LEFT JOIN users u ON u.id = o.user_id ORDER BY o.id DESC LIMIT 5');

  res.json({
    stats: {
      products: productCount.count,
      orders: orderCount.count,
      revenue: Number(revenue.total || 0),
      users: usersCount.count
    },
    recentOrders
  });
});

app.get('/api/orders/history', authenticate, async (req, res) => {
  try {
    const orders = await all(`
      SELECT o.id, o.total, o.status, o.payment_method, o.delivery_address, o.tracking, o.created_at,
             json_group_array(json_object(
               'productId', oi.product_id,
               'name', COALESCE(p.name, 'Unavailable product'),
               'quantity', oi.quantity,
               'price', oi.price,
               'variant', oi.variant,
               'expiryDate', COALESCE(oi.expiry_date, p.expiry_date)
             )) FILTER (WHERE oi.id IS NOT NULL) as items
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN products p ON p.id = oi.product_id
      WHERE o.user_id = ?
      GROUP BY o.id
      ORDER BY o.id DESC
    `, [req.user.id]);

    res.json(orders);
  } catch (error) {
    console.error('Order history lookup failed:', error);
    res.status(500).json({ success: false, message: 'Order history could not be loaded.' });
  }
});

app.post('/api/orders', authenticate, requireRole('user'), async (req, res) => {
  const { cart, paymentMethod, address } = req.body || {};
  if (paymentMethod !== 'Cash on Delivery') {
    return res.status(400).json({ success: false, message: 'Use the secure payment flow for online payments.' });
  }

  try {
    const deliveryAddress = typeof address === 'string' ? address.trim() : '';
    if (!deliveryAddress) return res.status(400).json({ success: false, message: 'Enter a delivery address.' });

    const priced = await getPricedCart(cart);
    const order = await createOrderRecord({
      userId: req.user.id,
      cart: priced.cart,
      total: priced.total,
      paymentMethod,
      paymentStatus: 'Pending collection',
      address: deliveryAddress
    });
    res.status(201).json({
      success: true,
      orderId: order.id,
      total: priced.total,
      tracking: order.tracking,
      paymentMethod,
      paymentStatus: 'Cash due on delivery'
    });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    console.error('Cash-on-delivery order creation failed:', error);
    res.status(500).json({ success: false, message: 'Order could not be placed. Please try again.' });
  }
});

app.post('/api/payments/upi/qr', authenticate, requireRole('user'), async (req, res) => {
  try {
    const deliveryAddress = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
    if (!deliveryAddress) return res.status(400).json({ success: false, message: 'Enter a delivery address.' });

    const priced = await getPricedCart(req.body?.cart);
    const reference = `SB${Date.now()}${crypto.randomInt(100000, 1000000)}`;

    await run(
      `INSERT INTO payment_intents (gateway_order_id, user_id, amount, address, cart_json)
       VALUES (?, ?, ?, ?, ?)`,
      [`upi_${reference}`, req.user.id, Math.round(priced.total * 100), deliveryAddress, JSON.stringify(priced.cart)]
    );
    res.json({ success: true, reference, amount: priced.total });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    console.error('UPI payment request creation failed:', error);
    res.status(500).json({ success: false, message: 'UPI payment request could not be created. Please try again.' });
  }
});

app.post('/api/payments/upi/confirm', authenticate, requireRole('user'), async (req, res) => {
  const reference = typeof req.body?.reference === 'string' ? req.body.reference.trim() : '';
  if (!/^SB\d{13,20}$/.test(reference)) {
    return res.status(400).json({ success: false, message: 'UPI payment reference is invalid.' });
  }

  try {
    const intent = await get(
      'SELECT * FROM payment_intents WHERE gateway_order_id = ? AND user_id = ?',
      [`upi_${reference}`, req.user.id]
    );
    if (!intent) return res.status(404).json({ success: false, message: 'UPI payment request was not found.' });
    if (intent.status === 'Submitted' && intent.placed_order_id) {
      const existingOrder = await get('SELECT id, tracking, total FROM orders WHERE id = ?', [intent.placed_order_id]);
      return res.json({
        success: true,
        orderId: existingOrder.id,
        tracking: existingOrder.tracking,
        total: existingOrder.total,
        paymentVerificationPending: true
      });
    }
    if (intent.status !== 'Pending') {
      return res.status(409).json({ success: false, message: 'This UPI payment request has already been processed.' });
    }

    const order = await createOrderRecord({
      userId: req.user.id,
      cart: JSON.parse(intent.cart_json),
      total: intent.amount / 100,
      paymentMethod: 'UPI QR',
      paymentStatus: 'Pending verification',
      address: intent.address,
      paymentReference: reference,
      paymentIntentId: intent.id,
      orderStatus: 'Awaiting payment verification',
      paymentIntentStatus: 'Submitted'
    });
    res.status(201).json({
      success: true,
      orderId: order.id,
      tracking: order.tracking,
      total: intent.amount / 100,
      paymentVerificationPending: true
    });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    console.error('UPI order submission failed:', error);
    res.status(500).json({ success: false, message: 'UPI order could not be submitted. Please try again.' });
  }
});

app.get('/api/orders/:id/tracking', authenticate, async (req, res) => {
  const orderId = Number(req.params.id);
  if (!Number.isSafeInteger(orderId)) {
    return res.status(400).json({ success: false, message: 'Order tracking details are invalid.' });
  }

  try {
    const order = await get(
      `SELECT o.id, o.user_id, o.total, o.status, o.payment_method, o.delivery_address, o.tracking, o.created_at,
              p.status AS payment_status
       FROM orders o
       LEFT JOIN payments p ON p.order_id = o.id
       WHERE o.id = ? AND o.user_id = ?`,
      [orderId, req.user.id]
    );
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    res.json({
      success: true,
      order: {
        ...order,
        paymentStatus: order.payment_status,
        paymentNote: order.payment_method === 'Cash on Delivery'
          ? 'Cash due when delivered'
          : order.status === 'Awaiting payment verification'
            ? 'UPI transfer reported. The store must verify receipt before preparing this order.'
            : 'Payment received',
        trackingNote: order.status === 'Awaiting payment verification'
          ? 'Delivery preparation starts after the store manually verifies your UPI transfer. Keep your UPI transaction reference.'
          : 'Order status is provided by the store. Live GPS tracking is not available.'
      }
    });
  } catch (error) {
    console.error('Order tracking lookup failed:', error);
    res.status(500).json({ success: false, message: 'Order tracking is unavailable right now.' });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

async function startServer() {
  await initDatabase();
  for (const role of ['admin', 'vendor']) {
    const configuredAccount = await get('SELECT email FROM users WHERE role = ? LIMIT 1', [role]);
    if (!configuredAccount) {
      console.warn(`${role} login is disabled until ${role.toUpperCase()}_EMAIL and ${role.toUpperCase()}_PASSWORD are set in .env.`);
    }
  }
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Basket API running on port ${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Server start failed:', error);
  process.exit(1);
});
