const state = {
  products: [],
  filteredProducts: [],
  cart: [],
  compare: [],
  favorites: [],
  expiryAlerts: [],
  lastExpiryAlertKey: null,
  lastPurchaseExpiryNoticeKey: null,
  selectedVariants: {},
  user: null,
  token: null,
  selectedRole: 'user',
  rotation: 0,
  viewerPointerX: null,
  activeCategory: 'All',
  sort: 'popular',
  lastOrderId: null,
  lastOrderItems: [],
  paymentCheckTimer: null,
  trackingOrderId: null,
  upiConfigured: null,
  upiConfigurationError: null
};
const { getProductOptions, getSelectedOption } = window.SmartBasketProductOptions;
let authMode = 'login';
let faceStream = null;
let faceCaptured = false;
let faceDetector = null;
let faceDetectorReady = null;
let faceDetectionResult = [];
let faceAuthStarting = false;
let barcodeStream = null;
let barcodeDetector = null;
let barcodeScanTimer = null;
let scannedProductId = null;
let pendingInstallPrompt = null;
const featuredRecipeSeeds = [
  {
    id: 'veg-pulao',
    name: 'Vegetable Pulao (Palav)',
    emoji: '🍛',
    time: '35 min',
    description: 'Fragrant one-pot rice with vegetables and whole spices.',
    ingredients: ['Basmati Rice', 'Onions', 'Carrots', 'Peas', 'Green Beans', 'Ginger', 'Garlic', 'Green Chilli', 'Mint', 'Coriander', 'Cumin Seeds', 'Bay Leaves', 'Garam Masala', 'Ghee'],
  },
  {
    id: 'noodles',
    name: 'Vegetable Noodles',
    emoji: '🍜',
    time: '25 min',
    description: 'Quick stir-fried noodles with crunchy vegetables.',
    ingredients: ['Noodles', 'Carrots', 'Green Capsicum', 'Green Beans', 'Spring Onion', 'Garlic', 'Ginger', 'Soy Sauce', 'Black Pepper Powder', 'Sunflower Oil'],
  },
  {
    id: 'rice-bath',
    name: 'Karnataka Rice Bath',
    emoji: '🍲',
    time: '40 min',
    description: 'A comforting, gently spiced rice and vegetable one-pot meal.',
    ingredients: ['Sona Masoori Rice', 'Tomatoes', 'Onions', 'Potatoes', 'Peas', 'Carrots', 'Green Beans', 'Ginger', 'Garlic', 'Green Chilli', 'Mint', 'Coriander', 'Turmeric Powder', 'Cumin Seeds', 'Ghee'],
  },
  {
    id: 'poha',
    name: 'Vegetable Poha',
    emoji: '🥣',
    time: '20 min',
    description: 'A light, savory breakfast made with flattened rice.',
    ingredients: ['Poha', 'Onions', 'Potatoes', 'Peas', 'Green Chilli', 'Curry Leaves', 'Mustard Seeds', 'Peanuts', 'Lemon', 'Coriander'],
  },
  {
    id: 'paneer-curry',
    name: 'Paneer Curry',
    emoji: '🧀',
    time: '35 min',
    description: 'Paneer simmered in a rich tomato and spice gravy.',
    ingredients: ['Paneer', 'Tomatoes', 'Onions', 'Ginger', 'Garlic', 'Fresh Cream', 'Butter', 'Garam Masala', 'Turmeric Powder', 'Cumin Seeds', 'Coriander'],
  },
  {
    id: 'dal-rice',
    name: 'Dal Rice',
    emoji: '🍚',
    time: '35 min',
    description: 'Everyday lentils and rice with a simple aromatic tempering.',
    ingredients: ['Toor Dal', 'Sona Masoori Rice', 'Tomatoes', 'Onions', 'Garlic', 'Turmeric Powder', 'Cumin Seeds', 'Ghee', 'Coriander'],
  }
];
function normalizeRecipeName(name) {
  return name
    .replace(/\s+—\s+.+$/, '')
    .replace(/\([^)]*\)/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const recipesByName = new Map();
[...featuredRecipeSeeds, ...window.SmartBasketRecipeCatalog].forEach((recipe) => {
  const key = normalizeRecipeName(recipe.name);
  if (!recipesByName.has(key)) recipesByName.set(key, recipe);
});
const recipes = [...recipesByName.values()];
const featuredRecipeIds = [
  'veg-pulao',
  'noodles',
  'rice-bath',
  ...recipes.filter((recipe) => /^Hyderabadi Chicken Biryani —/.test(recipe.name)).slice(0, 1).map((recipe) => recipe.id),
  ...recipes.filter((recipe) => /^Paneer Kadai —/.test(recipe.name)).slice(0, 1).map((recipe) => recipe.id)
];
const featuredRecipes = featuredRecipeIds
  .map((id) => recipes.find((recipe) => recipe.id === id))
  .filter(Boolean);
let showAllRecipes = false;
let selectedRecipeId = null;
let recipeServings = 1;
let recipePage = 0;
const recipePageSize = 36;

function showInstallAppInstructions() {
  const help = document.getElementById('install-app-help');
  const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isAndroid = /Android/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  const isLocalhost = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const needsHttps = location.protocol !== 'https:' && !isLocalhost;

  if (isStandalone) {
    help.innerHTML = '<p class="install-app-tip"><strong>SmartBasket is already installed.</strong> Open it from your home screen to use the app.</p>';
  } else if (needsHttps) {
    help.innerHTML = '<p class="install-app-tip"><strong>This phone-test link cannot install the app.</strong> It uses HTTP, and mobile browsers require an HTTPS website to install SmartBasket. The app is not an APK download. Publish it to an HTTPS address, open that address on your phone, then tap <strong>Get the app</strong> again.</p>';
  } else if (isIos) {
    help.innerHTML = '<ol><li>Open this website in <strong>Safari</strong>.</li><li>Tap the <strong>Share</strong> button.</li><li>Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li></ol>';
  } else if (isAndroid) {
    help.innerHTML = '<ol><li>Open this website in <strong>Chrome</strong>.</li><li>Tap the browser menu (⋮).</li><li>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>, then confirm.</li></ol>';
  } else {
    help.innerHTML = '<p>Open this website in your mobile browser’s menu and choose <strong>Install app</strong> or <strong>Add to Home Screen</strong>. On iPhone/iPad, use Safari’s Share button.</p>';
  }
  openModal('install-app-modal');
}

async function handleInstallApp() {
  if (pendingInstallPrompt) {
    const installPrompt = pendingInstallPrompt;
    pendingInstallPrompt = null;
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        document.querySelectorAll('[data-install-app]').forEach((button) => button.classList.add('hidden'));
      }
    } catch (error) {
      console.error('SmartBasket install prompt failed:', error);
      showInstallAppInstructions();
    }
    return;
  }
  showInstallAppInstructions();
}

const els = {
  productGrid: document.getElementById('product-grid'),
  categoryList: document.getElementById('category-list'),
  cartItems: document.getElementById('cart-items'),
  cartCount: document.getElementById('cart-count'),
  cartTotalItems: document.getElementById('cart-total-items'),
  cartTotalPrice: document.getElementById('cart-total-price'),
  compareGrid: document.getElementById('compare-grid'),
  statsGrid: document.getElementById('stats-grid'),
  historyList: document.getElementById('history-list'),
  suggestionList: document.getElementById('suggestion-list'),
  userPill: document.getElementById('user-pill'),
  heroImage: document.getElementById('hero-image'),
  viewerImage: document.getElementById('viewer-image'),
  cartPanel: document.getElementById('cart-panel'),
  maxPrice: document.getElementById('max-price'),
  globalSearch: document.getElementById('global-search'),
  sortSelect: document.getElementById('sort-select')
};

function money(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`;
}

function formatStock(product) {
  const quantity = Number(product.stock || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 });
  return product.stock_unit || product.stockUnit
    ? `${quantity} ${product.stock_unit || product.stockUnit}`
    : quantity;
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  if (state.token) headers.set('Authorization', `Bearer ${state.token}`);
  return fetch(url, { ...options, headers, cache: 'no-store' });
}

function readStoredSession() {
  try {
    state.token = localStorage.getItem('smartbasket-session-token');
    const storedUser = localStorage.getItem('smartbasket-session-user');
    state.user = storedUser ? JSON.parse(storedUser) : null;
    if (!state.token || !state.user || typeof state.user !== 'object') {
      state.token = null;
      state.user = null;
    }
  } catch (error) {
    console.error('Saved login could not be read:', error);
    state.token = null;
    state.user = null;
  }
}

function storeSession() {
  try {
    localStorage.setItem('smartbasket-session-token', state.token);
    localStorage.setItem('smartbasket-session-user', JSON.stringify(state.user));
    return true;
  } catch (error) {
    console.error('Saved login could not be stored:', error);
    return false;
  }
}

function clearStoredSession() {
  try {
    localStorage.removeItem('smartbasket-session-token');
    localStorage.removeItem('smartbasket-session-user');
  } catch (error) {
    console.error('Saved login could not be cleared:', error);
  }
}

async function restoreStoredSession() {
  if (!state.token) return;

  try {
    const response = await apiFetch('/api/auth/session');
    const result = await response.json();
    if (response.status === 401) {
      state.token = null;
      state.user = null;
      clearStoredSession();
      setUser(null);
      document.getElementById('app-shell').classList.add('hidden');
      document.getElementById('login-modal').classList.remove('hidden');
      showToast(result.message || 'Your saved login has expired. Please log in again.');
      return;
    }
    if (!response.ok || !result.success || !result.user) {
      throw new Error(result.message || 'Your saved login could not be verified.');
    }

    state.user = result.user;
    if (!storeSession()) {
      showToast('Your saved login could not be updated in this browser.');
    }
    setUser(result.user);
    document.getElementById('app-shell').classList.remove('hidden');
    document.getElementById('login-modal').classList.add('hidden');
    await Promise.all([loadHistory(), loadAdminStats(), loadManagementProducts(), loadCustomerSupportTickets(), loadExpiryAlerts(), loadCustomerFeedback()]);
  } catch (error) {
    console.error('Saved login verification failed:', error);
    if (state.user) {
      setUser(state.user);
      document.getElementById('app-shell').classList.remove('hidden');
      document.getElementById('login-modal').classList.add('hidden');
    }
    showToast('Could not verify your saved login right now. Please try again shortly.');
  }
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.add('hidden'), 4200);
}

function isExpired(dateString) {
  const diff = (new Date(dateString) - new Date()) / (1000 * 60 * 60 * 24);
  return diff <= 0;
}

function expiryLabel(days) {
  if (days === 0) return 'Expires today';
  if (days === 1) return 'Expires tomorrow';
  return `Expires in ${days} days`;
}

function formatExpiryDate(dateString) {
  if (!dateString) return 'Not specified';
  const date = new Date(`${dateString}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? 'Not specified'
    : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getExpiryStatus(dateString) {
  if (!dateString) return { label: 'Expiry date unavailable', className: 'unknown' };

  const expiry = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(expiry.getTime())) return { label: 'Expiry date unavailable', className: 'unknown' };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysUntilExpiry = Math.round((expiry - today) / (1000 * 60 * 60 * 24));
  if (daysUntilExpiry < 0) return { label: 'Expired', className: 'expired' };
  if (daysUntilExpiry === 0) return { label: 'Expires today', className: 'expiring' };
  if (daysUntilExpiry <= 3) return { label: expiryLabel(daysUntilExpiry), className: 'expiring' };
  return { label: expiryLabel(daysUntilExpiry), className: 'fresh' };
}

function daysUntilExpiry(dateString) {
  if (!dateString) return null;
  const expiry = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(expiry.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((expiry - today) / (1000 * 60 * 60 * 24));
}

function expiryBadgeMarkup(productId) {
  const alert = state.expiryAlerts.find((item) => Number(item.id) === Number(productId));
  return alert ? `<span class="expiry-badge">${expiryLabel(Number(alert.daysToExpiry))}</span>` : '';
}

const PRODUCT_PHOTOS = {
  'Fruits & Berries': './images/fruits.jpg',
  'Vegetables & Fresh Produce': './images/vegetables.jpg',
  'Dairy, Refrigerated & Eggs': './images/dairy.jpg',
  'Grains, Flours & Millets': './images/grains.jpg',
  'Pulses, Dals & Lentils': './images/fresh.jpg',
  'Spices, Seeds & Seasonings': './images/spices.jpg',
  'Oils, Sweeteners & Condiments': './images/fresh.jpg',
  'Snacks, Bakery & Beverages': './images/bakery.jpg',
  'Household & Personal Care': './images/household.jpg',
  'General': './images/fresh.jpg'
};

const PRODUCT_PHOTO_SEARCH_HINTS = {
  drumstick: 'moringa pods'
};

const FRUIT_PHOTOS = [
  { names: ['apple'], image: './images/fruits/apple.jpg' },
  { names: ['banana'], image: './images/fruits/banana.jpg' },
  { names: ['orange'], image: './images/fruits/orange.jpg' },
  { names: ['sweet lime'], image: './images/fruits/sweet-lime.jpg' },
  { names: ['mango'], image: './images/fruits/mango.jpg' },
  { names: ['papaya'], image: './images/fruits/papaya.jpg' },
  { names: ['watermelon'], image: './images/fruits/watermelon.jpg' },
  { names: ['muskmelon'], image: './images/fruits/muskmelon.jpg' },
  { names: ['pineapple'], image: './images/fruits/pineapple.jpg' },
  { names: ['pomegranate'], image: './images/fruits/pomegranate.jpg' },
  { names: ['grape'], image: './images/fruits/grapes.jpg' },
  { names: ['guava'], image: './images/fruits/guava.jpg' },
  { names: ['pear'], image: './images/fruits/pear.jpg' },
  { names: ['peach'], image: './images/fruits/peach.jpg' },
  { names: ['plum'], image: './images/fruits/plum.jpg' },
  { names: ['kiwi'], image: './images/fruits/kiwi.jpg' },
  { names: ['avocado'], image: './images/fruits/avocado.jpg' },
  { names: ['strawberr'], image: './images/fruits/strawberry.jpg' },
  { names: ['blueberr'], image: './images/fruits/blueberry.jpg' },
  { names: ['raspberr'], image: './images/fruits/raspberry.jpg' },
  { names: ['blackberr'], image: './images/fruits/blackberry.jpg' },
  { names: ['cherr'], image: './images/fruits/cherry.jpg' },
  { names: ['dragon fruit'], image: './images/fruits/dragon-fruit.jpg' },
  { names: ['coconut'], image: './images/fruits/coconut.jpg' },
  { names: ['lemon'], image: './images/fruits/lemon.jpg' },
  { names: ['litchi', 'lychee'], image: './images/fruits/lychee.jpg' },
  { names: ['sapota', 'chikoo'], image: './images/fruits/sapota.jpg' },
  { names: ['jackfruit'], image: './images/fruits/jackfruit.jpg' },
  { names: ['custard apple'], image: './images/fruits/custard-apple.jpg' },
  { names: ['raisin'], image: './images/fruits/raisins.jpg' },
  { names: ['fig'], image: './images/fruits/fig.jpg' },
  { names: ['date'], image: './images/fruits/dates.jpg' }
];

const productPhotoCache = new Map();
const productPhotoCacheStorageKey = 'smartbasket-product-photo-cache-v2';
const commonsApi = 'https://commons.wikimedia.org/w/api.php';
const photoSearchObserver = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    photoSearchObserver.unobserve(entry.target);
    loadCommonsProductPhoto(entry.target);
  });
}, { rootMargin: '350px' });

function readProductPhotoCache() {
  try {
    const saved = JSON.parse(localStorage.getItem(productPhotoCacheStorageKey) || '{}');
    Object.entries(saved).forEach(([key, photo]) => {
      if (photo && typeof photo.url === 'string' && typeof photo.sourceUrl === 'string') {
        productPhotoCache.set(key, photo);
      }
    });
    localStorage.removeItem('smartbasket-product-photo-cache');
  } catch (error) {
    console.warn('Saved product photo cache could not be read:', error);
  }
}

function saveProductPhotoCache() {
  try {
    localStorage.setItem(
      productPhotoCacheStorageKey,
      JSON.stringify(Object.fromEntries(productPhotoCache))
    );
  } catch (error) {
    console.warn('Product photo cache could not be saved:', error);
  }
}

function getPhotoSearchKey(image) {
  return String(image.dataset.photoSearch || '').trim().toLowerCase();
}

