(function exposeProductOptions(root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SmartBasketProductOptions = api;
}(typeof window === 'undefined' ? globalThis : window, function createProductOptions() {
  function getProductOptions(product) {
    const name = String(product.name || '').toLowerCase();
    const category = String(product.categoryLabel || product.category || '').toLowerCase();
    const unit = String(product.unit || 'pack').trim().toLowerCase();
    const unitAmount = Number((unit.match(/^(\d+(?:\.\d+)?)/) || [])[1]) || 1;

    if (/\b(egg|eggs|dozen)\b/.test(`${name} ${unit}`)) {
      const baseCount = unit.includes('dozen') ? 12 : unitAmount;
      const label = (count) => `${count} ${name.includes('egg') || unit.includes('egg') ? 'eggs' : 'pieces'}`;
      return {
        defaultKey: `${baseCount}count`,
        options: [6, 12, 24].map((count) => ({
          key: `${count}count`,
          label: label(count),
          multiplier: count / baseCount
        }))
      };
    }

    const isLiquid = /\b(milk|juice|water|lassi|buttermilk|oil|syrup|vinegar|sauce|drink)\b/.test(name) ||
      /^(?:\d+(?:\.\d+)?\s*)?l(?:itre|iter|iters|itres)?$/.test(unit);
    if (isLiquid) {
      const baseLitres = unit.match(/l/) ? unitAmount : 1;
      return {
        defaultKey: `${baseLitres}l`,
        options: [0.25, 0.5, 1, 2].map((litres) => ({
          key: `${litres}l`,
          label: litres < 1 ? `${litres * 1000} ml` : `${litres} L`,
          multiplier: litres / baseLitres
        }))
      };
    }

    if (category.includes('household') || category.includes('home care') ||
      ['box', 'jar', 'loaf', 'tube', 'bundle', 'bottle', 'can', 'tin'].includes(unit) ||
      /\b(bread|loaf|bun|croissant|towel|foil|wrap|bag|tube|soap|shampoo|cleaner|detergent)\b/.test(`${name} ${unit}`)) {
      const packLabel = unit === 'pack' ? 'pack' : unit;
      const pluralPackLabel = { box: 'boxes', loaf: 'loaves' }[packLabel] || `${packLabel}s`;
      return {
        defaultKey: '1pack',
        options: [1, 2, 3].map((count) => ({
          key: `${count}pack`,
          label: `${count} ${count === 1 ? packLabel : pluralPackLabel}`,
          multiplier: count
        }))
      };
    }

    const baseKilograms = unit.match(/kg/) ? unitAmount : 1;
    return {
      defaultKey: `${baseKilograms}kg`,
      options: [0.25, 0.5, 1, 2].map((kilograms) => ({
        key: `${kilograms}kg`,
        label: kilograms < 1 ? `${kilograms * 1000} g` : `${kilograms} kg`,
        multiplier: kilograms / baseKilograms
      }))
    };
  }

  function getSelectedOption(product, key) {
    const productOptions = getProductOptions(product);
    return productOptions.options.find((option) => option.key === key) ||
      productOptions.options.find((option) => option.key === productOptions.defaultKey) ||
      productOptions.options[0];
  }

  return { getProductOptions, getSelectedOption };
}));
