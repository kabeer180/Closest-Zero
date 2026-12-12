import type { Item } from '../types/domain';
import { colourById } from '../colour/palette';
import { labToHex } from '../colour/lab';

// Simple flat drawings of garments, used for the sample closet so the demo
// looks like a flat-lay without shipping any photos. ViewBox 0 0 100 100.

const SHAPES: Record<string, string> = {
  tee: 'M30 12 L42 8 Q50 14 58 8 L70 12 L88 28 L78 38 L70 32 L70 92 L30 92 L30 32 L22 38 L12 28 Z',
  shirt: 'M30 12 L43 7 L50 16 L57 7 L70 12 L88 30 L80 38 L72 32 L72 92 L28 92 L28 32 L20 38 L12 30 Z',
  tank: 'M36 8 L42 8 Q50 22 58 8 L64 8 L66 30 L70 92 L30 92 L34 30 Z',
  crop: 'M30 22 L42 18 Q50 24 58 18 L70 22 L86 36 L78 44 L70 40 L70 70 L30 70 L30 40 L22 44 L14 36 Z',
  kurta: 'M33 6 L44 4 L50 12 L56 4 L67 6 L84 22 L77 30 L70 25 L74 96 L26 96 L30 25 L23 30 L16 22 Z',
  pants: 'M30 6 L70 6 L74 96 L56 96 L50 34 L44 96 L26 96 Z',
  slimPants: 'M33 6 L67 6 L66 96 L54 96 L50 30 L46 96 L34 96 Z',
  widePants: 'M32 6 L68 6 L82 96 L54 96 L50 36 L46 96 L18 96 Z',
  shorts: 'M28 20 L72 20 L76 64 L54 64 L50 40 L46 64 L24 64 Z',
  skirt: 'M34 12 L66 12 L80 88 L20 88 Z',
  dress: 'M38 6 L44 6 Q50 14 56 6 L62 6 L64 30 L80 94 L20 94 L36 30 Z',
  maxi: 'M38 4 L44 4 Q50 12 56 4 L62 4 L64 26 L76 98 L24 98 L36 26 Z',
  anarkali: 'M36 4 L44 4 Q50 12 56 4 L64 4 L66 30 L92 96 L8 96 L34 30 Z',
  saree: 'M40 4 L60 4 L66 30 L62 40 L74 96 L26 96 L36 40 Q30 30 40 4 Z M60 4 L84 30 L76 36 L64 20 Z',
  jacket: 'M28 10 L44 6 L50 30 L56 6 L72 10 L90 30 L82 40 L74 34 L74 94 L52 94 L50 40 L48 94 L26 94 L26 34 L18 40 L10 30 Z',
  vest: 'M32 8 L44 6 L50 30 L56 6 L68 8 L70 92 L52 92 L50 40 L48 92 L30 92 Z',
  shawl: 'M14 20 Q50 4 86 20 L80 92 L60 92 L58 36 Q50 30 42 36 L40 92 L20 92 Z',
  shoes: 'M8 62 Q10 48 22 48 L34 50 Q40 60 48 62 L48 74 L8 74 Z M52 62 Q54 48 66 48 L78 50 Q84 60 92 62 L92 74 L52 74 Z',
  boots: 'M14 24 L32 24 L34 60 Q46 62 46 70 L46 78 L12 78 Z M56 24 L74 24 L76 60 Q88 62 88 70 L88 78 L54 78 Z',
  sandals: 'M10 70 L46 70 L46 76 L10 76 Z M14 70 Q28 52 42 70 Z M54 70 L90 70 L90 76 L54 76 Z M58 70 Q72 52 86 70 Z',
  heels: 'M10 70 L22 52 Q36 62 46 64 L46 70 L26 70 L22 82 L18 82 L20 70 Z M54 70 L66 52 Q80 62 90 64 L90 70 L70 70 L66 82 L62 82 L64 70 Z',
  watch: 'M42 10 L58 10 L58 34 L42 34 Z M42 66 L58 66 L58 90 L42 90 Z M50 32 A18 18 0 1 1 49.9 32 Z',
  belt: 'M6 44 L94 44 L94 56 L6 56 Z M70 40 L84 40 L84 60 L70 60 Z',
  cap: 'M20 60 Q22 26 50 24 Q78 26 80 60 Z M50 60 L94 60 L94 68 L50 68 Z',
  sunglasses: 'M8 40 L46 40 Q44 62 28 62 Q10 62 8 40 Z M54 40 L92 40 Q90 62 72 62 Q56 62 54 40 Z M44 42 L56 42 L56 46 L44 46 Z',
  bag: 'M18 40 L82 40 L86 90 L14 90 Z M34 40 Q34 16 50 16 Q66 16 66 40 L60 40 Q60 22 50 22 Q40 22 40 40 Z',
  stole: 'M22 10 Q50 -2 78 10 L72 30 Q50 20 28 30 Z M28 30 L40 26 L46 92 L32 96 Z M72 30 L60 26 L56 88 L70 92 Z',
  jewellery: 'M20 20 Q50 80 80 20 L76 18 Q50 70 24 18 Z M44 66 L56 66 L50 82 Z',
};