function getCommonsMetadataText(metadata, key, fallback) {
  const value = metadata?.[key]?.value;
  if (typeof value !== 'string' || !value.trim()) return fallback;
  const text = value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
  return text.replace(/\s+/g, ' ').trim() || fallback;
}

function addProductPhotoCredit(image, photo) {
  const wrapper = image.closest('.product-img-wrap');
  if (!wrapper) return;
  let credit = wrapper.querySelector('.product-photo-credit');
  if (!credit) {
    credit = document.createElement('span');
    credit.className = 'product-photo-credit';
    wrapper.append(credit);
  }
  credit.replaceChildren();

  const source = document.createElement('a');
  source.href = photo.sourceUrl;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = `Photo: ${photo.title}`;
  credit.append(source);

  if (photo.artist) {
    credit.append(document.createTextNode(` · ${photo.artist}`));
  }
  if (photo.license && photo.licenseUrl) {
    const license = document.createElement('a');
    license.href = photo.licenseUrl;
    license.target = '_blank';
    license.rel = 'noopener noreferrer';
    license.textContent = photo.license;
    credit.append(document.createTextNode(' · '), license);
  }
}

async function findCommonsProductPhoto(searchText) {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: `filetype:bitmap ${searchText}`,
    gsrnamespace: '6',
    gsrlimit: '1',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '640',
    format: 'json',
    origin: '*'
  });
  const response = await fetch(`${commonsApi}?${params}`, { cache: 'force-cache' });
  if (!response.ok) throw new Error(`Product photo search failed (${response.status}).`);
  const result = await response.json();
  const page = Object.values(result.query?.pages || {})[0];
  const imageInfo = page?.imageinfo?.[0];
  if (!imageInfo?.thumburl || !imageInfo?.descriptionurl) return null;
  if (!/^https:\/\/(thumb\.wikimedia\.org|upload\.wikimedia\.org)\//.test(imageInfo.thumburl)) return null;
  if (!/^https:\/\/commons\.wikimedia\.org\//.test(imageInfo.descriptionurl)) return null;

  const metadata = imageInfo.extmetadata || {};
  const licenseUrl = metadata.LicenseUrl?.value || '';
  return {
    url: imageInfo.thumburl,
    sourceUrl: imageInfo.descriptionurl,
    title: getCommonsMetadataText(metadata, 'ObjectName', page.title.replace(/^File:/, '')),
    artist: getCommonsMetadataText(metadata, 'Artist', ''),
    license: getCommonsMetadataText(metadata, 'LicenseShortName', ''),
    licenseUrl: /^https:\/\//.test(licenseUrl) ? licenseUrl : ''
  };
}

async function loadCommonsProductPhoto(image) {
  if (!image.isConnected || !image.dataset.photoSearch) return;
  const key = getPhotoSearchKey(image);
  try {
    let photo = productPhotoCache.get(key);
    if (!photo) {
      photo = await findCommonsProductPhoto(image.dataset.photoSearch);
      if (!photo) return;
      productPhotoCache.set(key, photo);
      saveProductPhotoCache();
    }
    if (!image.isConnected) return;
    image.src = photo.url;
    addProductPhotoCredit(image, photo);
  } catch (error) {
    console.warn(`Using the local fallback image for ${image.alt}:`, error);
  }
}

function observeProductPhotos(container) {
  container.querySelectorAll('img[data-photo-search]').forEach((image) => {
    const cachedPhoto = productPhotoCache.get(getPhotoSearchKey(image));
    if (cachedPhoto) {
      image.src = cachedPhoto.url;
      addProductPhotoCredit(image, cachedPhoto);
    } else if (photoSearchObserver) {
      photoSearchObserver.observe(image);
    } else {
      loadCommonsProductPhoto(image);
    }
  });
}

function getRealProductImage(product) {
  const rawImage = String(product.image || '').trim();
  if (rawImage.startsWith('http') || rawImage.startsWith('data:image')) {
    return rawImage;
  }

  const category = String(product.categoryLabel || product.category || 'General').trim();
  const name = String(product.name || '').toLowerCase();
  const fruit = FRUIT_PHOTOS.find((entry) => entry.names.some((fruitName) => name.includes(fruitName)));
  const isFruitCategory = category.toLowerCase().includes('fruit') || category === 'Snacks, Bakery & Beverages';
  if (fruit && (isFruitCategory || name.trim() === 'lemon')) {
    return fruit.image;
  }

  return getProductImageFallback(product);
}

function getProductImageFallback(product) {
  const category = String(product.categoryLabel || product.category || '').toLowerCase();
  if (category.includes('fruit')) return PRODUCT_PHOTOS['Fruits & Berries'];
  if (category.includes('vegetable') || category.includes('produce') || category.includes('greens')) return PRODUCT_PHOTOS['Vegetables & Fresh Produce'];
  if (category.includes('dairy') || category.includes('egg')) return PRODUCT_PHOTOS['Dairy, Refrigerated & Eggs'];
  if (category.includes('grain') || category.includes('staple') || category.includes('flour')) return PRODUCT_PHOTOS['Grains, Flours & Millets'];
  if (category.includes('pulse') || category.includes('lentil')) return PRODUCT_PHOTOS['Pulses, Dals & Lentils'];
  if (category.includes('spice')) return PRODUCT_PHOTOS['Spices, Seeds & Seasonings'];
  if (category.includes('oil') || category.includes('condiment')) return PRODUCT_PHOTOS['Oils, Sweeteners & Condiments'];
  if (category.includes('snack') || category.includes('bakery') || category.includes('beverage')) return PRODUCT_PHOTOS['Snacks, Bakery & Beverages'];
  if (category.includes('household') || category.includes('care')) return PRODUCT_PHOTOS['Household & Personal Care'];
  return PRODUCT_PHOTOS[product.categoryLabel || product.category] || PRODUCT_PHOTOS.General;
}

function getProductPhotoSearch(product) {
  const name = String(product.name || '').trim();
  const hint = PRODUCT_PHOTO_SEARCH_HINTS[name.toLowerCase()];
  return [name, hint].filter(Boolean).join(' ');
}

function getCurrentProductOption(product) {
  return getSelectedOption(product, state.selectedVariants[product.id]);
}

function hasSavedPrice(product) {
  return Number.isFinite(Number(product.price)) &&
    Number(product.price) > 0;
}

function getVariantPrice(product, option = getCurrentProductOption(product)) {
  if (!hasSavedPrice(product)) return null;
  return Math.round(Number(product.price) * option.multiplier * 100) / 100;
}

function getProductImageMarkup(product, className = '') {
  const fallback = getProductImageFallback(product);
  const category = String(product.categoryLabel || product.category || 'grocery').trim();
  const hasProductSpecificPhoto = product.image && product.image !== fallback;
  const needsCommonsPhoto = hasProductSpecificPhoto
    ? ''
    : ` data-photo-search="${escapeHTML(getProductPhotoSearch(product))}"`;
  return `<img${className ? ` class="${className}"` : ''} src="${escapeHTML(product.image || fallback)}" data-fallback-image="${escapeHTML(fallback)}"${needsCommonsPhoto} alt="${escapeHTML(product.name)}" loading="lazy" />`;
}

function handleProductImageError(event) {
  const image = event.target.closest?.('img[data-fallback-image]');
  if (!image) return;
  const fallback = image.dataset.fallbackImage;
  if (fallback && image.getAttribute('src') !== fallback) {
    image.src = fallback;
  }
}

function parseProducts(products) {
  return products.map((product) => {
    const categoryLabel = product.category || product.categoryLabel || 'General';
    return {
      ...product,
      image: getRealProductImage({ ...product, categoryLabel }),
      rating: Number(product.rating || 4.5),
      expiryDate: product.expiry_date || '',
      stockUnit: product.stock_unit || product.stockUnit || '',
      categoryLabel
    };
  });
}

async function fetchProducts({ quiet = false } = {}) {
  try {
    const res = await fetch('/api/products', { cache: 'no-store' });
    if (!res.ok) throw new Error('Product list could not be loaded.');
    const products = await res.json();
    if (!Array.isArray(products)) throw new Error('Product data was invalid.');
    const updatedProducts = parseProducts(products);
    const updatedById = new Map(updatedProducts.map((product) => [Number(product.id), product]));
    const unavailableCartItems = state.cart.filter((item) => {
      const updated = updatedById.get(Number(item.id));
      return !updated || !hasSavedPrice(updated);
    });
    state.products = updatedProducts;
    state.compare = state.compare.map((item) => {
      const updated = updatedById.get(Number(item.id));
      if (!updated) return null;
      const option = getSelectedOption(updated, item.variantKey);
      return { ...updated, variantKey: option.key, unit: option.label, price: getVariantPrice(updated, option) };
    }).filter(Boolean);
    state.cart = state.cart
      .map((item) => {
        const updated = updatedById.get(Number(item.id));
        if (!updated) return null;
        const option = getSelectedOption(updated, item.variantKey);
        return {
          ...item,
          ...updated,
          variantKey: option.key,
          variantLabel: option.label,
          variantMultiplier: option.multiplier,
          price: getVariantPrice(updated, option),
          quantity: item.quantity
        };
      })
      .filter((item) => item && hasSavedPrice(item));
    applyFilters();
    renderCart();
    renderCompare();
    if (unavailableCartItems.length) {
      showToast('Items without a saved price were removed from your cart.');
    }
  } catch (error) {
    console.error('Product list refresh failed:', error);
    if (!quiet) showToast(error.message || 'Unable to load products.');
  }
}

let liveRefreshInProgress = false;

async function refreshLiveData() {
  if (document.visibilityState === 'hidden' || liveRefreshInProgress) return;
  liveRefreshInProgress = true;
  try {
    await fetchProducts({ quiet: true });
    await loadSuggestions({ quiet: true });
    if (state.user?.role === 'user') {
      await Promise.all([loadHistory(), loadExpiryAlerts()]);
    }
    if (state.user?.role === 'admin') {
      await loadAdminOrders({ quiet: true });
    }
    if (state.trackingOrderId && !document.getElementById('tracking-modal').classList.contains('hidden')) {
      await showOrderTracking(state.trackingOrderId, { quiet: true });
    }
  } finally {
    liveRefreshInProgress = false;
  }
}

function getCategories() {
  return ['All', ...new Set(state.products.map((item) => item.categoryLabel))];
}

function showProductsPanel() {
  const panel = document.querySelector('.catalog-panel');
  if (panel) {
    panel.classList.remove('hidden');
  }
}

function renderProductsMenu() {
  const menu = document.getElementById('products-menu');
  if (!menu) return;

  const categories = getCategories();
  const buttons = categories.map((category) => `
    <button class="products-menu-item ${state.activeCategory === category ? 'active' : ''}" type="button" data-category-shortcut="${category}">${category === 'All' ? 'All items' : category}</button>
  `).join('');

  menu.innerHTML = buttons;
}

function renderCategoryChips() {
  const categories = getCategories();
  els.categoryList.innerHTML = categories.map((category) => `
    <button class="chip ${state.activeCategory === category ? 'active' : ''}" data-category="${category}">${category}</button>
  `).join('');
}

function matchesCategory(product, category) {
  if (category === 'All' || product.categoryLabel === category) return true;
  if (category === 'Vegetables & Fresh Produce') {
    return /vegetable|leafy|produce|greens/i.test(product.categoryLabel);
  }
  return false;
}

function applyFilters() {
  const searchTerm = (els.globalSearch.value || '').toLowerCase();
  const maxPrice = Number(els.maxPrice.value || 5000);
  const category = state.activeCategory;

  state.filteredProducts = state.products.filter((product) => {
    const categoryMatches = matchesCategory(product, category);
    const price = getVariantPrice(product);
    const matchesPrice = price === null || price <= maxPrice;
    const matchesSearch = !searchTerm || `${product.name} ${product.categoryLabel}`.toLowerCase().includes(searchTerm);
    return categoryMatches && matchesPrice && matchesSearch;
  });

  sortProducts();
  renderProducts();
  renderCategoryChips();
  renderProductsMenu();
}

function sortProducts() {
  const sort = state.sort;
  state.filteredProducts = [...state.filteredProducts].sort((a, b) => {
    if (sort === 'price-low' || sort === 'price-high') {
      const aPrice = getVariantPrice(a);
      const bPrice = getVariantPrice(b);
      if (aPrice === null) return bPrice === null ? 0 : 1;
      if (bPrice === null) return -1;
      return sort === 'price-low' ? aPrice - bPrice : bPrice - aPrice;
    }
    if (sort === 'rating') return Number(b.rating) - Number(a.rating);
    return Number(b.stock) - Number(a.stock);
  });
}

function renderProducts() {
  if (!state.filteredProducts.length) {
    els.productGrid.innerHTML = '<div class="product-card"><h4>No products found</h4><p>Try a new search or raise the max price.</p></div>';
    return;
  }

  els.productGrid.innerHTML = state.filteredProducts.map((product) => `
    <article class="product-card" draggable="true" data-draggable-product="${product.id}">
      <div class="product-img-wrap">
        <span class="product-badge">${escapeHTML(product.categoryLabel)}</span>
        <button class="wishlist ${state.favorites.includes(Number(product.id)) ? 'active' : ''}" data-favorite-product="${product.id}" aria-label="${state.favorites.includes(Number(product.id)) ? 'Remove from favorites' : 'Add to favorites'}" aria-pressed="${state.favorites.includes(Number(product.id))}">${state.favorites.includes(Number(product.id)) ? '♥' : '♡'}</button>
        ${getProductImageMarkup(product)}
      </div>
      <h4>${escapeHTML(product.name)}</h4>
      <p>Selected size · ${escapeHTML(getCurrentProductOption(product).label)}</p>
      <p class="product-expiry">Best before ${escapeHTML(formatExpiryDate(product.expiryDate))} · ${escapeHTML(getExpiryStatus(product.expiryDate).label)}</p>
      <div class="rating-row">
        ${expiryBadgeMarkup(product.id)}
        <span class="star">★</span>
        <span>${product.rating.toFixed(1)}</span>
        <span>(${escapeHTML(formatStock(product))} left)</span>
      </div>
      <div class="variant-picker" role="group" aria-label="Choose size for ${escapeHTML(product.name)}">
        ${getProductOptions(product).options.map((option) => `
          <button class="variant-option ${getCurrentProductOption(product).key === option.key ? 'active' : ''}" type="button" data-product-variant="${product.id}" data-variant-key="${option.key}" aria-pressed="${getCurrentProductOption(product).key === option.key}">${escapeHTML(option.label)}</button>
        `).join('')}
      </div>
      <div class="price-row">
        <div class="price-block">
          <strong>${hasSavedPrice(product) ? money(getVariantPrice(product)) : 'Price unavailable'}</strong>
        </div>
      </div>
      <div class="product-actions">
        <button class="primary-btn" data-view-product="${product.id}">Select item</button>
        <button class="secondary-btn" data-compare-product="${product.id}">Compare</button>
      </div>
    </article>
  `).join('');
  observeProductPhotos(els.productGrid);
}

function findRecipeProduct(name) {
  const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
  const target = normalize(name);
  return state.products.find((product) => normalize(product.name) === target) ||
    state.products.find((product) => normalize(product.name).includes(target));
}

function getRecipeImage(recipe) {
  const name = recipe.name.toLowerCase();
  if (/biryani/.test(name)) return '/images/recipes/biryani.jpg';
  if (/samosa|pakora|pakoda|vada|kachori|puri|chaat|snack|momo/.test(name)) return '/images/recipes/snack.jpg';
  if (/dosa|idli|poha|upma|pessarattu|appam|paniyaram|breakfast/.test(name)) return '/images/recipes/breakfast.jpg';
  if (/halwa|ladoo|rasgulla|rasmalai|kheer|payasam|pudding|sweet|modak|jalebi|sandesh|mishti|mysore pak|shrikhand|basundi|ghevar|thekua|pitha/.test(name)) return '/images/recipes/indian-meal.jpg';
  if (/dal|sambar|rasam|khichdi|khichuri|lentil/.test(name)) return '/images/recipes/dal.jpg';
  if (/rice|pulao|pulav|palav|biryani|pongal|bath|fried rice/.test(name)) return '/images/recipes/rice-bowl.jpg';
  if (/curry|kadai|masala|paneer|chicken|mutton|fish|prawn|kofta|korma|saag|sabzi|stew/.test(name)) return '/images/recipes/curry.jpg';
  if (/thali|meal|thukpa|dhansak|undhiyu|avial|thoran/.test(name)) return '/images/recipes/indian-meal.jpg';
  return '/images/recipes/indian-curry.jpg';
}

function renderRecipeList() {
  const query = document.getElementById('recipe-search').value.trim().toLowerCase();
  const region = document.getElementById('recipe-region-filter').value;
  const searchAllRecipes = showAllRecipes && (query.length > 0 || region !== 'All');
  const sourceRecipes = showAllRecipes
    ? searchAllRecipes ? recipes : recipes.filter((recipe) => !featuredRecipeIds.includes(recipe.id))
    : featuredRecipes;
  const sortedRecipes = showAllRecipes
    ? [...sourceRecipes].sort((a, b) => a.name.localeCompare(b.name))
    : sourceRecipes;
  const matches = sortedRecipes.filter((recipe) => {
    const matchesRegion = !showAllRecipes || region === 'All' || recipe.region === region;
    const searchText = `${recipe.name} ${recipe.description} ${recipe.region || ''} ${(recipe.ingredients || []).join(' ')}`.toLowerCase();
    return matchesRegion && (!showAllRecipes || !query || searchText.includes(query));
  });
  const pageCount = Math.ceil(matches.length / recipePageSize);
  recipePage = Math.min(recipePage, Math.max(0, pageCount - 1));
  const start = recipePage * recipePageSize;
  const pageRecipes = matches.slice(start, start + recipePageSize);
  if (!pageRecipes.some((recipe) => recipe.id === selectedRecipeId)) {
    selectedRecipeId = null;
  }
  const grid = document.getElementById('recipe-grid');
  grid.innerHTML = pageRecipes.length
    ? pageRecipes.map((recipe) => `
      <button class="recipe-card ${recipe.id === selectedRecipeId ? 'active' : ''}" type="button" data-recipe-select="${recipe.id}" aria-pressed="${recipe.id === selectedRecipeId}">
        <img class="recipe-card-image" src="${getRecipeImage(recipe)}" alt="${escapeHTML(recipe.name.replace(/\s+—\s+.+$/, ''))}" loading="lazy" />
        <span class="recipe-card-copy"><strong>${escapeHTML(recipe.name.replace(/\s+—\s+.+$/, ''))}</strong><small>${escapeHTML(recipe.region || 'India-wide')} · ${escapeHTML(recipe.time)} · ${recipe.ingredients.length} ingredients</small></span>
      </button>
    `).join('')
    : '<p class="empty-recipes">No recipes match that search. Try another dish.</p>';
  document.getElementById('recipe-count').textContent = showAllRecipes
    ? matches.length
      ? `Showing ${start + 1}–${Math.min(start + recipePageSize, matches.length)} of ${matches.length.toLocaleString('en-IN')} distinct dishes · ${recipes.length.toLocaleString('en-IN')} unique dishes total`
      : `No matches · ${recipes.length.toLocaleString('en-IN')} unique dishes total`
    : `5 featured dishes · ${recipes.length.toLocaleString('en-IN')} unique dishes in the full list`;
  document.getElementById('recipe-pagination').innerHTML = showAllRecipes && pageCount > 1
    ? `<button type="button" class="secondary-btn" data-recipe-page="${recipePage - 1}" ${recipePage === 0 ? 'disabled' : ''}>Previous</button><span>Page ${recipePage + 1} of ${pageCount.toLocaleString('en-IN')}</span><button type="button" class="secondary-btn" data-recipe-page="${recipePage + 1}" ${recipePage >= pageCount - 1 ? 'disabled' : ''}>Next</button>`
    : '';
}

function renderRecipeDetail() {
  const recipe = recipes.find((item) => item.id === selectedRecipeId);
  const detail = document.getElementById('recipe-detail');
  if (!recipe) {
    detail.classList.add('hidden');
    detail.innerHTML = '';
    return;
  }
  detail.classList.remove('hidden');
  const ingredientProducts = recipe.ingredients.map((name) => ({
    name,
    product: findRecipeProduct(name)
  }));
  const matchedProductCount = ingredientProducts.filter((item) => item.product).length;
  const ingredientPriceTotal = ingredientProducts.reduce((total, item) =>
    total + (item.product && hasSavedPrice(item.product)
      ? getVariantPrice(item.product) * recipeServings
      : 0), 0);
  const unavailablePriceCount = ingredientProducts.filter(({ product }) =>
    product && !hasSavedPrice(product)
  ).length;
  const availablePriceCount = matchedProductCount - unavailablePriceCount;
  const ingredients = ingredientProducts.map(({ name, product }) => {
    return `
      <li class="recipe-ingredient">
        <span>${escapeHTML(name)}<small class="recipe-ingredient-quantity">Shop quantity: ${recipeServings}</small></span>
        ${product
          ? `<span class="recipe-product-match">${hasSavedPrice(product)
            ? money(getVariantPrice(product) * recipeServings)
            : 'Price unavailable'}<button class="secondary-btn" type="button" data-recipe-add="${product.id}" ${hasSavedPrice(product) ? '' : 'disabled'}>Add ×${recipeServings}</button></span>`
          : `<button class="recipe-find-btn" type="button" data-recipe-search="${escapeHTML(name)}">Find in shop</button>`}
      </li>
    `;
  }).join('');
  const itemName = recipe.name.replace(/\s+—\s+.+$/, '');

  detail.innerHTML = `
    <div class="recipe-detail-heading">
      <div>
        <p class="section-label">Selected recipe · ${escapeHTML(recipe.time)}</p>
        <h3>${escapeHTML(recipe.emoji)} ${escapeHTML(itemName)}</h3>
        <p class="muted-copy">${escapeHTML(recipe.description)}</p>
      </div>
    </div>
    <div class="recipe-content">
      <div>
        <h4>Ingredients</h4>
        <label class="recipe-serving-picker">
          Servings
          <select id="recipe-servings" aria-label="Choose number of servings">
            ${Array.from({ length: 8 }, (_, index) => index + 1).map((servings) =>
              `<option value="${servings}" ${recipeServings === servings ? 'selected' : ''}>${servings} ${servings === 1 ? 'serving' : 'servings'}</option>`
            ).join('')}
          </select>
        </label>
        <p class="recipe-hint">Shop quantity is the number of packs. Prices and Add quantities scale with servings.</p>
        <p class="recipe-total-price">${matchedProductCount
          ? availablePriceCount === 0
            ? `Saved prices are unavailable for all ${matchedProductCount} matched ingredients.`
            : `${unavailablePriceCount
              ? `Saved-price subtotal for ${recipeServings} ${recipeServings === 1 ? 'serving' : 'servings'}`
              : `Saved ingredient prices for ${recipeServings} ${recipeServings === 1 ? 'serving' : 'servings'}`}: <strong>${money(ingredientPriceTotal)}</strong>${unavailablePriceCount
                ? ` · ${unavailablePriceCount} ingredient price${unavailablePriceCount === 1 ? '' : 's'} unavailable`
                : ''}`
          : 'No ingredients from this dish currently match shop products.'}</p>
        <ul class="recipe-ingredients">${ingredients}</ul>
      </div>
    </div>
  `;
}

function renderRecipeFinder() {
  renderRecipeList();
  renderRecipeDetail();
}

function setRecipeCatalogView(showAll) {
  showAllRecipes = showAll;
  recipePage = 0;
  selectedRecipeId = null;
  recipeServings = 1;
  document.getElementById('food-list-section').classList.toggle('all-recipes-mode', showAll);
  document.getElementById('recipe-controls').classList.toggle('hidden', !showAll);
  document.getElementById('recipe-catalog-note').classList.toggle('hidden', !showAll);
  document.getElementById('food-list-title').textContent = showAll ? 'All Indian dishes' : 'Featured dishes';
  document.getElementById('recipe-description').textContent = showAll
    ? 'Browse distinct dishes from across India. Select one to view its ingredients and choose servings.'
    : 'Start with palav, noodles, rice bath, biryani, or paneer kadai.';
  document.getElementById('recipe-catalog-toggle').textContent = showAll ? 'Show featured dishes' : 'Browse all dishes';
  document.getElementById('recipe-catalog-toggle').setAttribute('aria-pressed', String(showAll));
  document.getElementById('food-list-btn').textContent = showAll ? 'Featured Dishes' : 'Food List';
  document.getElementById('food-list-btn').setAttribute('aria-pressed', String(showAll));
  document.getElementById('recipe-search').value = '';
  document.getElementById('recipe-region-filter').value = 'All';
  renderRecipeFinder();
}

function populateRecipeRegions() {
  const select = document.getElementById('recipe-region-filter');
  const selectedRegion = select.value || 'All';
  const regions = [...new Set(recipes.map((recipe) => recipe.region).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  select.innerHTML = '<option value="All">All cuisines and regions</option>' +
    regions.map((region) => `<option value="${escapeHTML(region)}">${escapeHTML(region)}</option>`).join('');
  select.value = regions.includes(selectedRegion) ? selectedRegion : 'All';
}

function addToCart(productId, variantKey, quantity = 1) {
  const product = state.products.find((item) => Number(item.id) === Number(productId));
  if (!product) return;
  if (!hasSavedPrice(product)) {
    showToast('This item has no saved price.');
    return;
  }
  const option = getSelectedOption(product, variantKey || state.selectedVariants[product.id]);
  state.selectedVariants[product.id] = option.key;

  const existing = state.cart.find((item) =>
    Number(item.id) === Number(productId) && item.variantKey === option.key
  );
  if (existing) {
    existing.quantity += quantity;
  } else {
    state.cart.push({
      ...product,
      variantKey: option.key,
      variantLabel: option.label,
      variantMultiplier: option.multiplier,
      price: getVariantPrice(product, option),
      quantity
    });
  }

  renderCart();
  closeModal('viewer-modal');
  els.cartPanel.classList.add('open');
  const expiryDate = formatExpiryDate(product.expiryDate);
  const expiryStatus = getExpiryStatus(product.expiryDate);
  showToast(`${quantity} × ${product.name} · ${option.label} added · best before ${expiryDate} (${expiryStatus.label.toLowerCase()})`);
}

function stopBarcodeCamera() {
  if (barcodeScanTimer) clearTimeout(barcodeScanTimer);
  barcodeScanTimer = null;
  if (barcodeStream) barcodeStream.getTracks().forEach((track) => track.stop());
  barcodeStream = null;
  barcodeDetector = null;
  const video = document.getElementById('barcode-video');
  video.srcObject = null;
  video.hidden = true;
}

async function scanBarcodeFrame() {
  if (!barcodeStream || !barcodeDetector) return;
  const video = document.getElementById('barcode-video');
  try {
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      const codes = await barcodeDetector.detect(video);
      if (codes.length) {
        stopBarcodeCamera();
        await lookupScannedBarcode(codes[0].rawValue);
        return;
      }
    }
  } catch (error) {
    console.error('Barcode detection failed:', error);
    stopBarcodeCamera();
    document.getElementById('barcode-scan-status').textContent = 'Camera scanning stopped. Enter the barcode below or try the camera again.';
    return;
  }
  barcodeScanTimer = setTimeout(scanBarcodeFrame, 250);
}

async function startBarcodeCamera() {
  const status = document.getElementById('barcode-scan-status');
  if (barcodeStream) return;
  if (!('BarcodeDetector' in window)) {
    status.textContent = 'Camera barcode scanning is not supported in this browser. Use a connected barcode reader or type the barcode below.';
    document.getElementById('barcode-input').focus();
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    status.textContent = 'Camera access is unavailable. Use a connected barcode reader or type the barcode below.';
    return;
  }
  try {
    const supportedFormats = await window.BarcodeDetector.getSupportedFormats();
    const formats = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128']
      .filter((format) => supportedFormats.includes(format));
    if (!formats.length) {
      status.textContent = 'This camera does not support product barcode formats. Use a connected barcode reader or type the barcode below.';
      return;
    }
    barcodeDetector = new window.BarcodeDetector({ formats });
    barcodeStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false
    });
    const video = document.getElementById('barcode-video');
    video.srcObject = barcodeStream;
    video.hidden = false;
    await video.play();
    status.textContent = 'Point the camera at a product barcode.';
    scanBarcodeFrame();
  } catch (error) {
    console.error('Product barcode camera could not start:', error);
    stopBarcodeCamera();
    status.textContent = error.name === 'NotAllowedError'
      ? 'Camera permission is blocked. Allow camera access, or enter the barcode below.'
      : 'Camera scanning could not start. Enter the barcode below or use a connected reader.';
  }
}

