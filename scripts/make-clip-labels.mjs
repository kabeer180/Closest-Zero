// Builds src/ml/clipLabels.json: one CLIP text embedding per clothing type
// and pattern, so the phone only needs CLIP's image half (the text half and
// its tokenizer never ship). Run once after changing the prompts:
//   npm i --no-save @huggingface/transformers && node scripts/make-clip-labels.mjs
import { AutoTokenizer, CLIPTextModelWithProjection } from '@huggingface/transformers';
import { writeFileSync } from 'node:fs';

export const MODEL = 'Xenova/clip-vit-base-patch32';
export const REVISION = '6b7c523703ae26e39be4b03774966f8571c7f523';

// Prompt ensembling (as in the CLIP paper): each label is the average of
// several phrasings, which is more robust than a single sentence.
const TEMPLATES = ['a photo of {}.', 'a product photo of {}.', 'a photo of {} laid flat on a bed.'];

export const TYPES = {
  tshirt: ['a plain t-shirt', 'a crew neck t-shirt'],
  graphicTee: ['a graphic t-shirt with a printed design', 'a t-shirt with a big logo print'],
  polo: ['a polo t-shirt', 'a short sleeve pique polo t-shirt'],
  shirt: ['a shirt', 'a casual button-down shirt', 'a checked shirt'],
  formalShirt: ['a formal office shirt', 'a plain formal dress shirt'],
  blouse: ["a women's blouse", "a women's top"],
  cropTop: ['a crop top'],
  tankTop: ['a sleeveless tank top'],
  sweater: ['a knitted sweater', 'a wool jumper'],
  sweatshirt: ['a sweatshirt', 'a crewneck sweatshirt'],
  kurta: ['a long Indian kurta', 'a kurta'],
  shortKurti: ['a short kurti', 'a short Indian kurti tunic'],
  jeans: ['a pair of jeans', 'blue denim jeans', 'faded denim jeans'],
  chinos: ['a pair of chinos', 'chino pants'],
  trousers: ['a pair of trousers', 'a pair of pants', 'formal trousers'],
  shorts: ['a pair of shorts'],
  joggers: ['track pants', 'jogger track pants with elastic cuffs', 'sweatpants'],
  cargo: ['utility cargo pants with many pockets'],
  skirt: ['a skirt', 'a short skirt', 'a long flared skirt'],
  palazzo: ['wide-leg palazzo pants'],
  churidar: ['a churidar', 'tight Indian churidar leggings'],
  salwar: ['a salwar', 'loose Indian salwar pants'],
  casualDress: ['a casual dress', 'a summer dress'],
  maxiDress: ['a long maxi dress'],
  partyDress: ['a party dress', 'an evening cocktail dress'],
  jumpsuit: ['a jumpsuit'],
  kurtaSet: ['a kurta with matching trousers', 'a kurta and churidar set', 'a salwar kameez suit'],
  anarkali: ['an anarkali suit', 'a long anarkali gown with churidar'],
  saree: ['a saree', 'a woman wearing a draped saree', 'a folded silk saree'],
  lehenga: ['a lehenga choli', 'a bridal lehenga skirt'],
  sherwani: ['a sherwani', "a long Indian groom's coat"],
  denimJacket: ['a denim jacket'],
  bomber: ['a bomber jacket'],
  hoodie: ['a hoodie', 'a hooded sweatshirt'],
  cardigan: ['a cardigan', 'a button-front knitted cardigan'],
  overshirt: ['an overshirt', 'a shirt jacket'],
  blazer: ['a blazer', 'a suit jacket'],
  nehruJacket: ['a Nehru jacket', 'a sleeveless Indian Nehru vest jacket'],
  shawl: ['a shawl', 'a woollen pashmina shawl'],
  puffer: ['a puffer jacket', 'a quilted winter jacket'],
  coat: ['a long overcoat', 'a winter coat'],
  shrug: ['a shrug', 'a cropped open shrug'],
  sneakers: ['a pair of sneakers', 'casual lace-up sneakers'],
  canvasShoes: ['a pair of canvas shoes', 'canvas sneakers'],
  sportsShoes: ['a pair of running shoes', 'sports shoes'],
  loafers: ['a pair of loafers', 'casual slip-on loafers'],
  formalShoes: ['black leather formal oxford shoes', 'formal derby shoes'],
  boots: ['a pair of boots', 'ankle boots'],
  sandals: ['a pair of sandals with straps'],
  slides: ['a pair of rubber flip-flops with a thong strap', 'hawai chappals', 'a pair of slides'],
  kolhapuri: ['kolhapuri chappals', 'Indian leather sandals'],
  mojari: ['mojari juttis', 'embroidered Indian juttis'],
  heels: ['a pair of high heels', "women's heeled shoes", 'stiletto heels'],
  flats: ["a pair of women's ballet flats", 'flat bellies shoes'],
  watch: ['a wrist watch with a dial'],
  belt: ['a leather belt with a metal buckle', 'a rolled-up belt'],
  cap: ['a baseball cap'],
  sunglasses: ['a pair of sunglasses'],
  bag: ['a handbag', 'a backpack'],
  dupatta: ['a dupatta', 'a long thin Indian dupatta with a border'],
  stole: ['a stole', 'a scarf', 'a printed scarf'],
  jewellery: ['jewellery', 'earrings and a necklace'],
};

export const PATTERNS = {
  solid: ['a plain solid colour garment'],
  stripe: ['a striped garment'],
  check: ['a checked plaid garment'],
  print: ['a garment with a printed pattern', 'a floral print garment'],
  embroidery: ['a garment with embroidery', 'an embroidered garment'],
};

async function main(outFile) {
  const tokenizer = await AutoTokenizer.from_pretrained(MODEL, { revision: REVISION });
  const model = await CLIPTextModelWithProjection.from_pretrained(MODEL, { revision: REVISION, dtype: 'q8' });
  const embed = async (phrases) => {
    const texts = phrases.flatMap((p) => TEMPLATES.map((t) => t.replace('{}', p)));
    const inputs = tokenizer(texts, { padding: true, truncation: true });
    const { text_embeds } = await model(inputs);
    const [n, d] = text_embeds.dims;
    const sum = new Float32Array(d);
    for (let i = 0; i < n; i++) {
      const row = text_embeds.data.slice(i * d, (i + 1) * d);
      const norm = Math.hypot(...row);
      for (let j = 0; j < d; j++) sum[j] += row[j] / norm;
    }
    const norm = Math.hypot(...sum);
    return sum.map((x) => x / norm);
  };
  const pack = async (table) => {
    const ids = Object.keys(table);
    const all = new Float32Array(ids.length * 512);
    for (const [i, id] of ids.entries()) all.set(await embed(table[id]), i * 512);
    return { ids, embeddings: Buffer.from(all.buffer).toString('base64') };
  };
  const out = { model: MODEL, revision: REVISION, dim: 512, types: await pack(TYPES), patterns: await pack(PATTERNS) };
  writeFileSync(outFile, JSON.stringify(out));
  console.log('wrote', outFile, out.types.ids.length, 'types,', out.patterns.ids.length, 'patterns');
}

if (import.meta.url === `file://${process.argv[1]}`) await main(process.argv[2] ?? new URL('../src/ml/clipLabels.json', import.meta.url).pathname);
