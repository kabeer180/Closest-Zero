import type { Category, Fit, Material, Season } from '../types/domain';

/**
 * Style axes for the hand-made style vector. Style coherence always uses
 * these, so it works with zero downloads and stays explainable (an image
 * embedding says what looks alike, not what goes together).
 */
export const STYLE_AXES = ['formal', 'ethnic', 'sporty', 'minimal', 'street', 'festive', 'relaxed', 'classic'] as const;
export type StyleVector = [number, number, number, number, number, number, number, number];

export interface Subcategory {
  id: string;
  category: Category;
  en: string;
  hi: string;
  /** Smart defaults, so adding an item is mostly one tap. */
  warmth: number;
  formality: number;
  material?: Material;
  fit: Fit;
  seasons: Season[];
  style: StyleVector;
}

const ALL: Season[] = ['summer', 'monsoon', 'winter', 'spring'];
const WARM_WEATHER: Season[] = ['summer', 'monsoon', 'spring'];
const COLD: Season[] = ['winter'];

// style: [formal, ethnic, sporty, minimal, street, festive, relaxed, classic]
export const SUBCATEGORIES: Subcategory[] = [
  // Tops
  { id: 'tshirt', category: 'top', en: 't-shirt', hi: 'टी-शर्ट', warmth: 1, formality: 1, material: 'cotton', fit: 'regular', seasons: ALL, style: [0, 0, 0.3, 0.7, 0.4, 0, 0.7, 0.3] },
  { id: 'graphicTee', category: 'top', en: 'graphic tee', hi: 'ग्राफ़िक टी', warmth: 1, formality: 1, material: 'cotton', fit: 'regular', seasons: ALL, style: [0, 0, 0.3, 0.1, 0.9, 0, 0.7, 0] },
  { id: 'polo', category: 'top', en: 'polo', hi: 'पोलो', warmth: 1, formality: 2, material: 'cotton', fit: 'regular', seasons: ALL, style: [0.3, 0, 0.4, 0.5, 0.1, 0, 0.4, 0.7] },
  { id: 'shirt', category: 'top', en: 'shirt', hi: 'शर्ट', warmth: 2, formality: 2, material: 'cotton', fit: 'regular', seasons: ALL, style: [0.4, 0, 0, 0.6, 0.2, 0, 0.4, 0.7] },
  { id: 'formalShirt', category: 'top', en: 'formal shirt', hi: 'फ़ॉर्मल शर्ट', warmth: 2, formality: 4, material: 'cotton', fit: 'slim', seasons: ALL, style: [0.9, 0, 0, 0.6, 0, 0, 0, 0.9] },
  { id: 'blouse', category: 'top', en: 'blouse', hi: 'ब्लाउज़', warmth: 1, formality: 3, material: 'synthetic', fit: 'regular', seasons: ALL, style: [0.6, 0, 0, 0.6, 0, 0.2, 0.2, 0.7] },
  { id: 'cropTop', category: 'top', en: 'crop top', hi: 'क्रॉप टॉप', warmth: 1, formality: 1, material: 'cotton', fit: 'slim', seasons: WARM_WEATHER, style: [0, 0, 0.2, 0.4, 0.7, 0.2, 0.4, 0] },
  { id: 'tankTop', category: 'top', en: 'tank top', hi: 'टैंक टॉप', warmth: 1, formality: 1, material: 'cotton', fit: 'regular', seasons: WARM_WEATHER, style: [0, 0, 0.7, 0.5, 0.4, 0, 0.6, 0] },
  { id: 'sweater', category: 'top', en: 'sweater', hi: 'स्वेटर', warmth: 4, formality: 3, material: 'wool', fit: 'regular', seasons: COLD, style: [0.5, 0, 0, 0.6, 0, 0, 0.5, 0.8] },
  { id: 'sweatshirt', category: 'top', en: 'sweatshirt', hi: 'स्वेटशर्ट', warmth: 3, formality: 1, material: 'cotton', fit: 'relaxed', seasons: COLD, style: [0, 0, 0.6, 0.4, 0.7, 0, 0.8, 0] },
  { id: 'kurta', category: 'top', en: 'kurta', hi: 'कुर्ता', warmth: 2, formality: 3, material: 'cotton', fit: 'regular', seasons: ALL, style: [0.4, 1, 0, 0.4, 0, 0.6, 0.4, 0.5] },
  { id: 'shortKurti', category: 'top', en: 'short kurti', hi: 'शॉर्ट कुर्ती', warmth: 1, formality: 2, material: 'cotton', fit: 'regular', seasons: ALL, style: [0.2, 0.9, 0, 0.4, 0.2, 0.3, 0.5, 0.2] },

  // Bottoms
  { id: 'jeans', category: 'bottom', en: 'jeans', hi: 'जींस', warmth: 3, formality: 2, material: 'denim', fit: 'regular', seasons: ALL, style: [0.2, 0, 0.1, 0.5, 0.6, 0, 0.5, 0.5] },
  { id: 'chinos', category: 'bottom', en: 'chinos', hi: 'चिनोज़', warmth: 2, formality: 3, material: 'cotton', fit: 'regular', seasons: ALL, style: [0.6, 0, 0, 0.7, 0.1, 0, 0.3, 0.8] },
  { id: 'trousers', category: 'bottom', en: 'trousers', hi: 'पतलून', warmth: 2, formality: 4, material: 'synthetic', fit: 'regular', seasons: ALL, style: [1, 0, 0, 0.7, 0, 0, 0, 0.9] },
  { id: 'shorts', category: 'bottom', en: 'shorts', hi: 'शॉर्ट्स', warmth: 1, formality: 1, material: 'cotton', fit: 'regular', seasons: WARM_WEATHER, style: [0, 0, 0.6, 0.4, 0.5, 0, 0.9, 0] },
  { id: 'joggers', category: 'bottom', en: 'joggers', hi: 'जॉगर्स', warmth: 2, formality: 1, material: 'cotton', fit: 'relaxed', seasons: ALL, style: [0, 0, 0.9, 0.3, 0.7, 0, 0.9, 0] },
  { id: 'cargo', category: 'bottom', en: 'cargo pants', hi: 'कार्गो पैंट', warmth: 2, formality: 1, material: 'cotton', fit: 'relaxed', seasons: ALL, style: [0, 0, 0.3, 0.2, 1, 0, 0.7, 0] },
  { id: 'skirt', category: 'bottom', en: 'skirt', hi: 'स्कर्ट', warmth: 1, formality: 2, material: 'cotton', fit: 'regular', seasons: WARM_WEATHER, style: [0.4, 0, 0, 0.5, 0.3, 0.2, 0.4, 0.5] },
  { id: 'palazzo', category: 'bottom', en: 'palazzo', hi: 'प्लाज़ो', warmth: 1, formality: 2, material: 'cotton', fit: 'relaxed', seasons: WARM_WEATHER, style: [0.3, 0.7, 0, 0.4, 0.1, 0.3, 0.7, 0.3] },
  { id: 'churidar', category: 'bottom', en: 'churidar', hi: 'चूड़ीदार', warmth: 2, formality: 3, material: 'cotton', fit: 'slim', seasons: ALL, style: [0.4, 1, 0, 0.4, 0, 0.5, 0.3, 0.5] },
  { id: 'salwar', category: 'bottom', en: 'salwar', hi: 'सलवार', warmth: 2, formality: 3, material: 'cotton', fit: 'relaxed', seasons: ALL, style: [0.3, 1, 0, 0.3, 0, 0.4, 0.6, 0.4] },

  // Dresses (one piece, no separate bottom)
  { id: 'casualDress', category: 'dress', en: 'casual dress', hi: 'कैज़ुअल ड्रेस', warmth: 1, formality: 2, material: 'cotton', fit: 'regular', seasons: WARM_WEATHER, style: [0.3, 0, 0, 0.5, 0.3, 0.2, 0.6, 0.4] },
  { id: 'maxiDress', category: 'dress', en: 'maxi dress', hi: 'मैक्सी ड्रेस', warmth: 1, formality: 3, material: 'synthetic', fit: 'relaxed', seasons: WARM_WEATHER, style: [0.4, 0.2, 0, 0.4, 0.1, 0.4, 0.6, 0.4] },
  { id: 'partyDress', category: 'dress', en: 'party dress', hi: 'पार्टी ड्रेस', warmth: 1, formality: 4, material: 'synthetic', fit: 'slim', seasons: ALL, style: [0.7, 0, 0, 0.4, 0.2, 0.8, 0.1, 0.5] },
  { id: 'jumpsuit', category: 'dress', en: 'jumpsuit', hi: 'जंपसूट', warmth: 2, formality: 3, material: 'synthetic', fit: 'regular', seasons: ALL, style: [0.5, 0, 0, 0.6, 0.4, 0.2, 0.4, 0.4] },

  // Ethnic sets (one piece)
  { id: 'kurtaSet', category: 'ethnicSet', en: 'kurta set', hi: 'कुर्ता सेट', warmth: 2, formality: 3, material: 'cotton', fit: 'regular', seasons: ALL, style: [0.5, 1, 0, 0.3, 0, 0.7, 0.4, 0.5] },
  { id: 'anarkali', category: 'ethnicSet', en: 'anarkali', hi: 'अनारकली', warmth: 2, formality: 4, material: 'synthetic', fit: 'regular', seasons: ALL, style: [0.6, 1, 0, 0.2, 0, 0.9, 0.3, 0.5] },
  { id: 'saree', category: 'ethnicSet', en: 'saree', hi: 'साड़ी', warmth: 1, formality: 4, material: 'silk', fit: 'regular', seasons: ALL, style: [0.8, 1, 0, 0.3, 0, 0.9, 0.1, 0.7] },
  { id: 'lehenga', category: 'ethnicSet', en: 'lehenga', hi: 'लहंगा', warmth: 2, formality: 5, material: 'silk', fit: 'regular', seasons: ALL, style: [0.9, 1, 0, 0.1, 0, 1, 0, 0.6] },
  { id: 'sherwani', category: 'ethnicSet', en: 'sherwani', hi: 'शेरवानी', warmth: 3, formality: 5, material: 'silk', fit: 'regular', seasons: COLD, style: [1, 1, 0, 0.2, 0, 1, 0, 0.7] },

  // Layers
  { id: 'denimJacket', category: 'layer', en: 'denim jacket', hi: 'डेनिम जैकेट', warmth: 3, formality: 2, material: 'denim', fit: 'regular', seasons: COLD, style: [0.1, 0, 0.1, 0.4, 0.8, 0, 0.6, 0.3] },
  { id: 'bomber', category: 'layer', en: 'bomber jacket', hi: 'बॉम्बर जैकेट', warmth: 3, formality: 2, material: 'synthetic', fit: 'regular', seasons: COLD, style: [0.1, 0, 0.4, 0.4, 0.9, 0, 0.6, 0.1] },
  { id: 'hoodie', category: 'layer', en: 'hoodie', hi: 'हुडी', warmth: 3, formality: 1, material: 'cotton', fit: 'relaxed', seasons: COLD, style: [0, 0, 0.7, 0.3, 0.8, 0, 0.9, 0] },
  { id: 'cardigan', category: 'layer', en: 'cardigan', hi: 'कार्डिगन', warmth: 3, formality: 2, material: 'wool', fit: 'regular', seasons: COLD, style: [0.3, 0, 0, 0.6, 0, 0, 0.6, 0.7] },
  { id: 'overshirt', category: 'layer', en: 'overshirt', hi: 'ओवरशर्ट', warmth: 2, formality: 2, material: 'cotton', fit: 'relaxed', seasons: ['winter', 'spring', 'monsoon'], style: [0.3, 0, 0, 0.6, 0.5, 0, 0.6, 0.5] },
  { id: 'blazer', category: 'layer', en: 'blazer', hi: 'ब्लेज़र', warmth: 3, formality: 4, material: 'wool', fit: 'regular', seasons: ['winter', 'spring'], style: [1, 0, 0, 0.7, 0.1, 0.2, 0, 1] },
  { id: 'nehruJacket', category: 'layer', en: 'Nehru jacket', hi: 'नेहरू जैकेट', warmth: 2, formality: 4, material: 'silk', fit: 'slim', seasons: ALL, style: [0.8, 0.9, 0, 0.4, 0, 0.7, 0, 0.8] },
  { id: 'shawl', category: 'layer', en: 'shawl', hi: 'शॉल', warmth: 4, formality: 3, material: 'wool', fit: 'relaxed', seasons: COLD, style: [0.4, 0.8, 0, 0.3, 0, 0.3, 0.5, 0.6] },
  { id: 'puffer', category: 'layer', en: 'puffer jacket', hi: 'पफ़र जैकेट', warmth: 5, formality: 1, material: 'synthetic', fit: 'relaxed', seasons: COLD, style: [0, 0, 0.6, 0.3, 0.6, 0, 0.7, 0] },
  { id: 'coat', category: 'layer', en: 'coat', hi: 'कोट', warmth: 5, formality: 4, material: 'wool', fit: 'regular', seasons: COLD, style: [0.9, 0, 0, 0.7, 0, 0, 0.1, 0.9] },
  { id: 'shrug', category: 'layer', en: 'shrug', hi: 'श्रग', warmth: 2, formality: 2, material: 'synthetic', fit: 'regular', seasons: ALL, style: [0.3, 0, 0, 0.4, 0.2, 0.2, 0.5, 0.3] },

  // Footwear
  { id: 'sneakers', category: 'footwear', en: 'sneakers', hi: 'स्नीकर्स', warmth: 2, formality: 2, material: 'synthetic', fit: 'regular', seasons: ALL, style: [0.1, 0, 0.5, 0.6, 0.7, 0, 0.7, 0.3] },
  { id: 'canvasShoes', category: 'footwear', en: 'canvas shoes', hi: 'कैनवस जूते', warmth: 2, formality: 1, material: 'canvas', fit: 'regular', seasons: ALL, style: [0, 0, 0.3, 0.6, 0.6, 0, 0.8, 0.3] },
  { id: 'sportsShoes', category: 'footwear', en: 'sports shoes', hi: 'स्पोर्ट्स जूते', warmth: 2, formality: 1, material: 'synthetic', fit: 'regular', seasons: ALL, style: [0, 0, 1, 0.2, 0.4, 0, 0.7, 0] },
  { id: 'loafers', category: 'footwear', en: 'loafers', hi: 'लोफ़र्स', warmth: 2, formality: 3, material: 'leather', fit: 'regular', seasons: ALL, style: [0.7, 0, 0, 0.6, 0, 0, 0.3, 0.9] },
  { id: 'formalShoes', category: 'footwear', en: 'formal shoes', hi: 'फ़ॉर्मल जूते', warmth: 2, formality: 5, material: 'leather', fit: 'regular', seasons: ALL, style: [1, 0, 0, 0.6, 0, 0, 0, 1] },
  { id: 'boots', category: 'footwear', en: 'boots', hi: 'बूट्स', warmth: 4, formality: 3, material: 'leather', fit: 'regular', seasons: COLD, style: [0.4, 0, 0, 0.4, 0.6, 0, 0.3, 0.6] },
  { id: 'sandals', category: 'footwear', en: 'sandals', hi: 'सैंडल', warmth: 1, formality: 1, material: 'synthetic', fit: 'regular', seasons: WARM_WEATHER, style: [0, 0.2, 0.2, 0.4, 0.2, 0, 1, 0.1] },
  { id: 'slides', category: 'footwear', en: 'slides', hi: 'स्लाइड्स', warmth: 1, formality: 1, material: 'synthetic', fit: 'regular', seasons: WARM_WEATHER, style: [0, 0, 0.5, 0.3, 0.5, 0, 1, 0] },
  { id: 'kolhapuri', category: 'footwear', en: 'kolhapuri chappals', hi: 'कोल्हापुरी चप्पल', warmth: 1, formality: 2, material: 'leather', fit: 'regular', seasons: WARM_WEATHER, style: [0.2, 0.9, 0, 0.4, 0, 0.4, 0.6, 0.4] },
  { id: 'mojari', category: 'footwear', en: 'mojaris', hi: 'मोजरी', warmth: 1, formality: 3, material: 'leather', fit: 'regular', seasons: ALL, style: [0.5, 1, 0, 0.2, 0, 0.8, 0.2, 0.5] },
  { id: 'heels', category: 'footwear', en: 'heels', hi: 'हील्स', warmth: 1, formality: 4, material: 'synthetic', fit: 'regular', seasons: ALL, style: [0.8, 0, 0, 0.4, 0, 0.7, 0, 0.6] },
  { id: 'flats', category: 'footwear', en: 'flats', hi: 'फ़्लैट्स', warmth: 1, formality: 2, material: 'synthetic', fit: 'regular', seasons: ALL, style: [0.4, 0.2, 0, 0.6, 0, 0.2, 0.5, 0.5] },

  // Accessories
  { id: 'watch', category: 'accessory', en: 'watch', hi: 'घड़ी', warmth: 1, formality: 3, fit: 'regular', seasons: ALL, style: [0.6, 0, 0, 0.7, 0.1, 0, 0.2, 0.9] },
  { id: 'belt', category: 'accessory', en: 'belt', hi: 'बेल्ट', warmth: 1, formality: 3, material: 'leather', fit: 'regular', seasons: ALL, style: [0.6, 0, 0, 0.7, 0.1, 0, 0.2, 0.8] },
  { id: 'cap', category: 'accessory', en: 'cap', hi: 'टोपी', warmth: 1, formality: 1, material: 'cotton', fit: 'regular', seasons: WARM_WEATHER, style: [0, 0, 0.7, 0.3, 0.8, 0, 0.8, 0] },
  { id: 'sunglasses', category: 'accessory', en: 'sunglasses', hi: 'धूप का चश्मा', warmth: 1, formality: 2, fit: 'regular', seasons: ALL, style: [0.2, 0, 0.2, 0.6, 0.6, 0.1, 0.5, 0.4] },
  { id: 'bag', category: 'accessory', en: 'bag', hi: 'बैग', warmth: 1, formality: 2, fit: 'regular', seasons: ALL, style: [0.4, 0, 0, 0.6, 0.3, 0.2, 0.4, 0.6] },
  { id: 'dupatta', category: 'accessory', en: 'dupatta', hi: 'दुपट्टा', warmth: 1, formality: 3, material: 'silk', fit: 'regular', seasons: ALL, style: [0.4, 1, 0, 0.2, 0, 0.7, 0.3, 0.5] },
  { id: 'stole', category: 'accessory', en: 'stole', hi: 'स्टोल', warmth: 2, formality: 3, material: 'wool', fit: 'regular', seasons: COLD, style: [0.4, 0.4, 0, 0.5, 0.1, 0.2, 0.5, 0.6] },
  { id: 'jewellery', category: 'accessory', en: 'jewellery', hi: 'गहने', warmth: 1, formality: 3, fit: 'regular', seasons: ALL, style: [0.4, 0.6, 0, 0.3, 0.1, 0.8, 0.1, 0.5] },
];

const BY_ID = new Map(SUBCATEGORIES.map((s) => [s.id, s]));

export function subcategoryById(id: string): Subcategory | undefined {
  return BY_ID.get(id);
}

export function subcategoriesOf(category: Category): Subcategory[] {
  return SUBCATEGORIES.filter((s) => s.category === category);
}

export const CATEGORIES: Category[] = ['top', 'bottom', 'dress', 'ethnicSet', 'layer', 'footwear', 'accessory'];
export const PATTERNS = ['solid', 'stripe', 'check', 'print', 'embroidery'] as const;
export const FITS: Fit[] = ['slim', 'regular', 'relaxed', 'oversized'];
export const MATERIALS: Material[] = ['cotton', 'denim', 'linen', 'wool', 'silk', 'leather', 'suede', 'canvas', 'synthetic'];