function renderScannedProduct(product) {
  const result = document.getElementById('barcode-product-result');
  const option = getCurrentProductOption(product);
  const price = getVariantPrice(product, option);
  result.innerHTML = `
    <article class="scanned-product-card">
      <strong>${escapeHTML(product.name)}</strong>
      <span>${escapeHTML(product.categoryLabel)} · ${escapeHTML(option.label)}</span>
      <strong class="scanned-product-price">${price === null ? 'Price unavailable' : money(price)}</strong>
      <span>${price === null ? 'Saved price unavailable' : 'Current saved price'} · Stock ${escapeHTML(formatStock(product))}</span>
      <div class="variant-picker" role="group" aria-label="Choose scanned product size">
        ${getProductOptions(product).options.map((item) => `
          <button class="variant-option ${option.key === item.key ? 'active' : ''}" type="button" data-scanned-variant="${escapeHTML(item.key)}" aria-pressed="${option.key === item.key}">${escapeHTML(item.label)}</button>
        `).join('')}
      </div>
      <button class="primary-btn wide" type="button" data-scanned-add="${product.id}" ${price === null ? 'disabled' : ''}>Add ${price === null ? '' : money(price)} to basket</button>
    </article>
  `;
}

async function lookupScannedBarcode(rawBarcode) {
  stopBarcodeCamera();
  const barcode = String(rawBarcode || '').trim();
  const status = document.getElementById('barcode-scan-status');
  const resultElement = document.getElementById('barcode-product-result');
  if (!barcode) {
    status.textContent = 'Scan or enter a product barcode first.';
    return;
  }
  status.textContent = 'Looking up the saved product price…';
  resultElement.innerHTML = '';
  try {
    const response = await apiFetch(`/api/products/barcode/${encodeURIComponent(barcode)}`);
    const record = await response.json();
    if (!response.ok) {
      const message = response.status === 404
        ? 'No product is linked to this barcode yet. Ask an admin to assign it in Admin tools.'
        : record.message || 'This barcode could not be looked up.';
      throw new Error(message);
    }
    const storedProduct = state.products.find((item) => Number(item.id) === Number(record.id));
    if (!storedProduct) throw new Error('The scanned product is not available in the customer catalogue.');
    const product = { ...storedProduct, ...parseProducts([record])[0] };
    state.products = state.products.map((item) =>
      Number(item.id) === Number(product.id) ? product : item
    );
    scannedProductId = Number(product.id);
    state.selectedVariants[product.id] = getProductOptions(product).defaultKey;
    renderScannedProduct(product);
    status.textContent = 'Product found. The price below is the current saved store price.';
  } catch (error) {
    console.error('Scanned barcode lookup failed:', error);
    status.textContent = error.message || 'Could not find this product. Ask an admin to assign its barcode.';
  }
}

function openBarcodeScanner() {
  scannedProductId = null;
  document.getElementById('barcode-input').value = '';
  document.getElementById('barcode-product-result').innerHTML = '';
  document.getElementById('barcode-scan-status').textContent = 'Start the camera or scan/type a product barcode.';
  openModal('barcode-scan-modal');
  startBarcodeCamera();
}

function toggleFavorite(productId) {
  const id = Number(productId);
  const product = state.products.find((item) => Number(item.id) === id);
  if (!product) return;

  if (state.favorites.includes(id)) {
    state.favorites = state.favorites.filter((favoriteId) => favoriteId !== id);
    showToast(`${product.name} removed from favorites`);
  } else {
    state.favorites.push(id);
    showToast(`${product.name} added to favorites`);
  }
  renderProducts();
}

function updateCartQuantity(productId, variantKey, delta) {
  const item = state.cart.find((entry) =>
    Number(entry.id) === Number(productId) && entry.variantKey === variantKey
  );
  if (!item) return;

  item.quantity += delta;
  if (item.quantity <= 0) {
    state.cart = state.cart.filter((entry) =>
      Number(entry.id) !== Number(productId) || entry.variantKey !== variantKey
    );
  }

  renderCart();
}

