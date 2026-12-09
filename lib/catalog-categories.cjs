const CATEGORIES = [
  'All', 'Electronics', 'Fashion', 'Home & Kitchen', 'Beauty & Personal Care',
  'Health & Wellness', 'Sports & Outdoors', 'Toys & Games', 'Books',
  'Software & AI', 'Automotive', 'Grocery', 'Office & School',
  'Jewelry & Accessories', 'Travel & Luggage', 'Pet Supplies'
];

const CATEGORY_ALIASES = {
  Electronics: ['electronics', 'tech gadgets', 'technology', 'gadgets', 'computers', 'computer hardware', 'phones', 'mobile', 'audio', 'cameras'],
  Fashion: ['fashion', 'fashion & shirts', 'clothing', 'apparel', 'shirts', 'shoes', 'bags'],
  'Home & Kitchen': ['home', 'home & lifestyle', 'home & kitchen', 'kitchen', 'furniture', 'decor', 'appliances'],
  'Beauty & Personal Care': ['beauty', 'personal care', 'skincare', 'skin care', 'haircare', 'cosmetics'],
  'Health & Wellness': ['health', 'wellness', 'fitness', 'medical', 'healthcare'],
  'Sports & Outdoors': ['sports', 'outdoors', 'camping', 'hiking', 'sports & outdoors'],
  'Toys & Games': ['toys', 'games', 'toys & games', 'gaming'],
  Books: ['books', 'book', 'ebooks', 'e-books', 'education'],
  'Software & AI': ['software', 'software & ai', 'computer sw', 'computer software', 'ai', 'saas', 'digital products'],
  Automotive: ['automotive', 'auto', 'car', 'motorcycle', 'vehicle'],
  Grocery: ['grocery', 'groceries', 'food', 'beverages', 'pantry'],
  'Office & School': ['office', 'school', 'stationery', 'office supplies'],
  'Jewelry & Accessories': ['jewelry', 'jewellery', 'accessories', 'watches & luxury', 'watches', 'luxury'],
  'Travel & Luggage': ['travel', 'luggage', 'suitcases', 'travel & luggage'],
  'Pet Supplies': ['pets', 'pet supplies', 'pet care']
};

function normalize(value) {
  return String(value || '').normalize('NFKD').replace(/[\\u0300-\\u036f]/g, '').toLocaleLowerCase().trim();
}

function categoryMatches(productCategory, selectedCategory) {
  if (!selectedCategory || selectedCategory === 'All') return true;
  const actual = normalize(productCategory);
  if (!actual) return false;
  const aliases = CATEGORY_ALIASES[selectedCategory] || [selectedCategory];
  return aliases.some(alias => {
    const normalized = normalize(alias);
    return actual === normalized || actual.includes(normalized) || normalized.includes(actual);
  });
}

module.exports = { CATEGORIES, CATEGORY_ALIASES, categoryMatches };