const SUB_SHAPE: Record<string, string> = {
  tshirt: 'tee', graphicTee: 'tee', polo: 'shirt', sweatshirt: 'tee', sweater: 'tee', shirt: 'shirt', formalShirt: 'shirt',
  blouse: 'shirt', cropTop: 'crop', tankTop: 'tank', kurta: 'kurta', shortKurti: 'kurta',
  jeans: 'pants', chinos: 'pants', trousers: 'pants', joggers: 'pants', cargo: 'widePants', churidar: 'slimPants', salwar: 'widePants',
  palazzo: 'widePants', shorts: 'shorts', skirt: 'skirt',
  casualDress: 'dress', partyDress: 'dress', maxiDress: 'maxi', jumpsuit: 'pants', anarkali: 'anarkali', lehenga: 'anarkali',
  saree: 'saree', kurtaSet: 'kurta', sherwani: 'kurta',
  denimJacket: 'jacket', bomber: 'jacket', hoodie: 'jacket', cardigan: 'jacket', overshirt: 'jacket', blazer: 'jacket',
  coat: 'jacket', puffer: 'jacket', shrug: 'jacket', nehruJacket: 'vest', shawl: 'shawl',
  sneakers: 'shoes', canvasShoes: 'shoes', sportsShoes: 'shoes', loafers: 'shoes', formalShoes: 'shoes', mojari: 'shoes', flats: 'shoes',
  boots: 'boots', sandals: 'sandals', slides: 'sandals', kolhapuri: 'sandals', heels: 'heels',
  watch: 'watch', belt: 'belt', cap: 'cap', sunglasses: 'sunglasses', bag: 'bag', dupatta: 'stole', stole: 'stole', jewellery: 'jewellery',
};

function patternDefs(pattern: Item['pattern'], accent: string): { defs: string; fill: string | null } {
  switch (pattern) {
    case 'stripe':
      return { defs: `<pattern id="p" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="3" fill="${accent}"/></pattern>`, fill: 'url(#p)' };
    case 'check':
      return {
        defs: `<pattern id="p" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="5" fill="${accent}" opacity=".6"/><rect width="5" height="12" fill="${accent}" opacity=".6"/></pattern>`,
        fill: 'url(#p)',
      };
    case 'print':
      return { defs: `<pattern id="p" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.4" fill="${accent}"/><circle cx="11" cy="10" r="1.6" fill="${accent}"/></pattern>`, fill: 'url(#p)' };
    case 'embroidery':
      return { defs: `<pattern id="p" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M5 1 L6 4 L9 5 L6 6 L5 9 L4 6 L1 5 L4 4 Z" fill="${accent}"/></pattern>`, fill: 'url(#p)' };
    default:
      return { defs: '', fill: null };
  }
}

export function garmentSvg(item: Item): string {
  const shape = SHAPES[SUB_SHAPE[item.subcategory] ?? 'tee']!;
  const main = item.colours[0];
  const base = main ? (colourById(main.name)?.hex ?? labToHex(main.lab)) : '#999999';
  const second = item.colours[1];
  const accent = second ? (colourById(second.name)?.hex ?? labToHex(second.lab)) : '#ffffff';
  const L = main?.lab[0] ?? 50;
  const stroke = L > 70 ? '#00000040' : '#00000026';
  const pat = patternDefs(item.pattern, accent);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">` +
    (pat.defs ? `<defs>${pat.defs}</defs>` : '') +
    `<path d="${shape}" fill="${base}" stroke="${stroke}" stroke-width="1.2" stroke-linejoin="round"/>` +
    (pat.fill ? `<path d="${shape}" fill="${pat.fill}" opacity=".85"/>` : '') +
    `</svg>`
  );
}