function renderCart() {
  const totalItems = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = state.cart.reduce((sum, item) =>
    sum + (hasSavedPrice(item) ? Number(item.price) * item.quantity : 0), 0);

  els.cartCount.textContent = totalItems;
  els.cartTotalItems.textContent = totalItems;
  els.cartTotalPrice.textContent = money(total);

  if (!state.cart.length) {
    els.cartItems.innerHTML = '<p style="color: var(--muted);">No items yet. Add something fresh.</p>';
    return;
  }

  els.cartItems.innerHTML = state.cart.map((item) => `
    <div class="cart-item">
      ${getProductImageMarkup(item)}
      <div>
        <strong>${escapeHTML(item.name)}</strong>
        <small>${escapeHTML(item.variantLabel)} · ${hasSavedPrice(item) ? money(item.price) : 'Price unavailable'}</small>
        <div class="qty-control">
          <button data-cart-minus="${item.id}" data-cart-variant="${item.variantKey}">-</button>
          <span>${item.quantity}</span>
          <button data-cart-plus="${item.id}" data-cart-variant="${item.variantKey}">+</button>
        </div>
      </div>
      <strong>${hasSavedPrice(item) ? money(item.price * item.quantity) : 'Unavailable'}</strong>
    </div>
  `).join('');
  observeProductPhotos(els.cartItems);
}

function toggleCompare(productId) {
  const product = state.products.find((item) => Number(item.id) === Number(productId));
  if (!product) return;

  const existingIndex = state.compare.findIndex((item) => Number(item.id) === Number(productId));
  if (existingIndex >= 0) {
    state.compare.splice(existingIndex, 1);
    showToast(`${product.name} removed`);
  } else {
    if (state.compare.length >= 3) {
      showToast('You can compare up to 3 products');
      return;
    }
    const option = getCurrentProductOption(product);
    state.compare.push({
      ...product,
      variantKey: option.key,
      unit: option.label,
      price: getVariantPrice(product, option)
    });
    showToast(`${product.name} added to compare`);
  }

  renderCompare();
  openComparisonPage();
}

function renderMarketplaceComparison() {
  const products = state.compare;
  const retailers = [
    { name: 'SmartBasket', factor: 1, label: 'Current store price' },
    { name: 'Flipkart', factor: 1.03, label: 'Estimated price' },
    { name: 'BigBasket', factor: 0.98, label: 'Estimated price' },
    { name: 'Blinkit', factor: 1.07, label: 'Estimated price' },
    { name: 'Instamart', factor: 1.05, label: 'Estimated price' }
  ];

  const table = `
    <table class="market-compare-table">
      <thead>
        <tr>
          <th scope="col">Store</th>
          ${products.map((product) => `<th scope="col">${escapeHTML(product.name)}<br><small>${escapeHTML(product.unit || 'per item')}</small></th>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${retailers.map((retailer) => `
          <tr>
            <td class="store-name">${retailer.name}<br><small>${retailer.label}</small></td>
            ${products.map((product) => {
              const basePrice = getVariantPrice(product, getSelectedOption(product, product.variantKey));
              if (!hasSavedPrice(product) || !Number.isFinite(basePrice)) {
                return '<td>Price unavailable</td>';
              }
              if (retailer.name === 'SmartBasket') {
                return `<td class="best-estimate">${money(basePrice)}</td>`;
              }
              const estimatedPrice = Math.round(basePrice * retailer.factor);
              return `<td>${money(estimatedPrice)}</td>`;
            }).join('')}
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
  document.getElementById('comparison-table-wrap').innerHTML = table;
}

function openComparisonPage() {
  renderMarketplaceComparison();
  document.getElementById('comparison-page').classList.remove('hidden');
}

function renderCompare() {
  if (!state.compare.length) {
    els.compareGrid.innerHTML = '<div class="compare-item"><h4>No products selected</h4><p style="color: var(--muted); margin: 8px 0 0;">Pick 2 or 3 items to compare prices and features.</p></div>';
    return;
  }

  els.compareGrid.innerHTML = `
    <div class="compare-item">
      <h4>${state.compare.length} product${state.compare.length === 1 ? '' : 's'} selected</h4>
      <p>${state.compare.map((item) => item.name).join(' · ')}</p>
      <button class="secondary-btn" id="open-comparison-btn" type="button">Open price comparison</button>
    </div>
  `;
}

async function loadAdminStats() {
  if (state.user?.role !== 'admin') return;
  try {
    const res = await apiFetch('/api/admin/summary');
    if (!res.ok) throw new Error('Admin summary could not be loaded.');
    const data = await res.json();
    const stats = [
      { label: 'Products', value: data.stats.products },
      { label: 'Orders', value: data.stats.orders },
      { label: 'Revenue', value: money(data.stats.revenue) },
      { label: 'Users', value: data.stats.users }
    ];

    els.statsGrid.innerHTML = stats.map((stat) => `
      <div class="stat-card">
        <p>${stat.label}</p>
        <strong>${stat.value}</strong>
      </div>
    `).join('');
  } catch (error) {
    els.statsGrid.innerHTML = '<div class="stat-card"><p>Metrics unavailable</p></div>';
  }
}

async function loadHistory() {
  if (!state.user || state.user.role !== 'user') {
    els.historyList.innerHTML = '';
    document.getElementById('purchased-expiry-alerts').innerHTML = '';
    return [];
  }
  try {
    const res = await apiFetch('/api/orders/history');
    if (!res.ok) {
      const result = await res.json();
      throw new Error(result.message || 'Order history could not be loaded.');
    }
    const orders = await res.json();
    if (!Array.isArray(orders)) throw new Error('Order history data was invalid.');
    const historyItems = orders.map((order) => ({
      ...order,
      items: JSON.parse(order.items || '[]')
    }));
    const expiringItems = historyItems.flatMap((order) =>
      order.items
        .map((item) => ({ ...item, daysToExpiry: daysUntilExpiry(item.expiryDate) }))
        .filter((item) => item.daysToExpiry === 1 || item.daysToExpiry === 2)
    );
    if (expiringItems.length) {
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const noticeKey = `smartbasket-purchase-expiry-alert-${state.user.id}-${today}`;
      if (state.lastPurchaseExpiryNoticeKey !== noticeKey) {
        state.lastPurchaseExpiryNoticeKey = noticeKey;
        const item = expiringItems[0];
        try {
          if (!localStorage.getItem(noticeKey)) {
            showToast(`The product you bought, ${item.name}, expires in ${item.daysToExpiry} day${item.daysToExpiry === 1 ? '' : 's'}.`);
            localStorage.setItem(noticeKey, 'shown');
          }
        } catch (storageError) {
          console.warn('Purchased expiry reminder frequency could not be saved:', storageError);
          showToast(`The product you bought, ${item.name}, expires in ${item.daysToExpiry} day${item.daysToExpiry === 1 ? '' : 's'}.`);
        }
      }
    }
    document.getElementById('purchased-expiry-alerts').innerHTML = expiringItems.length ? `
      <div class="purchased-expiry-alert">
        <strong>Products you bought expiring soon</strong>
        <ul>
          ${expiringItems.map((item) => `
            <li>
              The product you bought, ${escapeHTML(item.name)}${Number(item.quantity) > 1 ? ` (x${Number(item.quantity)})` : ''}, expires in ${item.daysToExpiry} day${item.daysToExpiry === 1 ? '' : 's'}.
              Best before ${escapeHTML(formatExpiryDate(item.expiryDate))}.
            </li>
          `).join('')}
        </ul>
      </div>
    ` : '';

    if (!historyItems.length) {
      els.historyList.innerHTML = '<div class="history-item"><p>No orders yet.</p></div>';
      return historyItems;
    }

    els.historyList.innerHTML = historyItems.map((order) => `
      <div class="history-item">
        <div>
          <strong>Order #${order.id}</strong>
          <p>${new Date(order.created_at).toLocaleDateString()} • ${money(order.total)}</p>
          <ul class="purchased-items">
            ${order.items.map((item) => `
              <li>
                ${escapeHTML(item.name)}${item.variant ? ` · ${escapeHTML(item.variant)}` : ''} × ${Number(item.quantity)}
                ${item.expiryDate ? ` · Expires ${escapeHTML(formatExpiryDate(item.expiryDate))}` : ''}
              </li>
            `).join('')}
          </ul>
        </div>
        <div class="history-actions">
          <span class="history-status">${order.status}</span>
          <button class="secondary-btn" data-track-order="${order.id}" type="button">Track</button>
        </div>
      </div>
    `).join('');
    return historyItems;
  } catch (error) {
    console.error('Order history refresh failed:', error);
    document.getElementById('purchased-expiry-alerts').innerHTML = '';
    els.historyList.innerHTML = `<div class="history-item"><p>${escapeHTML(error.message || 'History not available.')}</p></div>`;
    return [];
  }
}

async function loadManagementProducts() {
  if (!state.user || !['admin', 'vendor'].includes(state.user.role)) return;
  const endpoint = state.user.role === 'admin' ? '/api/admin/products' : '/api/vendor/products';
  try {
    const response = await apiFetch(endpoint);
    const products = await response.json();
    if (!response.ok) throw new Error(products.message || 'Could not load products.');

    document.getElementById('management-list').innerHTML = products.map((product) => {
      const admin = state.user.role === 'admin';
      const vendorPriceStatus = hasSavedPrice(product)
        ? `Saved price: ${money(product.price)}`
        : 'No saved price yet';
      if (admin) {
        return `
          <div class="management-row admin-management-row" data-management-search="${escapeHTML(`${product.name} ${product.category} ${product.barcode || ''}`.toLowerCase())}">
            <div>
              <strong>${escapeHTML(product.name)}</strong>
              <p>${escapeHTML(product.category)} · ${escapeHTML(formatStock(product))} in stock · ${hasSavedPrice(product) ? money(product.price) : 'Price unavailable'}</p>
            </div>
            <div class="admin-stock-fields">
              <input type="number" min="0" max="1000000" step="0.001" value="${Number(product.stock || 0)}" aria-label="Stock quantity for ${escapeHTML(product.name)}" data-manage-stock="${product.id}" />
              <select aria-label="Stock unit for ${escapeHTML(product.name)}" data-manage-stock-unit="${product.id}">
                <option value="kg" ${(product.stockUnit || product.stock_unit) !== 'g' ? 'selected' : ''}>kg</option>
                <option value="g" ${(product.stockUnit || product.stock_unit) === 'g' ? 'selected' : ''}>g</option>
              </select>
            </div>
            <button class="secondary-btn" type="button" data-save-product="${product.id}" data-save-action="stock">Update stock</button>
            <details class="admin-product-details">
              <summary>Edit price and barcode</summary>
              <div class="admin-product-fields">
                <label>Selling price (₹)
                  <input type="number" min="0.01" max="1000000" step="0.01" value="${Number(product.price || 0)}" aria-label="Selling price for ${escapeHTML(product.name)}" data-manage-price="${product.id}" />
                </label>
                <label>Barcode
                  <input type="text" maxlength="128" value="${escapeHTML(product.barcode || '')}" aria-label="Barcode for ${escapeHTML(product.name)}" data-manage-barcode="${product.id}" />
                </label>
                <button class="secondary-btn" type="button" data-save-product="${product.id}" data-save-action="details">Save price and barcode</button>
              </div>
            </details>
          </div>
        `;
      }
      const value = product.price ?? '';
      return `
        <div class="management-row">
          <div>
            <strong>${escapeHTML(product.name)}</strong>
            <p>${escapeHTML(product.category)} · ${product.stock} in stock · ${vendorPriceStatus}</p>
          </div>
          <input type="number" min="0.01" step="0.01" value="${value}" aria-label="Product price for ${escapeHTML(product.name)}" data-manage-value="${product.id}" />
          <button class="secondary-btn" type="button" data-save-product="${product.id}">Update price</button>
        </div>
      `;
    }).join('');
    filterManagementProducts();
    if (state.user.role === 'admin') {
      document.getElementById('order-fulfillment-panel').classList.remove('hidden');
      document.getElementById('upi-review-panel').classList.remove('hidden');
      await loadAdminOrders();
      await loadPendingUpiPayments();
      await loadAdminSupportTickets();
      document.getElementById('admin-feedback-panel').classList.remove('hidden');
      await loadAdminFeedback();
    } else {
      document.getElementById('order-fulfillment-panel').classList.add('hidden');
      document.getElementById('admin-order-list').innerHTML = '';
      document.getElementById('upi-review-panel').classList.add('hidden');
      document.getElementById('upi-review-list').innerHTML = '';
      document.getElementById('admin-support-panel').classList.add('hidden');
      document.getElementById('admin-support-list').innerHTML = '';
      document.getElementById('admin-feedback-panel').classList.add('hidden');
      document.getElementById('admin-feedback-list').innerHTML = '';
      renderVendorProductOptions();
      await loadIncomingStock();
    }
  } catch (error) {
    console.error('Product management list failed:', error);
    document.getElementById('management-list').innerHTML = `<p>${escapeHTML(error.message)}</p>`;
  }
}

function renderVendorProductOptions() {
  const options = state.products.map((product) =>
    `<option value="${product.id}">${escapeHTML(product.name)} · ${escapeHTML(product.categoryLabel)}</option>`
  ).join('');
  document.getElementById('incoming-product').innerHTML = options;
  document.getElementById('estimate-product').innerHTML = options;
  updatePriceEstimate();
}

async function loadIncomingStock() {
  const list = document.getElementById('incoming-stock-list');
  try {
    const response = await apiFetch('/api/vendor/incoming-stock');
    const deliveries = await response.json();
    if (!response.ok) throw new Error(deliveries.message || 'Incoming goods could not be loaded.');
    list.innerHTML = deliveries.length ? deliveries.map((delivery) => `
      <div class="management-row incoming-stock-row">
        <div>
          <strong>${escapeHTML(delivery.productName)} · ${delivery.quantity} ${escapeHTML(delivery.unit || 'units')}</strong>
          <p>Expected ${escapeHTML(new Date(`${delivery.expectedDate}T00:00:00`).toLocaleDateString())}</p>
          ${delivery.receivedAt ? `<p>Received ${escapeHTML(new Date(delivery.receivedAt).toLocaleString())}</p>` : ''}
        </div>
        <span class="history-status">${escapeHTML(delivery.status)}</span>
        ${delivery.status === 'Expected'
          ? `<button class="secondary-btn" type="button" data-receive-stock="${delivery.id}">Mark received</button>`
          : '<span></span>'}
      </div>
    `).join('') : '<p class="muted-copy">No incoming deliveries recorded yet.</p>';
  } catch (error) {
    console.error('Incoming stock list failed:', error);
    list.innerHTML = `<p>${escapeHTML(error.message || 'Incoming goods could not be loaded.')}</p>`;
  }
}

async function loadCustomerSupportTickets() {
  const list = document.getElementById('customer-support-list');
  if (state.user?.role !== 'user') {
    list.innerHTML = '';
    return;
  }
  try {
    const response = await apiFetch('/api/support/tickets');
    const tickets = await response.json();
    if (!response.ok) throw new Error(tickets.message || 'Your support requests could not be loaded.');
    list.innerHTML = tickets.length ? tickets.map((ticket) => `
      <div class="management-row support-ticket-row customer-ticket-row">
        <div>
          <strong>#${ticket.id} · ${escapeHTML(ticket.subject)}</strong>
          <p class="support-ticket-details">${escapeHTML(ticket.description)}</p>
          ${ticket.reply ? `<p><strong>Helpline reply:</strong> ${escapeHTML(ticket.reply)}</p>` : ''}
          <p>Updated ${escapeHTML(new Date(ticket.updatedAt).toLocaleString())}</p>
        </div>
        <span class="history-status">${escapeHTML(ticket.status)}</span>
      </div>
    `).join('') : '<p class="muted-copy">No support requests yet. Submit an issue above and track its progress here.</p>';
  } catch (error) {
    console.error('Customer support requests failed to load:', error);
    list.innerHTML = `<p>${escapeHTML(error.message || 'Your support requests could not be loaded.')}</p>`;
  }
}

async function loadExpiryAlerts() {
  if (state.user?.role !== 'user') return;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const storageKey = `smartbasket-expiry-alert-${state.user.id}-${today}`;

  try {
    let alreadyShown = state.lastExpiryAlertKey === storageKey;
    try {
      alreadyShown = alreadyShown || Boolean(localStorage.getItem(storageKey));
    } catch (storageError) {
      console.warn('Expiry alert frequency could not be read from browser storage:', storageError);
    }
    const response = await fetch('/api/expiry-alerts', { cache: 'no-store' });
    const alerts = await response.json();
    if (!response.ok) throw new Error(alerts.message || 'Expiry alerts could not be loaded.');
    if (!Array.isArray(alerts)) throw new Error('Expiry alert data was invalid.');

    state.expiryAlerts = alerts;
    applyFilters();
    if (!alerts.length || alreadyShown) return;

    document.getElementById('expiry-alert-list').innerHTML = alerts.map((product) => `
      <article class="expiry-alert-item">
        <img src="${escapeHTML(getRealProductImage(product))}" alt="" />
        <div class="expiry-alert-copy">
          <strong>${escapeHTML(product.name)}</strong>
          <span>${escapeHTML(product.category || 'Grocery')} · ${escapeHTML(product.unit || 'per item')}</span>
          <span class="expiry-badge">${expiryLabel(Number(product.daysToExpiry))}</span>
          <span>Best before ${escapeHTML(new Date(`${product.expiry_date}T00:00:00`).toLocaleDateString())}</span>
        </div>
        <button class="secondary-btn" type="button" data-expiry-product="${product.id}">View item</button>
      </article>
    `).join('');
    openModal('expiry-alert-modal');
    state.lastExpiryAlertKey = storageKey;
    try {
      localStorage.setItem(storageKey, 'shown');
    } catch (storageError) {
      console.warn('Expiry alert frequency could not be saved in browser storage:', storageError);
    }
  } catch (error) {
    console.error('Customer expiry alerts failed to load:', error);
    showToast(error.message || 'Expiry alerts could not be loaded.');
  }
}

async function submitSupportTicket(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const response = await apiFetch('/api/support/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subject: document.getElementById('support-subject').value,
        description: document.getElementById('support-description').value
      })
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'Your issue could not be sent.');
    form.reset();
    showToast(`Issue #${result.ticketId} sent to the helpline.`);
    await loadCustomerSupportTickets();
  } catch (error) {
    console.error('Support ticket submission failed:', error);
    showToast(error.message || 'Your issue could not be sent.');
  } finally {
    button.disabled = false;
  }
}

function formatFeedbackRating(rating) {
  const score = Number(rating);
  return `${'★'.repeat(score)}${'☆'.repeat(5 - score)}`;
}

function renderFeedbackEntries(feedback, { admin = false } = {}) {
  return feedback.map((entry) => `
    <article class="feedback-entry ${admin ? 'admin-feedback-entry' : ''}">
      <div class="feedback-entry-head">
        <strong>${escapeHTML(admin
          ? entry.feedbackType === 'dish' ? entry.itemName : entry.topic
          : entry.itemName || entry.topic || 'Customer suggestion')}</strong>
        <span class="feedback-rating" aria-label="${entry.rating} out of 5 stars">${formatFeedbackRating(entry.rating)}</span>
      </div>
      ${admin ? `<small>${escapeHTML(entry.customerName)} · ${escapeHTML(entry.customerEmail)}</small>` : ''}
      <p>${escapeHTML(entry.message)}</p>
      <small>${escapeHTML(new Date(entry.createdAt).toLocaleString())}</small>
    </article>
  `).join('');
}

async function loadCustomerFeedback() {
  const list = document.getElementById('my-customer-feedback');
  if (!list) return;
  if (state.user?.role !== 'user') {
    list.innerHTML = '<p class="feedback-empty">Log in as a customer to send feedback and review suggestions you’ve shared.</p>';
    return;
  }
  try {
    const response = await apiFetch('/api/feedback?type=customer');
    const feedback = await response.json();
    if (!response.ok || !Array.isArray(feedback)) {
      throw new Error(feedback.message || 'Your feedback could not be loaded.');
    }
    list.innerHTML = feedback.length
      ? renderFeedbackEntries(feedback)
      : '<p class="feedback-empty">Your suggestions will appear here after you send them.</p>';
  } catch (error) {
    console.error('Customer feedback history could not be loaded:', error);
    list.innerHTML = '<p class="feedback-empty">Your feedback history is temporarily unavailable. Please try again later.</p>';
  }
}

async function submitCustomerFeedback(event) {
  event.preventDefault();
  if (!state.user || state.user.role !== 'user') {
    promptCustomerFeedbackLogin();
    return;
  }

  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const response = await apiFetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        feedbackType: 'customer',
        topic: form.elements.topic.value,
        rating: form.elements.rating.value,
        message: form.elements.message.value
      })
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'Your feedback could not be sent.');
    form.reset();
    showToast('Thank you. Your feedback was sent to the SmartBasket team.');
    await loadCustomerFeedback();
  } catch (error) {
    console.error('Customer feedback submission failed:', error);
    showToast('Your feedback could not be sent. Please try again later.');
  } finally {
    button.disabled = false;
  }
}

