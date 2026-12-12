import type { TrendPack } from '../types/domain';

/**
 * Starter TrendPack, written by hand for December in North India (wedding and
 * winter season). It is an editorial starting point, not scraped or live data.
 * Phase 3 replaces it with a monthly trends.json fetched from the repo.
 */
export const STARTER_TRENDS: TrendPack = {
  version: 1,
  month: '2026-12',
  region: 'IN-north',
  trends: [
    {
      id: 'indo-western',
      name: { en: 'Indo-western fusion', hi: 'इंडो-वेस्टर्न फ़्यूज़न' },
      palettes: [['off-white', 'gold'], ['bottle-green', 'cream'], ['indigo', 'white'], ['rani-pink', 'denim']],
      keyPieces: ['kurta', 'shortKurti', 'nehruJacket'],
      silhouettes: ['relaxed', 'regular'],
      pairings: [['kurta', 'jeans'], ['shortKurti', 'jeans'], ['nehruJacket', 'shirt'], ['kurta', 'chinos'], ['kurta', 'sneakers']],
      avoid: [],
      weight: 0.9,
    },
    {
      id: 'jewel-tones',
      name: { en: 'Jewel tones for wedding season', hi: 'शादी के मौसम के गहरे रंग' },
      palettes: [['emerald', 'gold'], ['wine', 'gold'], ['peacock-blue', 'gold'], ['rani-pink', 'gold'], ['maroon', 'gold'], ['bottle-green', 'off-white']],
      keyPieces: ['nehruJacket', 'anarkali', 'lehenga', 'saree', 'sherwani', 'kurtaSet'],
      silhouettes: [],
      pairings: [['kurta', 'nehruJacket'], ['kurtaSet', 'mojari']],
      avoid: [],
      weight: 0.8,
    },
    {
      id: 'earthy-neutrals',
      name: { en: 'Earthy neutrals', hi: 'मिट्टी के रंग' },
      palettes: [['beige', 'olive', 'brown'], ['rust', 'cream', 'tan'], ['khaki', 'off-white', 'dark-brown'], ['olive', 'white']],
      keyPieces: ['overshirt', 'cargo', 'chinos'],
      silhouettes: ['relaxed'],
      pairings: [['overshirt', 'tshirt'], ['cargo', 'tshirt']],
      avoid: [],
      weight: 0.75,
    },
    {
      id: 'relaxed-tailoring',
      name: { en: 'Relaxed tailoring', hi: 'ढीली टेलरिंग' },
      palettes: [['grey', 'white'], ['navy', 'light-grey'], ['camel', 'off-white'], ['charcoal', 'white']],
      keyPieces: ['blazer', 'trousers', 'loafers'],
      silhouettes: ['relaxed', 'oversized'],
      pairings: [['blazer', 'tshirt'], ['blazer', 'jeans']],
      avoid: [],
      weight: 0.6,
    },
    {
      id: 'clean-sneakers',
      name: { en: 'Clean white sneakers', hi: 'साफ़ सफ़ेद स्नीकर्स' },
      palettes: [['white', 'light-denim'], ['white', 'navy'], ['white', 'beige']],
      keyPieces: ['sneakers'],
      silhouettes: [],
      pairings: [['sneakers', 'chinos'], ['sneakers', 'kurta']],
      avoid: [],
      weight: 0.5,
    },
  ],
};
