import type { Item, ItemColour, ItemStatus, Material, Pattern, Fit } from '../types/domain';
import { colourById } from '../colour/palette';
import { subcategoryById } from './catalog';
import { addDays } from '../lib/dates';

/**
 * The 40-item fixture closet. It is used by the engine tests and also as the
 * in-app "Try a sample closet" option, so every rule is tested against a
 * realistic mixed western + Indian ethnic wardrobe.
 *
 * Deliberate traps for the hard filters: two items in the laundry, suede
 * loafers and white canvas shoes (rain rule), a formal shirt (formality rule),
 * a sweater (heat rule).
 */
interface Spec {
  id: string;
  sub: string;
  colours: [string, number][];
  pattern?: Pattern;
  fit?: Fit;
  material?: Material;
  status?: ItemStatus;
  /** Days since last worn (undefined = never worn). */
  wornDaysAgo?: number;
  wearCount?: number;
  formality?: number;
  warmth?: number;
  tags?: string[];
  price?: number;
}

const SPECS: Spec[] = [
  // Tops (13)
  { id: 'top-white-tee', sub: 'tshirt', colours: [['white', 1]], wornDaysAgo: 2, wearCount: 14, price: 499 },
  { id: 'top-black-tee', sub: 'tshirt', colours: [['black', 1]], wornDaysAgo: 9, wearCount: 10, price: 499 },
  { id: 'top-grey-graphic', sub: 'graphicTee', colours: [['grey', 0.8], ['white', 0.2]], pattern: 'print', fit: 'oversized', wornDaysAgo: 20, wearCount: 6 },
  { id: 'top-navy-polo', sub: 'polo', colours: [['navy', 1]], wornDaysAgo: 5, wearCount: 8 },
  { id: 'top-powder-shirt', sub: 'shirt', colours: [['powder-blue', 1]], wornDaysAgo: 12, wearCount: 7, price: 1299 },
  { id: 'top-white-formal', sub: 'formalShirt', colours: [['white', 1]], wornDaysAgo: 30, wearCount: 3 },
  { id: 'top-check-shirt', sub: 'shirt', colours: [['maroon', 0.6], ['navy', 0.4]], pattern: 'check', wornDaysAgo: 40, wearCount: 4 },
  { id: 'top-mustard-tee', sub: 'tshirt', colours: [['mustard', 1]], wornDaysAgo: 15, wearCount: 5 },
  { id: 'top-bottle-sweater', sub: 'sweater', colours: [['bottle-green', 1]], wornDaysAgo: 60, wearCount: 2 },
  { id: 'top-offwhite-kurta', sub: 'kurta', colours: [['off-white', 1]], wornDaysAgo: 25, wearCount: 6, price: 1499 },
  { id: 'top-rani-kurta', sub: 'kurta', colours: [['rani-pink', 0.85], ['gold', 0.15]], pattern: 'embroidery', wornDaysAgo: 45, wearCount: 2, tags: ['festive'] },
  { id: 'top-indigo-kurti', sub: 'shortKurti', colours: [['indigo', 0.7], ['white', 0.3]], pattern: 'print', wornDaysAgo: 18, wearCount: 5 },
  { id: 'top-grey-sweatshirt', sub: 'sweatshirt', colours: [['grey', 1]], status: 'laundry', wornDaysAgo: 3, wearCount: 9 },

  // Bottoms (9)
  { id: 'bottom-blue-jeans', sub: 'jeans', colours: [['denim', 1]], wornDaysAgo: 1, wearCount: 30, price: 1999 },
  { id: 'bottom-black-jeans', sub: 'jeans', colours: [['black', 1]], wornDaysAgo: 6, wearCount: 18 },
  { id: 'bottom-beige-chinos', sub: 'chinos', colours: [['beige', 1]], wornDaysAgo: 10, wearCount: 9, price: 1599 },
  { id: 'bottom-navy-chinos', sub: 'chinos', colours: [['navy', 1]], wornDaysAgo: 14, wearCount: 7 },
  { id: 'bottom-charcoal-trousers', sub: 'trousers', colours: [['charcoal', 1]], wornDaysAgo: 30, wearCount: 3 },
  { id: 'bottom-khaki-shorts', sub: 'shorts', colours: [['khaki', 1]], wornDaysAgo: 50, wearCount: 6 },
  { id: 'bottom-offwhite-churidar', sub: 'churidar', colours: [['off-white', 1]], wornDaysAgo: 25, wearCount: 6 },
  { id: 'bottom-olive-cargo', sub: 'cargo', colours: [['olive', 1]], fit: 'relaxed', wornDaysAgo: 8, wearCount: 11 },
  { id: 'bottom-light-jeans', sub: 'jeans', colours: [['light-denim', 1]], status: 'laundry', wornDaysAgo: 4, wearCount: 12 },

  // One-pieces (3)
  { id: 'dress-sage-casual', sub: 'casualDress', colours: [['sage', 1]], wornDaysAgo: 21, wearCount: 3 },
  { id: 'set-maroon-kurtaset', sub: 'kurtaSet', colours: [['maroon', 0.8], ['gold', 0.2]], pattern: 'embroidery', wornDaysAgo: 70, wearCount: 2, tags: ['festive'] },
  { id: 'set-peacock-saree', sub: 'saree', colours: [['peacock-blue', 0.8], ['gold', 0.2]], pattern: 'print', wornDaysAgo: 90, wearCount: 1, tags: ['festive'] },

  // Layers (5)
  { id: 'layer-denim-jacket', sub: 'denimJacket', colours: [['denim', 1]], wornDaysAgo: 3, wearCount: 9 },
  { id: 'layer-navy-blazer', sub: 'blazer', colours: [['navy', 1]], wornDaysAgo: 30, wearCount: 3, price: 4999 },
  { id: 'layer-black-bomber', sub: 'bomber', colours: [['black', 1]], wornDaysAgo: 11, wearCount: 6 },
  { id: 'layer-gold-nehru', sub: 'nehruJacket', colours: [['gold', 1]], wornDaysAgo: 80, wearCount: 1 },
  { id: 'layer-grey-cardigan', sub: 'cardigan', colours: [['light-grey', 1]], wornDaysAgo: 16, wearCount: 4 },

  // Footwear (7)
  { id: 'shoes-white-sneakers', sub: 'sneakers', colours: [['white', 1]], wornDaysAgo: 1, wearCount: 40, price: 2999 },
  { id: 'shoes-white-canvas', sub: 'canvasShoes', colours: [['white', 1]], material: 'canvas', wornDaysAgo: 7, wearCount: 15 },
  { id: 'shoes-tan-loafers', sub: 'loafers', colours: [['tan', 1]], material: 'suede', wornDaysAgo: 9, wearCount: 8 },
  { id: 'shoes-black-formal', sub: 'formalShoes', colours: [['black', 1]], wornDaysAgo: 30, wearCount: 4 },
  { id: 'shoes-brown-kolhapuri', sub: 'kolhapuri', colours: [['brown', 1]], wornDaysAgo: 25, wearCount: 6 },
  { id: 'shoes-gold-mojari', sub: 'mojari', colours: [['gold', 1]], pattern: 'embroidery', wornDaysAgo: 45, wearCount: 3 },
  { id: 'shoes-black-sports', sub: 'sportsShoes', colours: [['black', 1]], wornDaysAgo: 4, wearCount: 20 },

  // Accessories (3)
  { id: 'acc-brown-belt', sub: 'belt', colours: [['brown', 1]], wornDaysAgo: 6, wearCount: 20 },
  { id: 'acc-steel-watch', sub: 'watch', colours: [['light-grey', 1]], wornDaysAgo: 1, wearCount: 50 },
  { id: 'acc-cream-stole', sub: 'stole', colours: [['cream', 1]], wornDaysAgo: 40, wearCount: 2 },
];