async function loadAdminSupportTickets() {
  const list = document.getElementById('admin-support-list');
  try {
    const response = await apiFetch('/api/admin/support/tickets');
    const tickets = await response.json();
    if (!response.ok) throw new Error(tickets.message || 'Customer issues could not be loaded.');
    list.innerHTML = tickets.length ? tickets.map((ticket) => `
      <div class="management-row support-ticket-row admin-ticket-row">
        <div>
          <strong>#${ticket.id} · ${escapeHTML(ticket.subject)}</strong>
          <p>${escapeHTML(ticket.customerName)} · ${escapeHTML(ticket.customerEmail)} · ${escapeHTML(new Date(ticket.createdAt).toLocaleString())}</p>
          <p class="support-ticket-details">${escapeHTML(ticket.description)}</p>
          ${ticket.reply ? `<p><strong>Previous reply:</strong> ${escapeHTML(ticket.reply)}</p>` : ''}
        </div>
        <div class="support-ticket-controls">
          <label>Status
            <select data-ticket-status="${ticket.id}">
              ${['Open', 'In progress', 'Resolved'].map((status) => `<option value="${status}" ${ticket.status === status ? 'selected' : ''}>${status}</option>`).join('')}
            </select>
          </label>
          <label>Reply / resolution
            <textarea rows="2" maxlength="2000" data-ticket-reply="${ticket.id}" placeholder="Reply to the customer">${escapeHTML(ticket.reply || '')}</textarea>
          </label>
          <button class="secondary-btn" type="button" data-save-ticket="${ticket.id}">Save update</button>
        </div>
      </div>
    `).join('') : '<p class="muted-copy">No customer issues have been reported.</p>';
  } catch (error) {
    console.error('Admin support requests failed to load:', error);
    list.innerHTML = `<p>${escapeHTML(error.message || 'Customer issues could not be loaded.')}</p>`;
  }
}

async function loadAdminFeedback() {
  const list = document.getElementById('admin-feedback-list');
  try {
    const response = await apiFetch('/api/admin/feedback');
    const feedback = await response.json();
    if (!response.ok || !Array.isArray(feedback)) {
      throw new Error(feedback.message || 'Customer feedback could not be loaded.');
    }
    list.innerHTML = feedback.length
      ? renderFeedbackEntries(feedback, { admin: true })
      : '<p class="feedback-empty">No customer feedback has been submitted yet.</p>';
  } catch (error) {
    console.error('Admin feedback could not be loaded:', error);
    list.innerHTML = '<p class="feedback-empty">Customer feedback is temporarily unavailable. Please try again later.</p>';
  }
}

async function updateSupportTicket(ticketId, button) {
  const status = document.querySelector(`[data-ticket-status="${CSS.escape(String(ticketId))}"]`)?.value;
  const reply = document.querySelector(`[data-ticket-reply="${CSS.escape(String(ticketId))}"]`)?.value || '';
  if (!status) return;
  button.disabled = true;
  try {
    const response = await apiFetch(`/api/admin/support/tickets/${encodeURIComponent(ticketId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, reply })
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'The issue could not be updated.');
    showToast(`Issue #${ticketId} updated.`);
    await loadAdminSupportTickets();
  } catch (error) {
    console.error('Support ticket update request failed:', error);
    showToast(error.message || 'The issue could not be updated.');
  } finally {
    button.disabled = false;
  }
}

async function recordIncomingStock(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const response = await apiFetch('/api/vendor/incoming-stock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: Number(document.getElementById('incoming-product').value),
        quantity: Number(document.getElementById('incoming-quantity').value),
        expectedDate: document.getElementById('incoming-date').value
      })
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'Incoming goods could not be recorded.');
    form.reset();
    showToast('Incoming goods recorded.');
    await loadIncomingStock();
  } catch (error) {
    console.error('Incoming goods record request failed:', error);
    showToast(error.message || 'Incoming goods could not be recorded.');
  } finally {
    button.disabled = false;
  }
}

async function receiveIncomingStock(deliveryId, button) {
  button.disabled = true;
  try {
    const response = await apiFetch(`/api/vendor/incoming-stock/${encodeURIComponent(deliveryId)}/receive`, { method: 'PATCH' });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'Goods could not be marked as received.');
    showToast('Goods received and stock updated.');
    await fetchProducts();
    await loadManagementProducts();
  } catch (error) {
    console.error('Incoming goods receipt request failed:', error);
    showToast(error.message || 'Goods could not be marked as received.');
    button.disabled = false;
  }
}

function updatePriceEstimate() {
  const cost = Number(document.getElementById('estimate-cost').value);
  const margin = Number(document.getElementById('estimate-margin').value);
  const result = document.getElementById('price-estimate-result');
  const applyButton = document.getElementById('apply-estimated-price');
  if (!Number.isFinite(cost) || cost <= 0 || !Number.isFinite(margin) || margin < 0 || margin > 1000) {
    result.textContent = 'Enter a valid unit cost and margin to calculate a suggested price.';
    applyButton.disabled = true;
    return;
  }
  const estimate = cost * (1 + margin / 100);
  if (!Number.isFinite(estimate) || estimate > 1000000) {
    result.textContent = 'The estimated price is above the allowed limit.';
    applyButton.disabled = true;
    return;
  }
  result.textContent = `Suggested selling price: ${money(estimate)}`;
  applyButton.disabled = false;
}

async function loadPendingUpiPayments() {
  const list = document.getElementById('upi-review-list');
  try {
    const response = await apiFetch('/api/admin/upi-payments');
    const payments = await response.json();
    if (!response.ok) throw new Error(payments.message || 'Pending UPI payments could not be loaded.');
    list.innerHTML = payments.length ? payments.map((payment) => `
      <div class="management-row upi-review-row">
        <div>
          <strong>Order #${escapeHTML(payment.orderId)} · ${money(payment.total)}</strong>
          <p>${escapeHTML(payment.customerName)} (${escapeHTML(payment.customerEmail)})</p>
          <p>Order payment reference: ${escapeHTML(payment.reference)}</p>
          <p>${escapeHTML(payment.address)}</p>
        </div>
        <button class="primary-btn" type="button" data-verify-upi-order="${escapeHTML(payment.orderId)}">Verify received & confirm</button>
      </div>
    `).join('') : '<p class="muted-copy">No UPI payments are awaiting verification.</p>';
  } catch (error) {
    console.error('Pending UPI payments failed to load:', error);
    list.innerHTML = `<p>${escapeHTML(error.message)}</p>`;
  }
}

async function loadAdminOrders({ quiet = false } = {}) {
  const list = document.getElementById('admin-order-list');
  try {
    const response = await apiFetch('/api/admin/orders');
    const orders = await response.json();
    if (!response.ok || !Array.isArray(orders)) {
      throw new Error(orders.message || 'Orders could not be loaded.');
    }
    const statuses = ['Confirmed', 'Packed', 'Out for delivery', 'Delivered'];
    list.innerHTML = orders.length ? orders.map((order) => {
      const normalizedStatus = order.status === 'In Transit' ? 'Out for delivery' : order.status;
      const currentIndex = statuses.indexOf(normalizedStatus);
      const nextStatus = currentIndex >= 0 ? statuses[currentIndex + 1] : null;
      return `
        <div class="management-row order-status-row">
          <div>
            <strong>Order #${escapeHTML(order.id)} · ${money(order.total)}</strong>
            <p>${escapeHTML(order.customerName)} · ${escapeHTML(order.tracking)} · ${escapeHTML(new Date(order.createdAt).toLocaleString())}</p>
            <p>${escapeHTML(order.address)}</p>
          </div>
          <span class="history-status">${escapeHTML(normalizedStatus)}</span>
          <div class="order-status-controls">
            <select aria-label="Next delivery status for order ${escapeHTML(order.id)}" data-order-next-status="${escapeHTML(order.id)}" ${nextStatus ? '' : 'disabled'}>
              ${nextStatus
                ? `<option value="${escapeHTML(nextStatus)}">${escapeHTML(nextStatus)}</option>`
                : '<option value="">No further status</option>'}
            </select>
            <button class="secondary-btn" type="button" data-save-order-status="${escapeHTML(order.id)}" ${nextStatus ? '' : 'disabled'}>Update status</button>
          </div>
        </div>
      `;
    }).join('') : '<p class="muted-copy">No orders have been placed.</p>';
  } catch (error) {
    console.error('Admin order list failed to load:', error);
    list.innerHTML = `<p>${escapeHTML(error.message || 'Orders could not be loaded.')}</p>`;
    if (!quiet) showToast(error.message || 'Orders could not be loaded.');
  }
}

async function updateAdminOrderStatus(orderId, button) {
  const select = document.querySelector(`[data-order-next-status="${CSS.escape(String(orderId))}"]`);
  if (!select?.value) return;
  button.disabled = true;
  try {
    const response = await apiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: select.value })
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'Order status could not be updated.');
    showToast(`Order #${orderId} is now ${result.status}.`);
    await loadAdminOrders();
  } catch (error) {
    console.error('Order status update failed:', error);
    showToast(error.message || 'Order status could not be updated.');
    await loadAdminOrders({ quiet: true });
  } finally {
    button.disabled = false;
  }
}

async function verifyUpiOrder(orderId, button) {
  button.disabled = true;
  try {
    const response = await apiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/verify-upi`, { method: 'PATCH' });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'UPI payment could not be verified.');
    showToast(`Payment for order #${orderId} verified and order confirmed.`);
    await Promise.all([loadPendingUpiPayments(), loadAdminOrders()]);
  } catch (error) {
    console.error('UPI payment verification request failed:', error);
    showToast(error.message || 'UPI payment could not be verified.');
  } finally {
    button.disabled = false;
  }
}

function showRoleWorkspace(user) {
  const managementPanel = document.getElementById('management-panel');
  const privileged = user && ['admin', 'vendor'].includes(user.role);
  document.querySelectorAll('.customer-view').forEach((section) => {
    section.classList.toggle('hidden', Boolean(privileged));
  });
  managementPanel.classList.toggle('hidden', !privileged);
  if (privileged) {
    const admin = user.role === 'admin';
    document.getElementById('management-search-wrap').classList.toggle('hidden', !admin);
    document.getElementById('management-role-label').textContent = admin ? 'Admin tools' : 'Vendor tools';
    document.getElementById('management-title').textContent = admin ? 'Store operations and helpline' : 'Incoming goods and pricing';
    document.getElementById('management-description').textContent = admin
      ? 'Update stock quantities and selling prices, assign product barcodes, review customer issues, and manage payment verification.'
      : 'Track deliveries and update product prices whenever needed.';
    document.getElementById('stats-grid').classList.toggle('hidden', !admin);
    document.getElementById('order-fulfillment-panel').classList.toggle('hidden', !admin);
    document.getElementById('upi-review-panel').classList.toggle('hidden', !admin);
    document.getElementById('admin-support-panel').classList.toggle('hidden', !admin);
    document.getElementById('admin-feedback-panel').classList.toggle('hidden', !admin);
    document.getElementById('vendor-tools-panel').classList.toggle('hidden', admin);
  }
}

function updateAuthRoleHint() {
  const privileged = state.selectedRole === 'admin' || state.selectedRole === 'vendor';
  document.getElementById('login-email-label').textContent = privileged ? 'User ID / Email' : 'Email';
  const loginIdInput = document.getElementById('login-email');
  loginIdInput.setAttribute('type', privileged ? 'text' : 'email');
  loginIdInput.autocomplete = privileged ? 'username' : 'email';
  loginIdInput.placeholder = privileged ? 'Enter your user ID' : 'name@example.com';
  document.getElementById('auth-mode-toggle').classList.toggle('hidden', privileged && authMode === 'login');
  document.getElementById('forgot-password-btn').classList.toggle('hidden', authMode !== 'login');
  document.getElementById('auth-feedback').classList.add('hidden');
}

