import type { Item } from '../types/domain';
import { colourById } from '../colour/palette';
import { subcategoryById } from './catalog';
import { similarOwned } from '../lib/check';

/**
 * Versatile basics that "Closet gaps" tries adding to your closet, one at a
 * time, to see which single buy makes the most new good outfits. Plain
 * colours only: they go with the most, and anyone can find them in any
 * market at any budget.
 *
 * `needs`: only suggest this if the closet already has one of these types.
 * The app never asks or guesses anyone's gender; it just doesn't suggest a
 * kind of clothing from a family you don't wear (heels to someone with no
 * dresses, skirts or sarees, for example).
 */
interface Basic {
  sub: string;
  colour: string;
  needs?: string[];
}

const FEMININE = ['blouse', 'cropTop', 'shortKurti', 'skirt', 'palazzo', 'casualDress', 'maxiDress', 'partyDress', 'jumpsuit', 'anarkali', 'saree', 'lehenga', 'heels', 'flats', 'dupatta'];
const ETHNIC = ['kurta', 'shortKurti', 'churidar', 'salwar', 'palazzo', 'kurtaSet', 'anarkali', 'saree', 'lehenga', 'sherwani', 'nehruJacket', 'mojari', 'kolhapuri', 'dupatta'];
const KURTA = ['kurta', 'kurtaSet', 'sherwani'];

export const BASICS: readonly Basic[] = [
  // Tops
  { sub: 'tshirt', colour: 'white' },
  { sub: 'tshirt', colour: 'black' },
  { sub: 'tshirt', colour: 'navy' },
  { sub: 'tshirt', colour: 'olive' },
  { sub: 'shirt', colour: 'white' },
  { sub: 'shirt', colour: 'powder-blue' },
  { sub: 'shirt', colour: 'olive' },
  { sub: 'formalShirt', colour: 'white' },
  { sub: 'formalShirt', colour: 'sky-blue' },
  { sub: 'polo', colour: 'white' },
  { sub: 'polo', colour: 'navy' },
  { sub: 'kurta', colour: 'white' },
  { sub: 'kurta', colour: 'navy' },
  { sub: 'kurta', colour: 'mustard' },
  { sub: 'shortKurti', colour: 'white', needs: FEMININE },
  { sub: 'blouse', colour: 'white', needs: FEMININE },
  { sub: 'sweater', colour: 'navy' },
  // Bottoms
  { sub: 'jeans', colour: 'denim' },
  { sub: 'jeans', colour: 'black' },
  { sub: 'jeans', colour: 'light-denim' },
  { sub: 'chinos', colour: 'beige' },
  { sub: 'chinos', colour: 'navy' },
  { sub: 'chinos', colour: 'olive' },
  { sub: 'trousers', colour: 'black' },
  { sub: 'trousers', colour: 'grey' },
  { sub: 'churidar', colour: 'white', needs: ETHNIC },
  { sub: 'palazzo', colour: 'white', needs: FEMININE },
  { sub: 'palazzo', colour: 'black', needs: FEMININE },
  { sub: 'skirt', colour: 'black', needs: FEMININE },
  // Layers
  { sub: 'denimJacket', colour: 'denim' },
  { sub: 'blazer', colour: 'navy' },
  { sub: 'blazer', colour: 'black' },
  { sub: 'cardigan', colour: 'grey' },
  { sub: 'overshirt', colour: 'olive' },
  { sub: 'nehruJacket', colour: 'beige', needs: KURTA },
  // Footwear
  { sub: 'sneakers', colour: 'white' },
  { sub: 'sneakers', colour: 'black' },
  { sub: 'loafers', colour: 'brown' },
  { sub: 'loafers', colour: 'tan' },
  { sub: 'formalShoes', colour: 'black' },
  { sub: 'formalShoes', colour: 'brown' },
  { sub: 'kolhapuri', colour: 'tan', needs: ETHNIC },
  { sub: 'mojari', colour: 'gold', needs: ETHNIC },
  { sub: 'sandals', colour: 'brown' },
  { sub: 'flats', colour: 'beige', needs: FEMININE },
  { sub: 'heels', colour: 'black', needs: FEMININE },
];

/** Prefix of the ids of virtual basics, so they can never clash with a real item. */
export const BASIC_PREFIX = 'basic:';

/** Turn a basic into an Item with the type's usual defaults. */
export function basicItem(b: Basic): Item {
  const sub = subcategoryById(b.sub);
  const colour = colourById(b.colour);
  if (!sub || !colour) throw new Error(`Unknown basic ${b.sub} ${b.colour}`);
  return {
    id: `${BASIC_PREFIX}${b.sub}-${b.colour}`,
    category: sub.category,
    subcategory: sub.id,
    colours: [{ name: colour.id, lab: colour.lab, share: 1 }],
    pattern: 'solid',
    warmth: sub.warmth,
    formality: sub.formality,
    fit: sub.fit,
    material: sub.material,
    seasons: sub.seasons,
    tags: [],
    status: 'clean',
    wearCount: 0,
    addedAt: 0,
  };
}

/**
 * The basics worth trying for this closet: not something you already own
 * (same type, nearly the same colour), and from a family of clothes you
 * already wear.
 */
export function basicsFor(closet: Item[]): Item[] {
  const owned = new Set(closet.map((i) => i.subcategory));
  return BASICS.filter((b) => !b.needs || b.needs.some((s) => owned.has(s)))
    .map(basicItem)
    .filter((c) => similarOwned(c, closet).length === 0);
}
