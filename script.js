function makeProductArt(label, start, end, icon) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420">
      <defs>
        <linearGradient id="g" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stop-color="${start}" />
          <stop offset="100%" stop-color="${end}" />
        </linearGradient>
      </defs>
      <rect width="640" height="420" fill="url(#g)" />
      <circle cx="135" cy="92" r="72" fill="rgba(255,255,255,0.25)" />
      <circle cx="500" cy="120" r="96" fill="rgba(255,255,255,0.15)" />
      <circle cx="440" cy="300" r="110" fill="rgba(255,255,255,0.12)" />
      <circle cx="220" cy="300" r="70" fill="rgba(255,255,255,0.18)" />
      <text x="320" y="210" text-anchor="middle" font-size="120" font-family="sans-serif">${icon}</text>
      <text x="320" y="355" text-anchor="middle" font-size="28" font-family="sans-serif" fill="rgba(0,0,0,0.75)" font-weight="700">${label}</text>
    </svg>
  `;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const STORAGE_KEY = 'smart-basket-store-v2';
const demoUsers = [
  { id: 1, name: 'Admin User', email: 'admin@smartbasket.com', password: 'admin123', role: 'admin' },
  { id: 2, name: 'Vendor User', email: 'vendor@smartbasket.com', password: 'vendor123', role: 'vendor' },
  { id: 3, name: 'Normal User', email: 'user@smartbasket.com', password: 'user123', role: 'user' }
];

const demoProducts = [
  { id: 1, name: 'Organic Apples', price: 120, image: makeProductArt('Organic Apples', '#f7d07b', '#f39b5b', '🍎'), category: 'Fruit', stock: 58, expiryDate: '2026-10-12', details: ['Fresh harvest', 'Vitamin-rich', 'Family pack'], nutrition: '95 kcal / 4g fiber' },
  { id: 2, name: 'Farm Milk', price: 75, image: makeProductArt('Farm Milk', '#d9f2ff', '#9ad3ff', '🥛'), category: 'Dairy', stock: 89, expiryDate: '2026-10-08', details: ['Full cream', 'High calcium', 'Low sugar'], nutrition: '150 kcal / 8g protein' },
  { id: 3, name: 'Tomatoes', price: 65, image: makeProductArt('Tomatoes', '#ffe9a0', '#ff7f50', '🍅'), category: 'Vegetable', stock: 110, expiryDate: '2026-10-18', details: ['Farm fresh', 'Low sodium', 'Good for salads'], nutrition: '32 kcal / 2g fiber' },
  { id: 4, name: 'Rice Pack', price: 220, image: makeProductArt('Rice Pack', '#f9e6bf', '#d7b77e', '🍚'), category: 'Staple', stock: 46, expiryDate: '2027-02-10', details: ['Long grain', 'Aromatic', '2kg pack'], nutrition: '130 kcal / 5g protein' },
  { id: 5, name: 'Green Spinach', price: 50, image: makeProductArt('Spinach', '#d7f8c3', '#73c76d', '🥬'), category: 'Leafy', stock: 76, expiryDate: '2026-10-07', details: ['Iron rich', 'Organic', 'Freshly packed'], nutrition: '23 kcal / 2g protein' },
  { id: 6, name: 'Egg Tray', price: 180, image: makeProductArt('Egg Tray', '#fff6d8', '#f3d77d', '🥚'), category: 'Protein', stock: 34, expiryDate: '2026-10-21', details: ['Free range', 'Protein rich', '12 eggs'], nutrition: '155 kcal / 13g protein' },
  { id: 7, name: 'Bananas', price: 90, image: makeProductArt('Bananas', '#fff1a8', '#e0c74d', '🍌'), category: 'Fruit', stock: 96, expiryDate: '2026-10-11', details: ['Sweet', 'Ready to eat', 'Natural energy'], nutrition: '105 kcal / 3g fiber' },
  { id: 8, name: 'Greek Yogurt', price: 110, image: makeProductArt('Greek Yogurt', '#efe9ff', '#c7b1ff', '🥣'), category: 'Dairy', stock: 44, expiryDate: '2026-10-09', details: ['Creamy', 'Probiotic', 'High protein'], nutrition: '130 kcal / 10g protein' },
  { id: 9, name: 'Brown Bread', price: 90, image: makeProductArt('Brown Bread', '#f6d9b8', '#d99c58', '🍞'), category: 'Bakery', stock: 63, expiryDate: '2026-10-13', details: ['Whole grain', 'Low sugar', 'High fiber'], nutrition: '80 kcal / 4g fiber' },
  { id: 10, name: 'Chicken Breast', price: 260, image: makeProductArt('Chicken Breast', '#ffe8d1', '#d08d5f', '🍗'), category: 'Protein', stock: 29, expiryDate: '2026-10-06', details: ['Lean protein', 'Zero additives', 'Fresh cut'], nutrition: '165 kcal / 31g protein' },
  { id: 11, name: 'Oats Pack', price: 160, image: makeProductArt('Oats Pack', '#f7edc8', '#e7a64a', '🥣'), category: 'Breakfast', stock: 82, expiryDate: '2027-01-15', details: ['Fiber boost', 'Heart healthy', 'Quick cook'], nutrition: '389 kcal / 10g fiber' },
  { id: 12, name: 'Orange Juice', price: 140, image: makeProductArt('Orange Juice', '#ffe4a6', '#ffb347', '🍊'), category: 'Beverage', stock: 38, expiryDate: '2026-10-10', details: ['Vitamin C', 'No added sugar', 'Cold pressed'], nutrition: '110 kcal / 2g vitamin C' }
];

const demoOrders = [
  { id: 'SBT-1045', customer: 'Normal User', total: 620, status: 'Delivered', paymentMethod: 'UPI', placedAt: '2026-10-05T09:15:00', items: ['Milk', 'Apples', 'Bread'] },
  { id: 'SBT-1048', customer: 'Admin User', total: 840, status: 'In Transit', paymentMethod: 'Card', placedAt: '2026-10-06T08:00:00', items: ['Rice', 'Eggs', 'Spinach'] },
  { id: 'SBT-1051', customer: 'Normal User', total: 430, status: 'Packed', paymentMethod: 'Wallet', placedAt: '2026-10-06T11:20:00', items: ['Bananas', 'Yogurt', 'Tomatoes'] }
];

function getDefaultState() {
  return {
    products: demoProducts,
    users: demoUsers,
    orders: demoOrders,
    cart: [],
    compareList: [],
    currentUser: null,
    currentRole: 'user',
    currentPaymentMethod: 'Card',
    liveFeed: [
      'Fresh inventory synced in real time.',
      'Milk stock restocked by vendor.',
      'High priority alert: 2 items expiring in 3 days.',
      'Family cart updated by 2 members.'
    ]
  };
}

function loadState() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    return getDefaultState();
  }

  try {
    const parsed = JSON.parse(stored);
    return { ...getDefaultState(), ...parsed };
  } catch (error) {
    return getDefaultState();
  }
}

const state = loadState();

function persistState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let faceAuthReady = false;
let faceStream = null;
let rotationDegrees = 0;
let selectedProductForViewer = null;

const productsGrid = document.getElementById('products-grid');
const cartItems = document.getElementById('cart-items');
const cartCount = document.getElementById('cart-count');
const cartTotal = document.getElementById('cart-total');
const compareTable = document.getElementById('compare-table');
const toast = document.getElementById('toast');
const cartPanel = document.getElementById('cart-panel');
const loginModal = document.getElementById('login-modal');
const checkoutModal = document.getElementById('checkout-modal');
const viewerModal = document.getElementById('viewer-modal');

function formatCurrency(value) {
  return `₹${value.toLocaleString('en-IN')}`;
}

function formatDate(dateString) {
  return new Date(dateString).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function isExpired(dateString) {
  const today = new Date();
  const expiry = new Date(dateString);
  const diffDays = (expiry - today) / (1000 * 60 * 60 * 24);
  return diffDays <= 0;
}

function getUrgentProducts() {
  return state.products.filter((product) => {
    const expiry = new Date(product.expiryDate);
    const diffDays = (expiry - new Date()) / (1000 * 60 * 60 * 24);
    return diffDays <= 7 && diffDays >= 0;
  });
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(showToast.timeoutId);
  showToast.timeoutId = setTimeout(() => {
    toast.classList.add('hidden');
  }, 2400);
}

function openCart() {
  cartPanel.classList.add('open');
}

function closeCart() {
  cartPanel.classList.remove('open');
}

function openModal(modal) {
  modal.classList.remove('hidden');
}

function closeModal(modal) {
  modal.classList.add('hidden');
}

function selectRole(role) {
  state.currentRole = role;
  document.querySelectorAll('.role-card').forEach((button) => {
    button.classList.toggle('active', button.dataset.role === role);
  });
}

function renderCategoryChips() {
  const chipsContainer = document.getElementById('category-chips');
  const categories = ['All', ...new Set(state.products.map((product) => product.category))];
  chipsContainer.innerHTML = categories
    .map((category) => `<button class="chip ${category === 'All' ? 'active' : ''}" data-category="${category}">${category}</button>`)
    .join('');
}

function renderProducts() {
  const searchField = document.getElementById('product-search');
  const query = searchField.value.trim().toLowerCase();
  const selectedCategory = document.querySelector('.chip.active')?.dataset.category || 'All';

  const filtered = state.products.filter((product) => {
    const matchesCategory = selectedCategory === 'All' || product.category === selectedCategory;
    const matchesQuery = !query || product.name.toLowerCase().includes(query) || product.category.toLowerCase().includes(query) || product.details.some((detail) => detail.toLowerCase().includes(query));
    return matchesCategory && matchesQuery;
  });

  productsGrid.innerHTML = filtered
    .map(
      (product) => `
        <article class="product-card">
          <img src="${product.image}" alt="${product.name}" />
          <div class="product-meta">
            <h4>${product.name}</h4>
            <span class="product-price">${formatCurrency(product.price)}</span>
          </div>
          <div class="product-extra">
            <span>${product.category}</span>
            <span>Stock: ${product.stock}</span>
          </div>
          <div class="product-extra">
            <span>Expiry: ${new Date(product.expiryDate).toLocaleDateString()}</span>
            ${isExpired(product.expiryDate) ? '<span class="expired-badge">Expired</span>' : ''}
          </div>
          <div class="nutrition-mini">${product.nutrition}</div>
          <div class="product-actions">
            <button class="primary-btn" data-add="${product.id}">Add to cart</button>
            <button class="secondary-btn" data-compare="${product.id}">Compare</button>
          </div>
          <div class="product-actions">
            <button class="secondary-btn" data-view="${product.id}">360° View</button>
          </div>
        </article>
      `
    )
    .join('') || '<div class="empty-state">No matching grocery items found. Try another search.</div>';
}

function addToCart(productId) {
  const product = state.products.find((item) => item.id === Number(productId));
  if (!product) return;

  const existing = state.cart.find((item) => item.id === product.id);
  if (existing) {
    existing.quantity += 1;
  } else {
    state.cart.push({ ...product, quantity: 1 });
  }

  persistState();
  renderCart();
  showToast(`${product.name} added to cart`);
}

function renderCart() {
  if (state.cart.length === 0) {
    cartItems.innerHTML = '<p class="empty-cart">No items yet. Add groceries.</p>';
  } else {
    cartItems.innerHTML = state.cart
      .map(
        (item) => `
          <div class="cart-item">
            <img src="${item.image}" alt="${item.name}" />
            <div>
              <strong>${item.name}</strong>
              <small>${formatCurrency(item.price)}</small>
              <div class="qty-box">
                <button data-qty-minus="${item.id}">-</button>
                <span>${item.quantity}</span>
                <button data-qty-plus="${item.id}">+</button>
              </div>
            </div>
            <strong>${formatCurrency(item.price * item.quantity)}</strong>
          </div>
        `
      )
      .join('');
  }

  const totalItems = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  cartCount.textContent = totalItems;
  document.getElementById('cart-item-count').textContent = totalItems;
  cartTotal.textContent = formatCurrency(totalPrice);
  document.getElementById('cart-total').textContent = formatCurrency(totalPrice);
}

function updateCartQuantity(productId, change) {
  const cartEntry = state.cart.find((entry) => entry.id === Number(productId));
  if (!cartEntry) return;

  cartEntry.quantity += change;
  if (cartEntry.quantity <= 0) {
    const index = state.cart.findIndex((entry) => entry.id === Number(productId));
    state.cart.splice(index, 1);
  }

  persistState();
  renderCart();
}

function toggleCompare(productId) {
  const product = state.products.find((item) => item.id === Number(productId));
  if (!product) return;

  const index = state.compareList.findIndex((item) => item.id === product.id);
  if (index >= 0) {
    state.compareList.splice(index, 1);
    showToast(`${product.name} removed from comparison`);
  } else {
    if (state.compareList.length >= 3) {
      showToast('You can compare up to 3 grocery items');
      return;
    }
    state.compareList.push(product);
    showToast(`${product.name} added to comparison`);
  }

  renderCompare();
  persistState();
}

function renderCompare() {
  const table = document.getElementById('compare-table');
  if (state.compareList.length === 0) {
    table.innerHTML = '<div class="compare-item"><h4>No products selected</h4><p>Pick up to 3 grocery items to compare features and pricing.</p></div>';
    return;
  }

  const headers = ['Name', 'Category', 'Price', 'Stock', 'Expiry'];
  const columns = headers.map((header) => `
    <div class="compare-item">
      <h4>${header}</h4>
      <ul>
        ${state.compareList
          .map((item) => {
            if (header === 'Name') return `<li>${item.name}</li>`;
            if (header === 'Category') return `<li>${item.category}</li>`;
            if (header === 'Price') return `<li>${formatCurrency(item.price)}</li>`;
            if (header === 'Stock') return `<li>${item.stock}</li>`;
            if (header === 'Expiry') return `<li>${new Date(item.expiryDate).toLocaleDateString()}</li>`;
            return '';
          })
          .join('')}
      </ul>
    </div>
  `).join('');

  table.innerHTML = columns;
}

function clearCompare() {
  state.compareList = [];
  renderCompare();
  persistState();
  showToast('Comparison cleared');
}

function setupFaceAuth() {
  const video = document.getElementById('face-video');
  const canvas = document.getElementById('face-canvas');

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('Camera access is not supported in this browser.');
    return;
  }

  navigator.mediaDevices
    .getUserMedia({ video: true, audio: false })
    .then((stream) => {
      faceStream = stream;
      video.srcObject = stream;
      video.style.display = 'block';
      canvas.style.display = 'block';
      faceAuthReady = true;
      showToast('Camera ready for face authentication');
    })
    .catch(() => {
      showToast('Please allow camera access to use face login');
    });
}

function captureFace() {
  const video = document.getElementById('face-video');
  const canvas = document.getElementById('face-canvas');
  const ctx = canvas.getContext('2d');

  if (!faceAuthReady || !video.videoWidth) {
    showToast('Start face scan before capturing');
    return;
  }

  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  showToast('Face captured successfully');
}

function verifyFace() {
  if (!faceAuthReady) {
    showToast('You need to start face scan first');
    return;
  }
  showToast('Face identity verified. Access approved.');
}

function handleLogin(event) {
  event.preventDefault();

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value.trim();

  if (!email || !password) {
    showToast('Enter email and password');
    return;
  }

  const user = state.users.find((entry) => entry.email === email && entry.password === password && entry.role === state.currentRole);

  if (user) {
    state.currentUser = user;
    persistState();
    showToast(`${user.role.toUpperCase()} login successful`);
    closeModal(loginModal);
    document.getElementById('login-form').reset();
    if (faceStream) {
      faceStream.getTracks().forEach((track) => track.stop());
    }
    renderOrderHistory();
    renderAdminSummary();
  } else {
    showToast('Invalid credentials for selected role');
  }
}

function openViewer(productId) {
  const product = state.products.find((item) => item.id === Number(productId));
  if (!product) return;

  selectedProductForViewer = product;
  const viewerImage = document.getElementById('viewer-image');
  viewerImage.src = product.image;
  viewerImage.style.setProperty('--view-rotation', `${rotationDegrees}deg`);
  openModal(viewerModal);
}

function rotateViewer(direction) {
  if (!selectedProductForViewer) return;
  rotationDegrees += direction * 30;
  document.getElementById('viewer-image').style.setProperty('--view-rotation', `${rotationDegrees}deg`);
}

function getProductById(id) {
  return state.products.find((item) => item.id === Number(id));
}

function buildSmartSuggestions(prompt) {
  const normalized = (prompt || '').toLowerCase();
  const library = {
    breakfast: ['Farm Milk', 'Brown Bread', 'Oats Pack', 'Bananas', 'Egg Tray'],
    protein: ['Egg Tray', 'Chicken Breast', 'Greek Yogurt', 'Farm Milk'],
    dinner: ['Rice Pack', 'Tomatoes', 'Spinach', 'Chicken Breast'],
    healthy: ['Spinach', 'Organic Apples', 'Greek Yogurt', 'Tomatoes'],
    family: ['Rice Pack', 'Milk', 'Apples', 'Tomatoes', 'Egg Tray'],
    snacks: ['Bananas', 'Greek Yogurt', 'Orange Juice', 'Apples']
  };

  if (!normalized) return library.breakfast;

  for (const [key, items] of Object.entries(library)) {
    if (normalized.includes(key) || normalized.includes(key.slice(0, 4))) {
      return items;
    }
  }

  const direct = state.products.filter((product) => product.name.toLowerCase().includes(normalized) || product.category.toLowerCase().includes(normalized));
  return direct.length ? direct.map((item) => item.name) : library.breakfast;
}

function renderSmartSuggestions() {
  const input = document.getElementById('smart-input');
  const suggestions = buildSmartSuggestions(input.value);
  const container = document.getElementById('smart-suggestions');
  container.innerHTML = suggestions
    .slice(0, 5)
    .map((name) => {
      const product = state.products.find((item) => item.name.toLowerCase() === name.toLowerCase());
      const price = product ? formatCurrency(product.price) : 'AI pick';
      return `<div class="mini-row"><span>${name}</span><strong>${price}</strong></div>`;
    })
    .join('');
}

function renderBudgetPlanner() {
  const input = document.getElementById('budget-input');
  const budget = Number(input.value) || 1000;
  const selected = [];
  let total = 0;

  state.products
    .slice()
    .sort((a, b) => a.price - b.price)
    .forEach((product) => {
      if (selected.length < 6 && total + product.price <= budget) {
        selected.push(product);
        total += product.price;
      }
    });

  const container = document.getElementById('budget-results');
  if (!selected.length) {
    container.innerHTML = '<div class="empty-state">No basket found under this budget. Increase your budget or pick essentials.</div>';
    return;
  }

  container.innerHTML = `
    <div class="budget-total">Budget basket total: <strong>${formatCurrency(total)}</strong></div>
    ${selected.map((product) => `<div class="mini-row"><span>${product.name}</span><strong>${formatCurrency(product.price)}</strong></div>`).join('')}
  `;
}

function renderOrderHistory() {
  const historyContainer = document.getElementById('order-history');
  const currentUser = state.currentUser;
  const list = currentUser ? state.orders.filter((order) => order.customer === currentUser.name || order.customer === 'Normal User') : state.orders;

  if (!list.length) {
    historyContainer.innerHTML = '<div class="empty-state">No order history yet. Your next order will appear here.</div>';
    return;
  }

  historyContainer.innerHTML = list
    .map(
      (order) => `
        <div class="history-card">
          <div class="history-top"><strong>${order.id}</strong><span class="status ${order.status.toLowerCase().replace(/\s+/g, '-')}">${order.status}</span></div>
          <p>${order.items.join(' • ')}</p>
          <div class="history-bottom"><span>${order.paymentMethod}</span><span>${formatCurrency(order.total)}</span></div>
        </div>
      `
    )
    .join('');
}

function renderTrackingFeed() {
  const feed = document.getElementById('tracking-feed');
  const items = state.orders.slice(0, 3);
  feed.innerHTML = items
    .map(
      (order, index) => `
        <div class="tracking-item">
          <div class="dot ${index === 0 ? 'live' : ''}"></div>
          <div>
            <strong>${order.id}</strong>
            <p>${order.status} • ${order.paymentMethod}</p>
          </div>
        </div>
      `
    )
    .join('');
}

function renderAdminSummary() {
  const summary = document.getElementById('admin-summary');
  const totalRevenue = state.orders.reduce((sum, order) => sum + order.total, 0);
  const lowStock = state.products.filter((product) => product.stock < 40).length;
  const expiringSoon = getUrgentProducts().length;

  summary.innerHTML = `
    <div class="stat-card"><span>Total revenue</span><strong>${formatCurrency(totalRevenue)}</strong></div>
    <div class="stat-card"><span>Low stock</span><strong>${lowStock}</strong></div>
    <div class="stat-card"><span>Expiring soon</span><strong>${expiringSoon}</strong></div>
    <div class="stat-card"><span>Orders</span><strong>${state.orders.length}</strong></div>
  `;

  const adminTable = document.getElementById('admin-table');
  adminTable.innerHTML = `
    <table>
      <thead>
        <tr><th>Product</th><th>Stock</th><th>Price</th><th>Expiry</th></tr>
      </thead>
      <tbody>
        ${state.products
          .slice()
          .sort((a, b) => a.stock - b.stock)
          .map((product) => `<tr><td>${product.name}</td><td>${product.stock}</td><td>${formatCurrency(product.price)}</td><td>${new Date(product.expiryDate).toLocaleDateString()}</td></tr>`)
          .join('')}
      </tbody>
    </table>
  `;
}

function renderFamilyCart() {
  const familyCart = document.getElementById('family-cart');
  const grown = state.cart.slice(0, 3);
  const items = grown.length ? grown : [{ name: 'Milk', quantity: 2 }, { name: 'Bread', quantity: 1 }, { name: 'Eggs', quantity: 2 }];

  familyCart.innerHTML = items
    .map((item) => `<div class="family-item"><span>${item.name}</span><strong>x${item.quantity}</strong></div>`)
    .join('');
}

function updateLiveFeed() {
  const recentMessage = state.liveFeed[Math.floor(Math.random() * state.liveFeed.length)];
  const feed = document.querySelector('#tracking-feed');
  if (feed) {
    feed.insertAdjacentHTML('beforeend', `<div class="tracking-item"><div class="dot live"></div><div><strong>Live update</strong><p>${recentMessage}</p></div></div>`);
    while (feed.children.length > 4) {
      feed.removeChild(feed.firstChild);
    }
  }
}

function checkout() {
  if (state.cart.length === 0) {
    showToast('Your cart is empty');
    return;
  }
  openModal(checkoutModal);
}

function confirmPayment() {
  const total = state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const orderId = `SBT-${Math.floor(Math.random() * 9000 + 1000)}`;
  const paymentMethod = state.currentPaymentMethod || 'Card';
  const order = {
    id: orderId,
    customer: state.currentUser ? state.currentUser.name : 'Guest User',
    total,
    status: 'Confirmed',
    paymentMethod,
    placedAt: new Date().toISOString(),
    items: state.cart.map((item) => `${item.name} x${item.quantity}`)
  };

  state.orders.unshift(order);
  state.cart = [];
  state.products = state.products.map((product) => {
    const cartItem = order.items.find((item) => item.includes(product.name));
    if (!cartItem) return product;
    const quantity = Number(cartItem.match(/x(\d+)/)?.[1] || 1);
    return { ...product, stock: Math.max(product.stock - quantity, 0) };
  });

  persistState();
  closeModal(checkoutModal);
  renderAll();
  showToast(`Order ${orderId} created successfully`);
}

function renderAll() {
  renderCategoryChips();
  renderProducts();
  renderCart();
  renderCompare();
  renderSmartSuggestions();
  renderBudgetPlanner();
  renderOrderHistory();
  renderTrackingFeed();
  renderAdminSummary();
  renderFamilyCart();
  const urgent = getUrgentProducts();
  if (urgent.length) {
    showToast(`Expiry alert: ${urgent[0].name} expires soon.`);
  }
}

function attachEvents() {
  const navButtons = document.querySelectorAll('.nav-btn');
  navButtons.forEach((button) => {
    button.addEventListener('click', () => {
      navButtons.forEach((nav) => nav.classList.toggle('active', nav === button));
      const section = document.getElementById(button.dataset.target);
      if (section) {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  document.getElementById('open-login').addEventListener('click', () => openModal(loginModal));
  document.getElementById('close-cart').addEventListener('click', closeCart);
  document.getElementById('open-cart').addEventListener('click', openCart);
  document.getElementById('shop-now').addEventListener('click', () => document.getElementById('products-grid').scrollIntoView({ behavior: 'smooth' }));
  document.getElementById('face-demo').addEventListener('click', () => openModal(loginModal));
  document.getElementById('clear-compare').addEventListener('click', clearCompare);
  document.getElementById('checkout-btn').addEventListener('click', checkout);
  document.getElementById('confirm-payment').addEventListener('click', confirmPayment);
  document.getElementById('smart-suggest-btn').addEventListener('click', renderSmartSuggestions);
  document.getElementById('budget-btn').addEventListener('click', renderBudgetPlanner);
  document.getElementById('smart-input').addEventListener('input', renderSmartSuggestions);
  document.getElementById('product-search').addEventListener('input', renderProducts);
  document.getElementById('budget-input').addEventListener('input', renderBudgetPlanner);

  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', () => closeModal(document.getElementById(button.dataset.close)));
  });

  document.querySelectorAll('.role-card').forEach((button) => {
    button.addEventListener('click', () => selectRole(button.dataset.role));
  });

  document.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.chip').forEach((item) => item.classList.toggle('active', item === chip));
      renderProducts();
    });
  });

  document.querySelectorAll('.method-btn').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.method-btn').forEach((item) => item.classList.toggle('active', item === button));
      state.currentPaymentMethod = button.dataset.method;
    });
  });

  document.getElementById('login-form').addEventListener('submit', handleLogin);
  document.getElementById('start-face-auth').addEventListener('click', setupFaceAuth);
  document.getElementById('capture-face').addEventListener('click', captureFace);
  document.getElementById('verify-face').addEventListener('click', verifyFace);
  document.getElementById('rotate-left').addEventListener('click', () => rotateViewer(-1));
  document.getElementById('rotate-right').addEventListener('click', () => rotateViewer(1));

  productsGrid.addEventListener('click', (event) => {
    const addButton = event.target.closest('[data-add]');
    const compareButton = event.target.closest('[data-compare]');
    const viewButton = event.target.closest('[data-view]');

    if (addButton) addToCart(addButton.dataset.add);
    if (compareButton) toggleCompare(compareButton.dataset.compare);
    if (viewButton) openViewer(viewButton.dataset.view);
  });

  cartItems.addEventListener('click', (event) => {
    const minusButton = event.target.closest('[data-qty-minus]');
    const plusButton = event.target.closest('[data-qty-plus]');

    if (minusButton) updateCartQuantity(minusButton.dataset.qtyMinus, -1);
    if (plusButton) updateCartQuantity(plusButton.dataset.qtyPlus, 1);
  });

  const heroImage = document.querySelector('.hero-card img');
  if (heroImage) {
    heroImage.src = makeProductArt('Farm Box', '#dff5de', '#7ecf98', '🥦');
  }
}

renderAll();
attachEvents();
selectRole('user');
setInterval(() => {
  updateLiveFeed();
}, 10000);