async function loadSuggestions({ quiet = false } = {}) {
  const query = document.getElementById('smart-query').value || 'breakfast';
  const budget = document.getElementById('smart-budget').value || 1000;

  try {
    const res = await fetch(`/api/ai/suggestions?query=${encodeURIComponent(query)}&budget=${budget}`, { cache: 'no-store' });
    const data = await res.json();
    if (!res.ok || !Array.isArray(data.suggestions)) {
      throw new Error(data.message || 'Suggestions could not be loaded.');
    }

    els.suggestionList.innerHTML = data.suggestions.length ? data.suggestions.map((item) => `
      <div class="suggestion-item">
        <div>
          <strong>${item.name}</strong>
          <p>${item.category} · saved catalogue price</p>
        </div>
        <div>
          <strong>${money(item.price)}</strong>
          <button class="secondary-btn" data-view-product="${item.id}" style="margin-top:8px;">View details</button>
        </div>
      </div>
    `).join('') : '<p class="muted-copy">No saved-price suggestions match this search and budget.</p>';
  } catch (error) {
    console.error('Suggestion refresh failed:', error);
    if (!quiet) showToast(error.message || 'Suggestion engine unavailable');
  }
}

async function handleLogin(event) {
  event.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value.trim();
  const name = document.getElementById('register-name').value.trim();
  const confirmation = document.getElementById('register-confirm-password').value;
  const registering = authMode === 'register';

  if (registering) {
    if (!name) {
      showToast('Enter your name to create an account');
      return;
    }
    if (password.length < 6) {
      showToast('Password must be at least 6 characters');
      return;
    }
    if (password !== confirmation) {
      showToast('Passwords do not match');
      return;
    }
  }

  try {
    const endpoint = registering ? '/api/auth/register' : '/api/auth/login';
    const payload = registering
      ? { name, email, password }
      : { email, password, role: state.selectedRole };
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const result = await res.json();
    if (!res.ok || !result.success) {
      const feedback = document.getElementById('auth-feedback');
      feedback.textContent = result.message || 'Login failed.';
      feedback.classList.remove('hidden');
      showToast(result.message || 'Login failed');
      return;
    }

    document.getElementById('auth-feedback').classList.add('hidden');
    state.user = result.user;
    state.token = result.token;
    const sessionSaved = storeSession();
    setUser(result.user);
    document.getElementById('app-shell').classList.remove('hidden');
    closeModal('login-modal');
    document.getElementById('login-form').reset();
    showToast(sessionSaved
      ? (registering ? 'Account created successfully' : `${result.user.role} login successful`)
      : 'Signed in, but this browser could not save your login for refresh.');
    await loadHistory();
    await loadAdminStats();
    await loadManagementProducts();
    await loadCustomerSupportTickets();
    await loadExpiryAlerts();
    await loadCustomerFeedback();
  } catch (error) {
    console.error('Authentication request failed:', error);
    const feedback = document.getElementById('auth-feedback');
    feedback.textContent = 'Could not reach the server. Please try again.';
    feedback.classList.remove('hidden');
    showToast('Could not reach the server. Please try again.');
  }
}

function showPasswordReset() {
  document.getElementById('login-form').classList.add('hidden');
  document.getElementById('password-reset-panel').classList.remove('hidden');
  document.getElementById('reset-email').value = document.getElementById('login-email').value.trim();
  document.getElementById('reset-feedback').classList.add('hidden');
  document.getElementById('reset-password').focus();
}

function hidePasswordReset() {
  document.getElementById('password-reset-panel').classList.add('hidden');
  document.getElementById('login-form').classList.remove('hidden');
}

async function handlePasswordReset(event) {
  event.preventDefault();
  const email = document.getElementById('reset-email').value.trim();
  const password = document.getElementById('reset-password').value;
  const confirmation = document.getElementById('reset-confirm-password').value;
  const feedback = document.getElementById('reset-feedback');

  if (password.length < 6) {
    feedback.textContent = 'Password must be at least 6 characters.';
    feedback.classList.remove('hidden');
    return;
  }
  if (password !== confirmation) {
    feedback.textContent = 'New password and confirmation do not match.';
    feedback.classList.remove('hidden');
    return;
  }

  try {
    const response = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, role: state.selectedRole, password, confirmation })
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'Password could not be updated.');
    hidePasswordReset();
    document.getElementById('login-email').value = email;
    document.getElementById('login-password').value = '';
    showToast('Password updated. Log in with your new password.');
  } catch (error) {
    feedback.textContent = error.message || 'Password could not be updated.';
    feedback.classList.remove('hidden');
  }
}

async function handleCheckout(event) {
  event.preventDefault();
  if (!state.cart.length) {
    showToast('Cart is empty');
    return;
  }

  const address = document.getElementById('checkout-address').value.trim();
  const paymentMethod = document.getElementById('payment-method').value;
  if (paymentMethod !== 'Cash on Delivery' && state.upiConfigured !== true) {
    updatePaymentForm();
    showToast(state.upiConfigurationError
      ? 'UPI configuration could not be checked. Refresh the page or use Cash on Delivery.'
      : 'UPI is not configured yet. Use Cash on Delivery or ask the shop to add its UPI ID.');
    return;
  }
  const submitButton = document.getElementById('place-order-btn');
  submitButton.disabled = true;

  try {
    const isCash = paymentMethod === 'Cash on Delivery';
    const endpoint = isCash ? '/api/orders' : '/api/payments/upi/qr';
    const res = await apiFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cart: state.cart,
        paymentMethod,
        address
      })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      showToast(data.message || 'Checkout failed');
      return;
    }

    if (isCash) {
      await completeOrder(data);
      return;
    }

    document.getElementById('upi-qr-amount').textContent = money(data.amount);
    document.getElementById('upi-qr-reference').textContent = data.reference;
    document.getElementById('checkout-form').classList.add('hidden');
    document.getElementById('upi-qr-panel').classList.remove('hidden');
  } catch (error) {
    console.error('Checkout request failed:', error);
    showToast(error.message || 'Could not reach the payment service. Please try again.');
  } finally {
    submitButton.disabled = false;
  }
}

async function submitManualUpiPayment() {
  const button = document.getElementById('upi-payment-sent-btn');
  button.disabled = true;
  try {
    const reference = document.getElementById('upi-qr-reference').textContent;
    const response = await apiFetch('/api/payments/upi/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference })
    });
    const order = await response.json();
    if (!response.ok || !order.success) {
      showToast(order.message || 'UPI order could not be submitted.');
      return;
    }
    await completeOrder(order);
  } catch (error) {
    console.error('UPI order submission failed:', error);
    showToast('Could not submit the UPI order. Please try again.');
  } finally {
    button.disabled = false;
  }
}

async function completeOrder(order) {
  state.lastOrderId = order.orderId;
  if (state.cart.length) {
    state.lastOrderItems = state.cart.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      unit: item.variantLabel || item.unit || 'item',
      price: item.price
    }));
  }
  closeModal('checkout-modal');
  document.getElementById('checkout-form').classList.remove('hidden');
  document.getElementById('upi-qr-panel').classList.add('hidden');
  state.cart = [];
  renderCart();
  const paymentPending = order.paymentVerificationPending === true;
  const paymentPaid = order.paymentStatus === 'Paid';
  document.querySelector('#order-complete-modal .success-mark').textContent = paymentPending ? '…' : '✓';
  document.getElementById('order-complete-title').textContent = paymentPending
    ? 'Payment awaiting verification'
    : paymentPaid ? 'Payment complete' : 'Order placed';
  document.getElementById('order-complete-message').textContent = paymentPending
    ? `Order #${order.orderId} was submitted for ${money(order.total)}. The store must verify your UPI transfer before preparation begins. We will update this page when it is confirmed.`
    : paymentPaid
      ? `Payment for order #${order.orderId} is confirmed.`
      : `Order #${order.orderId} is confirmed for ${money(order.total)}. Pay in cash when it is delivered.`;
  document.getElementById('view-picking-btn').classList.toggle('hidden', paymentPending);
  document.getElementById('check-payment-status-btn').classList.toggle('hidden', !paymentPending);
  document.getElementById('continue-shopping-btn').classList.toggle('hidden', !paymentPending);
  openModal('order-complete-modal');
  if (paymentPending) {
    startPaymentStatusChecks();
  } else {
    stopPaymentStatusChecks();
  }
  const orders = await loadHistory();
  const placedOrder = orders.find((entry) => Number(entry.id) === Number(order.orderId));
  if (placedOrder) {
    state.lastOrderItems = placedOrder.items.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      unit: item.variant || 'item',
      price: item.price
    }));
  }
  await loadAdminStats();
}

function stopPaymentStatusChecks() {
  if (state.paymentCheckTimer) {
    clearInterval(state.paymentCheckTimer);
    state.paymentCheckTimer = null;
  }
}

function startPaymentStatusChecks() {
  stopPaymentStatusChecks();
  state.paymentCheckTimer = setInterval(() => checkOrderPaymentStatus(), 5000);
}

async function checkOrderPaymentStatus({ quiet = true } = {}) {
  if (!state.lastOrderId) return;
  try {
    const response = await apiFetch(`/api/orders/${encodeURIComponent(state.lastOrderId)}/tracking`);
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Payment status could not be checked.');
    }
    if (result.order.paymentStatus !== 'Paid') {
      if (!quiet) showToast('The store has not confirmed the UPI transfer yet.');
      return;
    }

    stopPaymentStatusChecks();
    await completeOrder({
      orderId: result.order.id,
      total: result.order.total,
      tracking: result.order.tracking,
      paymentStatus: result.order.paymentStatus
    });
  } catch (error) {
    console.error('Payment status check failed:', error);
    if (!quiet) showToast(error.message || 'Payment status could not be checked.');
  }
}

function showItemsToBePicked() {
  if (!state.lastOrderId || !state.lastOrderItems.length) {
    showToast('Order items could not be loaded. Check your order history.');
    return;
  }
  document.getElementById('items-picking-order-id').textContent = state.lastOrderId;
  document.getElementById('items-picking-list').innerHTML = state.lastOrderItems.map((item) => `
    <li class="items-picking-item">
      <span><strong>${escapeHTML(item.name)}</strong><small>${escapeHTML(item.unit)}</small></span>
      <span>${Number(item.quantity)} × ${money(item.price)}</span>
    </li>
  `).join('');
  closeModal('order-complete-modal');
  openModal('items-picking-modal');
}

