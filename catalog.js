const catalog = {
  'Grains, Flours & Millets': [
    'Basmati Rice', 'Sona Masoori Rice', 'Brown Rice', 'Red Rice', 'Poha', 'Wheat Dalia',
    'Whole Wheat Atta', 'Multigrain Atta', 'Maida', 'Besan', 'Ragi Flour', 'Jowar Flour',
    'Bajra Flour', 'Rice Flour', 'Corn Flour', 'Ragi Whole Grain', 'Jowar Whole Grain',
    'Bajra Whole Grain', 'Foxtail Millet', 'Little Millet', 'Kodo Millet', 'Barnyard Millet',
    'Proso Millet', 'Pearl Millet', 'Finger Millet', 'Quinoa', 'Rolled Oats', 'Steel Cut Oats',
    'Broken Wheat', 'Semolina', 'Cornmeal', 'Barley', 'Buckwheat', 'Amaranth Grain', 'Puffed Rice'
  ],
  'Pulses, Dals & Lentils': [
    'Toor Dal', 'Moong Dal', 'Moong Whole', 'Urad Dal', 'Urad Whole', 'Chana Dal',
    'Masoor Dal', 'Masoor Whole', 'Yellow Peas', 'Green Peas Dried', 'Black Chickpeas',
    'White Chickpeas', 'Kabuli Chana', 'Rajma Red', 'Rajma Chitra', 'Black-Eyed Peas',
    'Horse Gram', 'Moth Beans', 'Whole Green Gram', 'Split Green Gram', 'Split Bengal Gram',
    'Brown Lentils', 'French Lentils', 'Pigeon Peas', 'Soybeans', 'White Beans', 'Black Beans',
    'Lima Beans', 'Adzuki Beans', 'Mixed Sprouting Beans'
  ],
  'Vegetables & Fresh Produce': [
    'Tomatoes', 'Potatoes', 'Onions', 'Red Onions', 'Garlic', 'Ginger', 'Carrots',
    'Cucumbers', 'Spinach', 'Green Capsicum', 'Red Capsicum', 'Yellow Capsicum', 'Cauliflower',
    'Broccoli', 'Cabbage', 'Purple Cabbage', 'Green Beans', 'Peas', 'Sweet Corn', 'Bottle Gourd',
    'Bitter Gourd', 'Ridge Gourd', 'Snake Gourd', 'Pumpkin', 'Ash Gourd', 'Brinjal',
    'Lady Finger', 'Radish', 'Beetroot', 'Sweet Potato', 'Green Chilli', 'Lemon', 'Coriander',
    'Mint', 'Curry Leaves', 'Spring Onion', 'Mushrooms', 'Zucchini', 'Celery', 'Lettuce',
    'Raw Banana', 'Drumstick', 'Turnip', 'Yam', 'Leeks'
  ],
  'Fruits & Berries': [
    'Apples', 'Bananas', 'Oranges', 'Sweet Lime', 'Mangoes', 'Papaya', 'Watermelon',
    'Muskmelon', 'Pineapple', 'Pomegranate', 'Grapes Green', 'Grapes Black', 'Guava',
    'Pear', 'Peaches', 'Plums', 'Kiwi', 'Avocado', 'Strawberries', 'Blueberries',
    'Raspberries', 'Blackberries', 'Cherries', 'Dragon Fruit', 'Coconut', 'Tender Coconut',
    'Litchi', 'Sapota', 'Jackfruit', 'Custard Apple'
  ],
  'Dairy, Refrigerated & Eggs': [
    'Full Cream Milk', 'Toned Milk', 'Low Fat Milk', 'A2 Milk', 'Curd', 'Greek Yogurt',
    'Buttermilk', 'Lassi', 'Paneer', 'Tofu', 'Cheddar Cheese', 'Mozzarella Cheese',
    'Processed Cheese Slices', 'Butter', 'Ghee', 'Fresh Cream', 'Sour Cream', 'Cottage Cheese',
    'Probiotic Yogurt', 'Vanilla Yogurt', 'Chocolate Milk', 'Farm Eggs', 'Free Range Eggs',
    'Quail Eggs', 'Vegan Oat Drink'
  ],
  'Spices, Seeds & Seasonings': [
    'Turmeric Powder', 'Red Chilli Powder', 'Kashmiri Chilli Powder', 'Coriander Powder',
    'Cumin Seeds', 'Cumin Powder', 'Black Peppercorns', 'Black Pepper Powder', 'Green Cardamom',
    'Black Cardamom', 'Cloves', 'Cinnamon Sticks', 'Bay Leaves', 'Mustard Seeds', 'Fenugreek Seeds',
    'Fennel Seeds', 'Carom Seeds', 'Asafoetida', 'Garam Masala', 'Chaat Masala', 'Biryani Masala',
    'Pav Bhaji Masala', 'Sambar Powder', 'Rasam Powder', 'Panch Phoron', 'Nutmeg', 'Mace',
    'Star Anise', 'Sesame Seeds', 'White Sesame Seeds', 'Black Sesame Seeds', 'Chia Seeds',
    'Flax Seeds', 'Pumpkin Seeds', 'Sunflower Seeds', 'Dried Oregano', 'Dried Basil',
    'Dried Thyme', 'Paprika', 'Sea Salt'
  ],
  'Oils, Sweeteners & Condiments': [
    'Sunflower Oil', 'Groundnut Oil', 'Mustard Oil', 'Coconut Oil', 'Olive Oil', 'Rice Bran Oil',
    'Sesame Oil', 'Avocado Oil', 'Organic Jaggery', 'Brown Sugar', 'Raw Honey', 'Maple Syrup',
    'Date Syrup', 'White Sugar', 'Rock Sugar', 'Tomato Ketchup', 'Green Chilli Sauce',
    'Soy Sauce', 'Vinegar', 'Mayonnaise'
  ],
  'Snacks, Bakery & Beverages': [
    'Whole Wheat Bread', 'Multigrain Bread', 'Sourdough Bread', 'Burger Buns', 'Pita Bread',
    'Croissants', 'Whole Wheat Biscuits', 'Oat Cookies', 'Digestive Biscuits', 'Rusk',
    'Potato Chips', 'Banana Chips', 'Tortilla Chips', 'Roasted Peanuts', 'Masala Peanuts',
    'Almonds', 'Cashews', 'Pistachios', 'Trail Mix', 'Granola', 'Energy Bars', 'Popcorn',
    'Rice Crackers', 'Khakhra', 'Murukku', 'Roasted Chana', 'Dark Chocolate', 'Milk Chocolate',
    'Raisins', 'Dried Figs', 'Dates', 'Orange Juice', 'Apple Juice', 'Mango Juice',
    'Coconut Water', 'Green Tea', 'Black Tea', 'Ground Coffee', 'Instant Coffee',
    'Sparkling Water', 'Lemonade', 'Ginger Tea', 'Cocoa Powder', 'Baking Powder', 'Vanilla Extract'
  ],
  'Household & Personal Care': [
    'Dishwashing Liquid', 'Dishwashing Bar', 'Laundry Detergent', 'Fabric Softener',
    'Floor Cleaner', 'Toilet Cleaner', 'Glass Cleaner', 'All-Purpose Cleaner', 'Garbage Bags',
    'Kitchen Towels', 'Paper Napkins', 'Aluminium Foil', 'Cling Wrap', 'Food Storage Bags',
    'Scrub Sponges', 'Hand Wash', 'Bathing Soap', 'Shampoo', 'Conditioner', 'Toothpaste',
    'Toothbrush', 'Mouthwash', 'Dental Floss', 'Body Lotion', 'Sunscreen', 'Face Wash',
    'Moisturizer', 'Deodorant', 'Shaving Cream', 'Cotton Pads'
  ]
};

module.exports = catalog;
