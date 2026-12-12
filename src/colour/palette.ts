import type { Lab } from '../types/domain';
import { hexToLab } from './lab';
import { deltaE2000 } from './deltaE';

export interface NamedColour {
  id: string;
  hex: string;
  en: string;
  hi: string;
  /**
   * Fashion neutral: pairs with almost anything. Includes navy, denim, olive
   * and browns, which are colourful in theory but are worn as neutrals.
   */
  neutral: boolean;
  /** Extra reference shades that should get the same name. */
  alt?: string[];
}

// About 60 names people actually use for clothes in India, including Indian
// shade names (rani pink, mehendi, peacock blue, onion pink).
const RAW: NamedColour[] = [
  // Neutrals
  { id: 'black', hex: '#141414', en: 'black', hi: 'काला', neutral: true },
  { id: 'charcoal', hex: '#36454F', en: 'charcoal', hi: 'चारकोल', neutral: true },
  { id: 'grey', hex: '#808080', en: 'grey', hi: 'स्लेटी', neutral: true },
  { id: 'light-grey', hex: '#C8C8C8', en: 'light grey', hi: 'हल्का स्लेटी', neutral: true },
  { id: 'taupe', hex: '#8B8589', en: 'taupe', hi: 'टॉप', neutral: true },
  { id: 'white', hex: '#FAFAFA', en: 'white', hi: 'सफ़ेद', neutral: true },
  { id: 'off-white', hex: '#F2EEE3', en: 'off-white', hi: 'ऑफ़-व्हाइट', neutral: true },
  { id: 'cream', hex: '#F3E5C0', en: 'cream', hi: 'क्रीम', neutral: true },
  { id: 'beige', hex: '#D6C3A0', en: 'beige', hi: 'बेज', neutral: true },
  { id: 'khaki', hex: '#C3B091', en: 'khaki', hi: 'ख़ाकी', neutral: true },
  { id: 'camel', hex: '#C19A6B', en: 'camel', hi: 'ऊँटिया', neutral: true },
  { id: 'tan', hex: '#A97A50', en: 'tan', hi: 'टैन', neutral: true },
  { id: 'brown', hex: '#6F4E37', en: 'brown', hi: 'भूरा', neutral: true },
  { id: 'dark-brown', hex: '#3F2B1E', en: 'dark brown', hi: 'गहरा भूरा', neutral: true },
  { id: 'navy', hex: '#1F2A44', en: 'navy', hi: 'नेवी', neutral: true, alt: ['#1A2360', '#0B1260'] },
  { id: 'denim', hex: '#3E5F8A', en: 'denim blue', hi: 'डेनिम नीला', neutral: true },
  { id: 'light-denim', hex: '#8FA9C4', en: 'light denim', hi: 'हल्का डेनिम', neutral: true },
  { id: 'olive', hex: '#5E6136', en: 'olive', hi: 'ज़ैतूनी', neutral: true },

  // Reds and pinks
  { id: 'red', hex: '#C62828', en: 'red', hi: 'लाल', neutral: false },
  { id: 'maroon', hex: '#7B1E1E', en: 'maroon', hi: 'मैरून', neutral: false },
  { id: 'wine', hex: '#5E1A2E', en: 'wine', hi: 'वाइन', neutral: false },
  { id: 'rani-pink', hex: '#E0115F', en: 'rani pink', hi: 'रानी पिंक', neutral: false },
  { id: 'magenta', hex: '#B5177A', en: 'magenta', hi: 'मैजेंटा', neutral: false },
  { id: 'pink', hex: '#F28DB2', en: 'pink', hi: 'गुलाबी', neutral: false },
  { id: 'baby-pink', hex: '#F6C9D3', en: 'baby pink', hi: 'हल्का गुलाबी', neutral: false },
  { id: 'onion-pink', hex: '#DDA0A4', en: 'onion pink', hi: 'प्याज़ी', neutral: false },
  { id: 'dusty-rose', hex: '#B88A8A', en: 'dusty rose', hi: 'धूसर गुलाबी', neutral: false },

  // Oranges, yellows and browns
  { id: 'rust', hex: '#A9471A', en: 'rust', hi: 'जंग-रंग', neutral: false },
  { id: 'terracotta', hex: '#C46A45', en: 'terracotta', hi: 'टेराकोटा', neutral: false },
  { id: 'coral', hex: '#F2795A', en: 'coral', hi: 'कोरल', neutral: false },
  { id: 'peach', hex: '#F8C3A0', en: 'peach', hi: 'आड़ू', neutral: false },
  { id: 'orange', hex: '#EF7A12', en: 'orange', hi: 'नारंगी', neutral: false },
  { id: 'saffron', hex: '#F59A2C', en: 'saffron', hi: 'केसरिया', neutral: false },
  { id: 'mustard', hex: '#D4A017', en: 'mustard', hi: 'सरसों', neutral: false },
  { id: 'yellow', hex: '#F7D82A', en: 'yellow', hi: 'पीला', neutral: false },
  { id: 'lemon', hex: '#F4EE8A', en: 'lemon', hi: 'नींबू पीला', neutral: false },
  { id: 'gold', hex: '#B8922E', en: 'gold', hi: 'सुनहरा', neutral: true }, // metallic: worn as a neutral with ethnic wear

  // Greens
  { id: 'lime', hex: '#9BC53D', en: 'lime green', hi: 'नींबू हरा', neutral: false },
  { id: 'parrot-green', hex: '#4FAF2E', en: 'parrot green', hi: 'तोता हरा', neutral: false },
  { id: 'mehendi', hex: '#7D8B3A', en: 'mehendi green', hi: 'मेहंदी हरा', neutral: false },
  { id: 'sage', hex: '#A3B18A', en: 'sage', hi: 'सेज हरा', neutral: false },
  { id: 'mint', hex: '#B2E3C8', en: 'mint', hi: 'पुदीना', neutral: false },
  { id: 'green', hex: '#2E7D32', en: 'green', hi: 'हरा', neutral: false },
  { id: 'emerald', hex: '#00876A', en: 'emerald', hi: 'पन्ना', neutral: false },
  { id: 'bottle-green', hex: '#0B4A36', en: 'bottle green', hi: 'बोतल हरा', neutral: false },

  // Blues
  { id: 'teal', hex: '#0F7C7C', en: 'teal', hi: 'टील', neutral: false },
  { id: 'turquoise', hex: '#38C6C0', en: 'turquoise', hi: 'फ़िरोज़ी', neutral: false },
  { id: 'peacock-blue', hex: '#0A6C88', en: 'peacock blue', hi: 'मोरपंखी', neutral: false },
  { id: 'sky-blue', hex: '#8CCBEA', en: 'sky blue', hi: 'आसमानी', neutral: false },
  { id: 'powder-blue', hex: '#BCD4E6', en: 'powder blue', hi: 'पाउडर ब्लू', neutral: false },
  { id: 'blue', hex: '#1E5BC6', en: 'blue', hi: 'नीला', neutral: false },
  { id: 'royal-blue', hex: '#3A5FD9', en: 'royal blue', hi: 'रॉयल ब्लू', neutral: false },
  { id: 'cobalt', hex: '#0047AB', en: 'cobalt', hi: 'कोबाल्ट', neutral: false },
  { id: 'indigo', hex: '#34397C', en: 'indigo', hi: 'नील', neutral: false },

  // Purples
  { id: 'lavender', hex: '#C3B1E1', en: 'lavender', hi: 'लैवेंडर', neutral: false },
  { id: 'lilac', hex: '#B79CC9', en: 'lilac', hi: 'बकाइन', neutral: false },
  { id: 'mauve', hex: '#A77C99', en: 'mauve', hi: 'मॉव', neutral: false },
  { id: 'purple', hex: '#6A1B9A', en: 'purple', hi: 'बैंगनी', neutral: false },
  { id: 'plum', hex: '#5E2750', en: 'plum', hi: 'जामुनी', neutral: false },
];

export interface PaletteEntry extends NamedColour {
  lab: Lab;
  /** The main shade plus any alternative shades. */
  anchors: Lab[];
}

export const PALETTE: readonly PaletteEntry[] = RAW.map((c) => ({
  ...c,
  lab: hexToLab(c.hex),
  anchors: [c.hex, ...(c.alt ?? [])].map(hexToLab),
}));

const BY_ID = new Map(PALETTE.map((c) => [c.id, c]));

export function colourById(id: string): PaletteEntry | undefined {
  return BY_ID.get(id);
}

/** Name a measured colour: the palette entry with the smallest CIEDE2000 difference. */
export function nearestColour(lab: Lab): PaletteEntry {
  let best = PALETTE[0]!;
  let bestD = Infinity;
  for (const c of PALETTE) {
    for (const anchor of c.anchors) {
      const d = deltaE2000(lab, anchor);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
  }
  return best;
}