async function showOrderTracking(orderId, { quiet = false } = {}) {
  try {
    const response = await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/tracking`);
    const result = await response.json();
    if (!response.ok || !result.success) {
      if (!quiet) showToast(result.message || 'Could not load order tracking.');
      return;
    }

    const order = result.order;
    state.trackingOrderId = order.id;
    const awaitingPayment = order.status === 'Awaiting payment verification';
    const stages = [
      { status: 'Confirmed', label: 'Order confirmed', icon: '✓' },
      { status: 'Packed', label: 'Packed with care', icon: '📦' },
      { status: 'Out for delivery', label: 'Rider on the way', icon: '🚴' },
      { status: 'Delivered', label: 'Delivered to you', icon: '🏠' }
    ];
    const normalizedStatus = order.status === 'In Transit' ? 'Out for delivery' : order.status;
    const currentIndex = stages.findIndex((stage) => stage.status.toLowerCase() === normalizedStatus.toLowerCase());
    const activeIndex = currentIndex < 0 ? 0 : currentIndex;
    const routeProgress = activeIndex >= 3 ? 88 : activeIndex === 2 ? 52 : 8;
    document.getElementById('tracking-content').innerHTML = `
      <div class="tracking-summary">
        <strong>Order #${order.id} · ${escapeHTML(order.tracking)}</strong>
        <span>${escapeHTML(normalizedStatus)} · ${money(order.total)}</span>
        <span>${escapeHTML(order.delivery_address)}</span>
        <span>${escapeHTML(order.paymentNote)}</span>
      </div>
      ${awaitingPayment
        ? '<p class="tracking-note">Delivery preparation will begin after payment verification.</p>'
        : `<div class="delivery-route ${activeIndex === 2 ? 'rider-moving' : ''} ${activeIndex >= 3 ? 'delivery-finished' : ''}" style="--route-progress: ${routeProgress}%" role="img" aria-label="${activeIndex === 2 ? 'Delivery rider is on the way' : activeIndex >= 3 ? 'Order delivered' : 'Order progress'}">
            <div class="delivery-road"><span class="delivery-bike">${activeIndex >= 3 ? '✓' : '🚴'}</span></div>
            <div class="delivery-route-labels"><span>Store</span><span>${activeIndex >= 3 ? 'You' : 'Your address'}</span></div>
          </div>
          <ol class="tracking-timeline">
          ${stages.map((stage, index) => `
            <li class="tracking-step ${index <= activeIndex ? 'complete' : ''}">
              <span class="tracking-step-icon" aria-hidden="true">${stage.icon}</span>
              <span><strong>${stage.label}</strong>${index === activeIndex ? ' · Current status' : ''}</span>
            </li>
          `).join('')}
        </ol>`}
      <p class="face-help tracking-note">${activeIndex === 2 ? 'Your delivery rider is on the way. The bike animation shows the delivery stage, not live GPS location.' : escapeHTML(order.trackingNote)}</p>
      <p class="tracking-live-note">Admin-approved order updates refresh automatically while this panel is open.</p>
    `;
    if (document.getElementById('tracking-modal').classList.contains('hidden')) {
      openModal('tracking-modal');
    }
  } catch (error) {
    console.error('Order tracking request failed:', error);
    if (!quiet) showToast('Could not reach order tracking. Please try again.');
  }
}

async function setupFaceAuth() {
  const loginModal = document.getElementById('login-modal');
  const video = document.getElementById('face-video');
  const canvas = document.getElementById('face-canvas');
  const captureButton = document.getElementById('capture-face-btn');
  const startButton = document.getElementById('start-face-auth');
  const status = document.getElementById('face-status');

  if (!window.isSecureContext) {
    status.textContent = 'Camera access requires HTTPS. Open SmartBasket using its secure HTTPS address.';
    showToast(status.textContent);
    return;
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    status.textContent = 'Camera access is unavailable. Check browser support and camera permissions.';
    showToast(status.textContent);
    return;
  }

  if (!window.FaceDetection) {
    status.textContent = 'Face detector script is missing. Refresh the page; if it persists, restart the SmartBasket server.';
    showToast(status.textContent);
    return;
  }

  if (faceStream) {
    status.textContent = 'Camera is ready. Center your face and press Capture.';
    return;
  }

  if (faceAuthStarting) return;
  faceAuthStarting = true;
  startButton.disabled = true;
  captureButton.disabled = true;
  document.getElementById('verify-face-btn').disabled = true;

  try {
    if (!faceDetectorReady) {
      faceDetector = new window.FaceDetection({
        locateFile: (file) => `/vendor/mediapipe/${file}`
      });
      faceDetector.setOptions({ model: 'short', minDetectionConfidence: 0.5, selfieMode: true });
      faceDetector.onResults((result) => {
        faceDetectionResult = result.detections || [];
      });
      faceDetectorReady = faceDetector.initialize().catch((error) => {
        console.error('Local face detector could not be initialized:', error);
        faceDetector = null;
        faceDetectorReady = null;
        throw error;
      });
    }

    status.textContent = 'Loading face detector…';
    await faceDetectorReady;
    if (loginModal.classList.contains('hidden')) return;
    status.textContent = 'Requesting camera access…';
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'user' } },
      audio: false
    });
    if (loginModal.classList.contains('hidden')) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    faceStream = stream;
    video.srcObject = stream;
    video.style.display = 'block';
    canvas.style.display = 'none';
    faceCaptured = false;
    await video.play();
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Camera preview did not start.')), 10000);
        video.addEventListener('loadeddata', () => {
          clearTimeout(timeout);
          resolve();
        }, { once: true });
      });
    }
    captureButton.disabled = false;
    status.textContent = 'Camera is ready. Center your face and press Capture.';
    showToast('Camera ready. Center your face, then capture.');
  } catch (error) {
    console.error('Face authentication setup failed:', error);
    if (faceStream) faceStream.getTracks().forEach((track) => track.stop());
    faceStream = null;
    video.srcObject = null;
    video.style.display = 'none';
    captureButton.disabled = true;
    document.getElementById('verify-face-btn').disabled = true;
    status.textContent = error.name === 'Error' && error.message === 'Camera preview did not start.'
      ? 'Camera opened but no preview arrived. Close other camera apps and try again.'
      : getCameraAccessErrorMessage(error);
    showToast(status.textContent);
  } finally {
    faceAuthStarting = false;
    startButton.disabled = false;
    captureButton.disabled = !faceStream || loginModal.classList.contains('hidden');
  }
}

function getCameraAccessErrorMessage(error) {
  switch (error.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera permission is blocked. Allow camera access for SmartBasket in Android site settings, then retry.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No camera was found on this device.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'The camera is busy or unavailable. Close other apps using it and retry.';
    default:
      return `Camera could not start (${error.name || 'unknown error'}). Check permissions and retry.`;
  }
}

async function detectVisibleFace(video) {
  if (!faceDetector || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
      !video.videoWidth || !video.videoHeight) {
    return false;
  }

  faceDetectionResult = [];
  await faceDetector.send({ image: video });
  return faceDetectionResult.length > 0;
}

async function captureFace() {
  const video = document.getElementById('face-video');
  const canvas = document.getElementById('face-canvas');
  const captureButton = document.getElementById('capture-face-btn');
  const status = document.getElementById('face-status');
  const verifyButton = document.getElementById('verify-face-btn');

  if (!faceStream || !video.videoWidth || !faceDetector) {
    status.textContent = 'Start the camera and wait for the preview before capturing.';
    showToast(status.textContent);
    return;
  }

  faceCaptured = false;
  canvas.style.display = 'none';
  captureButton.disabled = true;
  verifyButton.disabled = true;
  try {
    if (!await detectVisibleFace(video)) {
      status.textContent = 'No face detected. Center your face in the camera and try again.';
      showToast(status.textContent);
      return;
    }

    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    faceCaptured = true;
    canvas.style.display = 'block';
    verifyButton.disabled = false;
    verifyButton.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    status.textContent = 'Face detected and captured. Press Verify to continue.';
    showToast('Face captured. Press Verify.');
  } catch (error) {
    console.error('Face detection failed during capture:', error);
    status.textContent = 'Face detection failed. Check the camera and try again.';
    showToast(status.textContent);
  } finally {
    captureButton.disabled = false;
  }
}

async function verifyFace() {
  const video = document.getElementById('face-video');
  const status = document.getElementById('face-status');
  const verifyButton = document.getElementById('verify-face-btn');
  if (!faceCaptured || !faceStream || !faceDetector || !video.videoWidth) {
    faceCaptured = false;
    verifyButton.disabled = true;
    status.textContent = 'Capture a visible face before verifying.';
    showToast(status.textContent);
    return;
  }

  verifyButton.disabled = true;
  try {
    if (!await detectVisibleFace(video)) {
      faceCaptured = false;
      status.textContent = 'No face is visible now. Center your face and capture again.';
      showToast(status.textContent);
      return;
    }
    status.textContent = 'Face detected. This confirms presence only, not identity; enter your password to sign in.';
    showToast('Face detected. Continue with your password.');
  } catch (error) {
    console.error('Face detection failed during verification:', error);
    faceCaptured = false;
    verifyButton.disabled = true;
    status.textContent = 'Face detection failed. Try capturing again.';
    showToast(status.textContent);
  } finally {
    verifyButton.disabled = !faceCaptured;
  }
}

function openViewer(productId) {
  const product = state.products.find((item) => Number(item.id) === Number(productId));
  if (!product) return;

  const expiryStatus = getExpiryStatus(product.expiryDate);
  const selectedOption = getCurrentProductOption(product);
  const priceIsAvailable = hasSavedPrice(product);
  state.rotation = 0;
  els.viewerImage.style.setProperty('--rotation', '0deg');
  const productPhotoKey = getProductPhotoSearch(product).toLowerCase();
  const savedProductPhoto = productPhotoCache.get(productPhotoKey);
  els.viewerImage.src = savedProductPhoto?.url || product.image;
  els.viewerImage.dataset.fallbackImage = getProductImageFallback(product);
  els.viewerImage.dataset.photoSearch = savedProductPhoto ? '' : getProductPhotoSearch(product);
  els.viewerImage.alt = product.name;
  document.getElementById('viewer-title').textContent = product.name;
  document.getElementById('product-specs').innerHTML = `
    <h4>Product specifications</h4>
    <p>${escapeHTML(product.description || 'Fresh grocery item selected for everyday shopping.')}</p>
    <div class="spec-row"><span>Category</span><strong>${escapeHTML(product.categoryLabel)}</strong></div>
    <div class="spec-row"><span>Selected size</span><strong>${escapeHTML(selectedOption.label)}</strong></div>
    <div class="spec-row"><span>Saved price</span><strong>${priceIsAvailable
      ? money(getVariantPrice(product, selectedOption))
      : 'Unavailable'}</strong></div>
    <div class="spec-row"><span>Rating</span><strong>★ ${Number(product.rating).toFixed(1)}</strong></div>
    <div class="spec-row"><span>Availability</span><strong>${escapeHTML(formatStock(product))} in stock</strong></div>
    <div class="expiry-detail ${expiryStatus.className}">
      <div><span>Expiry date</span><strong>${escapeHTML(formatExpiryDate(product.expiryDate))}</strong></div>
      <span class="expiry-detail-status">${escapeHTML(expiryStatus.label)}</span>
    </div>
    <div class="spec-row"><span>Nutrition</span><strong>${escapeHTML(product.nutrition || 'Not specified')}</strong></div>
    <button class="primary-btn" data-detail-add="${product.id}" data-detail-variant="${selectedOption.key}" type="button" ${priceIsAvailable ? '' : 'disabled'}>Add to cart</button>
  `;
  if (savedProductPhoto) addProductPhotoCredit(els.viewerImage, savedProductPhoto);
  else observeProductPhotos(document.getElementById('viewer-modal'));
  openModal('viewer-modal');
  showToast(`${product.name} expiry: ${formatExpiryDate(product.expiryDate)} (${expiryStatus.label.toLowerCase()}).`);
}

function rotateViewer(direction) {
  state.rotation += direction * 30;
  els.viewerImage.style.setProperty('--rotation', `${state.rotation}deg`);
}

function beginViewerRotation(event) {
  state.viewerPointerX = event.clientX;
  els.viewerImage.classList.add('dragging');
  els.viewerImage.setPointerCapture(event.pointerId);
}

function continueViewerRotation(event) {
  if (state.viewerPointerX === null) return;
  const deltaX = event.clientX - state.viewerPointerX;
  state.viewerPointerX = event.clientX;
  state.rotation += deltaX * 0.8;
  els.viewerImage.style.setProperty('--rotation', `${state.rotation}deg`);
}

function endViewerRotation() {
  state.viewerPointerX = null;
  els.viewerImage.classList.remove('dragging');
}

function updatePaymentForm() {
  const cashOnDelivery = document.getElementById('payment-method').value === 'Cash on Delivery';
  const submitButton = document.getElementById('place-order-btn');
  const configStatus = document.getElementById('upi-config-status');
  submitButton.textContent = cashOnDelivery ? 'Place cash-on-delivery order' : 'Show payment QR';
  submitButton.disabled = !cashOnDelivery && state.upiConfigured !== true;
  document.getElementById('payment-help').textContent = cashOnDelivery
    ? 'Your order will be confirmed now. Pay in cash when it is delivered.'
    : 'Scan the shop QR and enter the exact amount shown. The store manually verifies payment.';
  configStatus.classList.toggle('hidden', cashOnDelivery || state.upiConfigured === true);
  if (!cashOnDelivery) {
    configStatus.textContent = state.upiConfigurationError
      ? 'UPI configuration could not be checked. Refresh the page to retry. Cash on Delivery is still available.'
      : state.upiConfigured === false
      ? 'UPI QR checkout is unavailable. Cash on Delivery is still available.'
      : 'Checking shop UPI configuration…';
  }
}

async function loadUpiConfiguration() {
  try {
    const response = await fetch('/api/payments/upi/config', { cache: 'no-store' });
    const result = await response.json();
    if (!response.ok || typeof result.configured !== 'boolean') {
      throw new Error(result.message || 'UPI configuration status could not be checked.');
    }
    state.upiConfigured = result.configured;
    state.upiConfigurationError = null;
  } catch (error) {
    console.error('UPI configuration check failed:', error);
    state.upiConfigured = false;
    state.upiConfigurationError = error.message || 'UPI configuration status could not be checked.';
  }
  updatePaymentForm();
}

function checkoutFlow() {
  if (!state.cart.length) {
    showToast('Cart is empty');
    return;
  }
  if (!state.user) {
    showToast('Please log in before checking out.');
    openModal('login-modal');
    return;
  }
  document.getElementById('checkout-name').value = state.user.name || '';
  document.getElementById('checkout-form').classList.remove('hidden');
  document.getElementById('upi-qr-panel').classList.add('hidden');
  updatePaymentForm();
  openModal('checkout-modal');
}

function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
  if (id === 'tracking-modal') state.trackingOrderId = null;
  if (id === 'barcode-scan-modal') stopBarcodeCamera();
  if (id === 'login-modal') {
    if (faceStream) faceStream.getTracks().forEach((track) => track.stop());
    faceStream = null;
    faceCaptured = false;
    faceAuthStarting = false;
    document.getElementById('face-video').srcObject = null;
    document.getElementById('face-video').style.display = 'none';
    document.getElementById('face-canvas').style.display = 'none';
    document.getElementById('face-status').textContent = 'Camera is off.';
    document.getElementById('start-face-auth').disabled = false;
    document.getElementById('capture-face-btn').disabled = true;
    document.getElementById('verify-face-btn').disabled = true;
    authMode = 'login';
    document.getElementById('auth-title').textContent = 'Login';
    document.getElementById('auth-submit').textContent = 'Login';
    document.getElementById('auth-mode-toggle').textContent = 'Need an account? Create one';
    document.getElementById('register-name-field').hidden = true;
    document.getElementById('register-confirm-field').hidden = true;
    document.getElementById('register-name').required = false;
    document.getElementById('register-confirm-password').required = false;
    document.getElementById('login-password').autocomplete = 'current-password';
    document.getElementById('app-shell').classList.remove('hidden');
  }
}

function setUser(user) {
  state.user = user;
  showRoleWorkspace(user);
  els.userPill.textContent = user ? `${user.avatar || '👤'} ${user.name}` : 'Guest';
  document.getElementById('login-btn').textContent = user ? 'Logout' : 'Login';
}

async function logoutUser() {
  try {
    if (state.token) {
      const response = await apiFetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.message || 'Could not sign out.');
      }
    }
  } catch (error) {
    console.error('Sign out failed:', error);
    showToast(error.message || 'Could not sign out. Please try again.');
    return;
  }

  state.token = null;
  clearStoredSession();
  state.expiryAlerts = [];
  applyFilters();
  setUser(null);
  document.getElementById('app-shell').classList.add('hidden');
  authMode = 'login';
  document.getElementById('auth-title').textContent = 'Login';
  document.getElementById('auth-submit').textContent = 'Login';
  document.getElementById('auth-mode-toggle').textContent = 'Need an account? Create one';
  document.getElementById('register-name-field').hidden = true;
  document.getElementById('register-confirm-field').hidden = true;
  document.getElementById('register-name').required = false;
  document.getElementById('register-confirm-password').required = false;
  document.getElementById('role-grid').hidden = false;
  state.selectedRole = 'user';
  document.querySelectorAll('#role-grid [data-role]').forEach((button) => {
    button.classList.toggle('active', button.dataset.role === 'user');
  });
  document.getElementById('login-password').placeholder = 'Enter your password';
  document.getElementById('login-password').autocomplete = 'current-password';
  document.getElementById('login-modal').classList.remove('hidden');
}

function filterManagementProducts() {
  const search = document.getElementById('management-product-search').value.trim().toLowerCase();
  document.querySelectorAll('#management-list [data-management-search]').forEach((row) => {
    row.classList.toggle('hidden', !row.dataset.managementSearch.includes(search));
  });
}

async function updateManagedProduct(productId, action) {
  if (!state.user || !['admin', 'vendor'].includes(state.user.role)) return;
  const admin = state.user.role === 'admin';
  const endpoint = admin
    ? `/api/admin/products/${encodeURIComponent(productId)}/stock`
    : `/api/vendor/products/${encodeURIComponent(productId)}/price`;
  const input = document.querySelector(`[data-manage-value="${CSS.escape(String(productId))}"]`);
  const stockInput = document.querySelector(`[data-manage-stock="${CSS.escape(String(productId))}"]`);
  if ((!admin && !input) || (admin && !stockInput)) return;
  const body = admin ? {
    stock: Number(stockInput.value),
    stockUnit: document.querySelector(`[data-manage-stock-unit="${CSS.escape(String(productId))}"]`).value
  } : { price: Number(input.value) };
  if (admin && action === 'details') {
    body.price = Number(document.querySelector(`[data-manage-price="${CSS.escape(String(productId))}"]`).value);
    body.barcode = document.querySelector(`[data-manage-barcode="${CSS.escape(String(productId))}"]`).value;
  }
  const response = await apiFetch(endpoint, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || `Could not update product ${admin ? 'details' : 'price'}.`);
  }
  if (!admin && result.product) {
    const existingProduct = state.products.find((product) => Number(product.id) === Number(productId));
    const updatedProduct = {
      ...existingProduct,
      ...result.product,
      price: Number(result.product.price)
    };
    state.products = state.products.map((product) =>
      Number(product.id) === Number(productId) ? updatedProduct : product
    );
    state.cart = state.cart.map((item) =>
      Number(item.id) === Number(productId) ? { ...item, ...updatedProduct, quantity: item.quantity } : item
    );
    state.compare = state.compare.map((item) => {
      if (Number(item.id) !== Number(productId)) return item;
      const option = getSelectedOption(updatedProduct, item.variantKey);
      return { ...updatedProduct, variantKey: option.key, unit: option.label, price: getVariantPrice(updatedProduct, option) };
    });
    applyFilters();
    renderCart();
    renderCompare();
    if (!document.getElementById('comparison-page').classList.contains('hidden')) {
      renderMarketplaceComparison();
    }
  }
  showToast(admin
    ? action === 'details' ? 'Price and barcode updated.' : 'Stock updated.'
    : 'Price updated.');
  await fetchProducts();
  await loadManagementProducts();
}

async function init() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/service-worker.js?v=20261201-2')
      .catch((error) => console.error('Offline app support could not be enabled:', error));
  }
  document.getElementById('app-shell').classList.add('hidden');
  document.getElementById('login-modal').classList.remove('hidden');
  authMode = 'login';
  document.getElementById('auth-title').textContent = 'Login';
  document.getElementById('auth-submit').textContent = 'Login';
  document.getElementById('auth-mode-toggle').textContent = 'Need an account? Create one';
  document.getElementById('register-name-field').hidden = true;
  document.getElementById('register-confirm-field').hidden = true;
  document.getElementById('register-name').required = false;
  document.getElementById('register-confirm-password').required = false;
  readProductPhotoCache();
  loadUpiConfiguration();
  await fetchProducts();
  populateRecipeRegions();
  renderRecipeFinder();
  await loadAdminStats();
  await loadHistory();
  document.getElementById('hero-image').src = './images/fresh.jpg';

  els.categoryList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    state.activeCategory = button.dataset.category;
    applyFilters();
  });

  document.getElementById('products-toggle').addEventListener('click', (event) => {
    event.stopPropagation();
    const menu = document.getElementById('products-menu');
    menu.classList.toggle('hidden');
    document.getElementById('products-toggle').classList.toggle('active', !menu.classList.contains('hidden'));
  });

  document.getElementById('products-menu').addEventListener('click', (event) => {
    const button = event.target.closest('[data-category-shortcut]');
    if (!button) return;

    const selected = button.dataset.categoryShortcut;
    state.activeCategory = selected;
    document.getElementById('products-menu').classList.add('hidden');
    document.getElementById('products-toggle').classList.remove('active');
    showProductsPanel();
    applyFilters();
    document.getElementById('product-grid').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  document.getElementById('food-list-btn').addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item.id === 'food-list-btn'));
    setRecipeCatalogView(!showAllRecipes);
    document.getElementById('food-list-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.getElementById('recipe-catalog-toggle').addEventListener('click', () => {
    setRecipeCatalogView(!showAllRecipes);
  });
  document.getElementById('recipe-search').addEventListener('input', () => {
    recipePage = 0;
    renderRecipeFinder();
  });
  document.getElementById('recipe-region-filter').addEventListener('change', () => {
    recipePage = 0;
    renderRecipeFinder();
  });
  document.getElementById('recipe-pagination').addEventListener('click', (event) => {
    const button = event.target.closest('[data-recipe-page]');
    if (!button || button.disabled) return;
    recipePage = Number(button.dataset.recipePage);
    renderRecipeFinder();
    document.getElementById('recipe-grid').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  document.getElementById('recipe-grid').addEventListener('click', (event) => {
    const button = event.target.closest('[data-recipe-select]');
    if (!button) return;
    selectedRecipeId = button.dataset.recipeSelect;
    recipeServings = 1;
    renderRecipeFinder();
  });
  document.getElementById('recipe-detail').addEventListener('change', (event) => {
    if (!event.target.matches('#recipe-servings')) return;
    recipeServings = Number(event.target.value);
    renderRecipeDetail();
  });
  document.getElementById('recipe-detail').addEventListener('click', (event) => {
    const addButton = event.target.closest('[data-recipe-add]');
    if (addButton) {
      addToCart(addButton.dataset.recipeAdd, undefined, recipeServings);
      return;
    }
    const searchButton = event.target.closest('[data-recipe-search]');
    if (!searchButton) return;
    state.activeCategory = 'All';
    els.globalSearch.value = searchButton.dataset.recipeSearch;
    showProductsPanel();
    applyFilters();
    document.getElementById('product-grid').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.getElementById('customer-feedback-form').addEventListener('submit', submitCustomerFeedback);

  document.addEventListener('click', (event) => {
    if (!event.target.closest('.products-dropdown')) {
      document.getElementById('products-menu').classList.add('hidden');
    }
  });

  document.getElementById('product-grid').addEventListener('click', (event) => {
    const variantButton = event.target.closest('[data-product-variant]');
    const addButton = event.target.closest('[data-add-product]');
    const compareButton = event.target.closest('[data-compare-product]');
    const viewButton = event.target.closest('[data-view-product]');
    const favoriteButton = event.target.closest('[data-favorite-product]');
    if (variantButton) {
      const productId = Number(variantButton.dataset.productVariant);
      state.selectedVariants[productId] = variantButton.dataset.variantKey;
      const product = state.products.find((item) => Number(item.id) === productId);
      if (product) {
        const option = getSelectedOption(product, variantButton.dataset.variantKey);
        state.compare = state.compare.map((item) => Number(item.id) === productId
          ? { ...product, variantKey: option.key, unit: option.label, price: getVariantPrice(product, option) }
          : item);
        renderCompare();
        if (!document.getElementById('comparison-page').classList.contains('hidden')) {
          renderMarketplaceComparison();
        }
      }
      applyFilters();
      return;
    }
    if (addButton) addToCart(addButton.dataset.addProduct);
    if (compareButton) toggleCompare(compareButton.dataset.compareProduct);
    if (viewButton) openViewer(viewButton.dataset.viewProduct);
    if (favoriteButton) toggleFavorite(favoriteButton.dataset.favoriteProduct);
  });
  document.getElementById('product-grid').addEventListener('dragstart', (event) => {
    const card = event.target.closest('[data-draggable-product]');
    if (!card || !event.dataTransfer) return;
    event.dataTransfer.setData('text/plain', card.dataset.draggableProduct);
    event.dataTransfer.effectAllowed = 'copy';
    card.classList.add('dragging');
  });
  document.getElementById('product-grid').addEventListener('dragend', (event) => {
    const card = event.target.closest('[data-draggable-product]');
    if (card) card.classList.remove('dragging');
  });
  [document.getElementById('cart-btn'), els.cartPanel].forEach((target) => {
    target.addEventListener('dragover', (event) => {
      if (!event.dataTransfer?.types.includes('text/plain')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      target.classList.add('drag-over');
    });
    target.addEventListener('dragleave', (event) => {
      if (!event.relatedTarget || !target.contains(event.relatedTarget)) {
        target.classList.remove('drag-over');
      }
    });
    target.addEventListener('drop', (event) => {
      event.preventDefault();
      target.classList.remove('drag-over');
      const productId = event.dataTransfer?.getData('text/plain');
      if (!productId || !state.products.some((product) => Number(product.id) === Number(productId))) return;
      els.cartPanel.classList.add('open');
      addToCart(productId);
    });
  });

  document.getElementById('suggestion-list').addEventListener('click', (event) => {
    const addButton = event.target.closest('[data-add-product]');
    const viewButton = event.target.closest('[data-view-product]');
    if (addButton) addToCart(addButton.dataset.addProduct);
    if (viewButton) openViewer(viewButton.dataset.viewProduct);
  });

  document.getElementById('cart-items').addEventListener('click', (event) => {
    const minus = event.target.closest('[data-cart-minus]');
    const plus = event.target.closest('[data-cart-plus]');
    if (minus) updateCartQuantity(minus.dataset.cartMinus, minus.dataset.cartVariant, -1);
    if (plus) updateCartQuantity(plus.dataset.cartPlus, plus.dataset.cartVariant, 1);
  });

  document.getElementById('history-list').addEventListener('click', (event) => {
    const trackingButton = event.target.closest('[data-track-order]');
    if (trackingButton) showOrderTracking(trackingButton.dataset.trackOrder);
  });
  els.compareGrid.addEventListener('click', (event) => {
    if (event.target.closest('#open-comparison-btn')) openComparisonPage();
  });
  document.getElementById('close-comparison-btn').addEventListener('click', () => {
    document.getElementById('comparison-page').classList.add('hidden');
  });
  document.getElementById('order-complete-modal').addEventListener('click', (event) => {
    if (event.target.closest('#view-picking-btn')) showItemsToBePicked();
    if (event.target.closest('#check-payment-status-btn')) checkOrderPaymentStatus({ quiet: false });
  });
  document.getElementById('product-specs').addEventListener('click', (event) => {
    const addButton = event.target.closest('[data-detail-add]');
    if (addButton) addToCart(addButton.dataset.detailAdd, addButton.dataset.detailVariant);
  });

  document.getElementById('login-btn').addEventListener('click', () => {
    if (state.user) logoutUser();
    else {
      updateAuthRoleHint();
      openModal('login-modal');
    }
  });
  document.getElementById('cart-btn').addEventListener('click', () => {
    closeModal('viewer-modal');
    els.cartPanel.classList.toggle('open');
  });
  document.getElementById('close-cart-btn').addEventListener('click', () => els.cartPanel.classList.remove('open'));
  document.getElementById('checkout-btn').addEventListener('click', checkoutFlow);
  document.getElementById('clear-compare-btn').addEventListener('click', () => { state.compare = []; renderCompare(); showToast('Comparison cleared'); });
  document.getElementById('smart-suggest-btn').addEventListener('click', loadSuggestions);
  document.getElementById('start-face-auth').addEventListener('click', setupFaceAuth);
  document.getElementById('capture-face-btn').addEventListener('click', captureFace);
  document.getElementById('verify-face-btn').addEventListener('click', verifyFace);
  document.getElementById('rotate-left-btn').addEventListener('click', () => rotateViewer(-1));
  document.getElementById('rotate-right-btn').addEventListener('click', () => rotateViewer(1));
  els.viewerImage.addEventListener('pointerdown', beginViewerRotation);
  els.viewerImage.addEventListener('pointermove', continueViewerRotation);
  els.viewerImage.addEventListener('pointerup', endViewerRotation);
  els.viewerImage.addEventListener('pointercancel', endViewerRotation);
  document.getElementById('face-login-btn').addEventListener('click', () => {
    updateAuthRoleHint();
    openModal('login-modal');
  });
  document.getElementById('login-form').addEventListener('submit', handleLogin);
  document.getElementById('password-reset-panel').addEventListener('submit', handlePasswordReset);
  document.getElementById('forgot-password-btn').addEventListener('click', showPasswordReset);
  document.getElementById('back-to-login-btn').addEventListener('click', hidePasswordReset);
  document.querySelectorAll('[data-toggle-password]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.togglePassword);
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      button.textContent = showing ? 'Show' : 'Hide';
      button.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
    });
  });
  document.getElementById('auth-mode-toggle').addEventListener('click', () => {
    authMode = authMode === 'login' ? 'register' : 'login';
    const registering = authMode === 'register';
    document.getElementById('auth-title').textContent = registering ? 'Create your account' : 'Login';
    document.getElementById('auth-submit').textContent = registering ? 'Create account' : 'Login';
    document.getElementById('auth-mode-toggle').textContent = registering ? 'Already have an account? Log in' : 'Need an account? Create one';
    document.getElementById('register-name-field').hidden = !registering;
    document.getElementById('register-confirm-field').hidden = !registering;
    document.getElementById('register-name').required = registering;
    document.getElementById('register-confirm-password').required = registering;
    document.getElementById('login-password').autocomplete = registering ? 'new-password' : 'current-password';
    document.getElementById('login-password').placeholder = registering ? 'Create a password (6+ characters)' : 'Enter your password';
    document.getElementById('role-grid').hidden = registering;
    if (registering) {
      state.selectedRole = 'user';
      document.querySelectorAll('#role-grid [data-role]').forEach((button) => {
        button.classList.toggle('active', button.dataset.role === 'user');
      });
    }
    updateAuthRoleHint();
  });
  document.getElementById('checkout-form').addEventListener('submit', handleCheckout);
  document.getElementById('payment-method').addEventListener('change', updatePaymentForm);
  document.getElementById('upi-payment-sent-btn').addEventListener('click', submitManualUpiPayment);
  document.getElementById('upi-cancel-btn').addEventListener('click', () => {
    document.getElementById('upi-qr-panel').classList.add('hidden');
    document.getElementById('checkout-form').classList.remove('hidden');
  });
  document.getElementById('scan-product-btn').addEventListener('click', openBarcodeScanner);
  document.getElementById('start-barcode-camera').addEventListener('click', startBarcodeCamera);
  document.getElementById('barcode-lookup-form').addEventListener('submit', (event) => {
    event.preventDefault();
    lookupScannedBarcode(document.getElementById('barcode-input').value);
  });
  document.getElementById('barcode-product-result').addEventListener('click', (event) => {
    const variantButton = event.target.closest('[data-scanned-variant]');
    if (variantButton && scannedProductId) {
      state.selectedVariants[scannedProductId] = variantButton.dataset.scannedVariant;
      const product = state.products.find((item) => Number(item.id) === scannedProductId);
      if (product) renderScannedProduct(product);
      return;
    }
    const addButton = event.target.closest('[data-scanned-add]');
    if (!addButton) return;
    const productId = Number(addButton.dataset.scannedAdd);
    addToCart(productId, state.selectedVariants[productId]);
    closeModal('barcode-scan-modal');
  });
  document.getElementById('management-list').addEventListener('click', async (event) => {
    const button = event.target.closest('[data-save-product]');
    if (!button) return;
    button.disabled = true;
    try {
      await updateManagedProduct(button.dataset.saveProduct, button.dataset.saveAction);
    } catch (error) {
      console.error('Product update failed:', error);
      showToast(error.message || 'Product could not be updated.');
    } finally {
      button.disabled = false;
    }
  });
  document.getElementById('management-product-search').addEventListener('input', filterManagementProducts);
  document.getElementById('upi-review-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-verify-upi-order]');
    if (button) verifyUpiOrder(button.dataset.verifyUpiOrder, button);
  });
  document.getElementById('admin-order-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-save-order-status]');
    if (button) updateAdminOrderStatus(button.dataset.saveOrderStatus, button);
  });
  document.getElementById('support-form').addEventListener('submit', submitSupportTicket);
  document.getElementById('admin-support-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-save-ticket]');
    if (button) updateSupportTicket(button.dataset.saveTicket, button);
  });
  document.getElementById('incoming-stock-form').addEventListener('submit', recordIncomingStock);
  document.getElementById('incoming-stock-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-receive-stock]');
    if (button) receiveIncomingStock(button.dataset.receiveStock, button);
  });
  document.getElementById('price-estimator-form').addEventListener('input', updatePriceEstimate);
  document.getElementById('price-estimator-form').addEventListener('change', updatePriceEstimate);
  document.getElementById('apply-estimated-price').addEventListener('click', async () => {
    const productId = document.getElementById('estimate-product').value;
    const cost = Number(document.getElementById('estimate-cost').value);
    const margin = Number(document.getElementById('estimate-margin').value);
    const price = Math.round(cost * (1 + margin / 100) * 100) / 100;
    const input = document.querySelector(`[data-manage-value="${CSS.escape(String(productId))}"]`);
    if (!input || !Number.isFinite(price) || price <= 0 || price > 1000000) {
      showToast('Select a product and enter a valid price estimate.');
      return;
    }
    input.value = price.toFixed(2);
    const button = document.querySelector(`[data-save-product="${CSS.escape(String(productId))}"]`);
    if (!button) return;
    button.disabled = true;
    try {
      await updateManagedProduct(productId);
    } catch (error) {
      console.error('Estimated product price update failed:', error);
      showToast(error.message || 'Estimated price could not be applied.');
    } finally {
      button.disabled = false;
    }
  });

  document.querySelectorAll('#role-grid [data-role]').forEach((button) => {
    button.addEventListener('click', () => {
      state.selectedRole = button.dataset.role;
      document.querySelectorAll('#role-grid [data-role]').forEach((roleButton) => {
        roleButton.classList.toggle('active', roleButton === button);
      });
      updateAuthRoleHint();
    });
  });

  document.addEventListener('error', handleProductImageError, true);
  document.getElementById('expiry-alert-modal').addEventListener('click', (event) => {
    const button = event.target.closest('[data-expiry-product]');
    if (!button) return;
    const product = state.products.find((item) => Number(item.id) === Number(button.dataset.expiryProduct));
    if (!product) return;
    closeModal('expiry-alert-modal');
    openViewer(product.id);
  });

  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', () => closeModal(button.dataset.close));
  });

  document.getElementById('shop-now-btn').addEventListener('click', () => {
    showProductsPanel();
    document.getElementById('product-grid').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.querySelectorAll('[data-category-shortcut]').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item === button));
      state.activeCategory = button.dataset.categoryShortcut;
      els.globalSearch.value = '';
      showProductsPanel();
      applyFilters();
      document.getElementById('product-grid').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  document.querySelectorAll('[data-sort-shortcut]').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item === button));
      state.sort = button.dataset.sortShortcut;
      els.sortSelect.value = state.sort;
      state.activeCategory = 'All';
      showProductsPanel();
      applyFilters();
      document.getElementById('product-grid').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  document.querySelectorAll('[data-scroll-target]').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item === button));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  const searchProducts = () => {
    state.activeCategory = 'All';
    showProductsPanel();
    applyFilters();
  };
  els.globalSearch.addEventListener('input', searchProducts);
  els.maxPrice.addEventListener('input', applyFilters);
  els.sortSelect.addEventListener('change', (event) => {
    state.sort = event.target.value;
    applyFilters();
  });

  document.getElementById('smart-query').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') loadSuggestions();
  });

  document.querySelector('.search-btn').addEventListener('click', searchProducts);
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    pendingInstallPrompt = event;
    document.querySelectorAll('[data-install-app]').forEach((button) => {
      button.textContent = 'Install app';
    });
  });
  document.querySelectorAll('[data-install-app]').forEach((button) => {
    button.addEventListener('click', handleInstallApp);
  });
  window.addEventListener('appinstalled', () => {
    pendingInstallPrompt = null;
    document.querySelectorAll('[data-install-app]').forEach((button) => button.classList.add('hidden'));
    showToast('SmartBasket has been installed on this device.');
  });
  readStoredSession();
  setUser(state.user);
  if (state.user) {
    document.getElementById('app-shell').classList.remove('hidden');
    document.getElementById('login-modal').classList.add('hidden');
  }
  updateAuthRoleHint();
  renderCart();
  renderCompare();
  renderCategoryChips();
  loadSuggestions();
  window.addEventListener('focus', refreshLiveData);
  document.addEventListener('visibilitychange', refreshLiveData);
  setInterval(refreshLiveData, 5000);
  await restoreStoredSession();
}

init();