function colours(spec: [string, number][]): ItemColour[] {
  return spec.map(([name, share]) => {
    const c = colourById(name);
    if (!c) throw new Error(`Unknown colour ${name}`);
    return { name, lab: c.lab, share };
  });
}

/** Build the 40-item closet with wear dates relative to `today` (YYYY-MM-DD). */
export function buildCloset40(today: string): Item[] {
  return SPECS.map((s, i) => {
    const sub = subcategoryById(s.sub);
    if (!sub) throw new Error(`Unknown subcategory ${s.sub}`);
    return {
      id: s.id,
      category: sub.category,
      subcategory: sub.id,
      colours: colours(s.colours),
      pattern: s.pattern ?? 'solid',
      warmth: s.warmth ?? sub.warmth,
      formality: s.formality ?? sub.formality,
      fit: s.fit ?? sub.fit,
      material: s.material ?? sub.material,
      seasons: sub.seasons,
      tags: ['sample', ...(s.tags ?? [])],
      status: s.status ?? 'clean',
      wearCount: s.wearCount ?? 0,
      lastWorn: s.wornDaysAgo === undefined ? undefined : addDays(today, -s.wornDaysAgo),
      price: s.price,
      addedAt: 1_700_000_000_000 + i,
    } satisfies Item;
  });
}
