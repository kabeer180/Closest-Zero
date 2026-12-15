# Closet Zero: build plan

This plan answers the brief in [SPEC.md](SPEC.md). Phase 1 is built (see section 7); Phase 2 is built except the CatVTON try-on (section 8). Every choice and its status is in [../DECISIONS.md](../DECISIONS.md).

## 1. The plan in short

- **A static React PWA with no server.** All data lives in the phone's IndexedDB, and all logic runs in the browser.
- **The outfit engine is plain TypeScript with no React or browser APIs in it.** That means it can be unit-tested in Node and run in a Web Worker so the screen never freezes. It can also be explained line by line in an interview.
- **On-device ML only adds tags and embeddings.** If the models are never downloaded, the engine still works from tags set by hand.
- **Build order:** Phase 1 is the closet, engine, tomorrow planner, feedback and backup, in 14 small slices. Each slice ends with 3 steps to test it. Phases 2 and 3 come after.

## 2. Clashes with the constraints, and the proposed fixes

1. **The 9 pm reminder needs a server (C1).** A web app can't show a notification at a set time without a push server. The API that would have allowed it (Notification Triggers) was dropped.
   - **Proposed:** an "Add 9 pm reminder to my calendar" button that creates a repeating `.ics` calendar event linking to the app. Free, works offline, and the calendar app does the notifying.
   - The app also opens straight to Tomorrow after 6 pm.
2. **Downloading AI models counts as a network call.** The CLIP model is about 90 MB even compressed, and Cloudflare Pages won't host any file over 25 MiB.
   - **Proposed:** download the models once from huggingface.co and cache them. Only the model file comes down; no photos or data go up.
   - Approved by the owner and built in S11 (D-017). Everything else works without models.
3. **Background-removal licences.** `@imgly/background-removal` is AGPL-3.0, and BRIA RMBG is non-commercial only.
   - **Proposed:** U²-Netp (Apache-2.0, about 5 MB), which does well on clothes against a plain background. BiRefNet-lite (MIT) is better but much bigger, so it could be an optional "HQ" download.
   - Built in S11: U²-Netp is 4.4 MB and ships with the app (D-018).
4. **The rain rule needs a material.** "No suede or white canvas shoes in rain" can't work because Item has no material field.
   - **Proposed:** add `material?`: cotton, denim, linen, wool, silk, leather, suede, canvas or synthetic.
5. **Looking up a city is an extra call.** Turning "Delhi" into coordinates normally needs a geocoding service.
   - **Proposed:** bundle about 500 Indian cities (around 25 KB), with GPS as an option. The weather request is then the only thing that leaves the phone.
6. **Success metrics without trackers (C2, DPDP).** With no analytics, week-3 use and the "would wear" rate come from a local "Tester stats" screen. Testers export it and send it themselves.
7. **Phase 2 heads-up.** The public CatVTON Space is run by its authors, so a try-on sends the Me-Model photo to their server, and we can't check what they log. The consent screen will say exactly that. Hosting your own ZeroGPU Space needs a paid PRO account, so self-hosting isn't free.

## 3. Additions to the data model

- **Item gets** `material?`, a `thumb` (256 px) and `tagConfidence`.
- **New tables:**
  - `DayPlan`: which outfit is locked for which date.
  - `FeedbackEvent`: the training data for personalTaste.
  - `WeatherCache`: the 3-hour forecast cache.
  - `Settings`: app settings.
- **Photos** are stored as WebP, at most 1024 px. The app calls `navigator.storage.persist()` so Android keeps the data permanently. 150 items at about 300 KB each is roughly 45 MB, which IndexedDB handles easily, but only if the browser doesn't clear it to free space.

## 4. Key engine decisions

- **Two-stage search.** First, every complete base outfit is scored: top + bottom + shoes, or dress/ethnic set + shoes. Then a layer and accessory are added only to the best 50 or so.
  - Why: adding layers to every combination turns 3,600 into 25,000+. Adding them afterwards keeps normal closets fast without beam search. Beam search takes over above 20,000 base outfits.
  - A layer becomes part of the base outfit when the feels-like temperature is below 18 °C.
- **Item pairs are scored once, up front.** Colour harmony and embedding similarity are computed for every pair: 150 × 150 = 22,500 pairs. Scoring an outfit is then a few lookups.
- **Each rule is a pure function** that returns `{score, reasonKey}`. Reason chips come from the 2–3 rules that added the most to the score, so the explanations are exact and need no LLM.
- **personalTaste is a logistic regression whose weights start at 0**, so sigmoid(0) = 0.5, the neutral starting value. It learns from every like, dislike, "wore it" and swap.
- **Two outfits are near-duplicates if they share 2 or more core items.** MMR picks 5 that are both good and different from each other.
- **The engine has no randomness.** The same closet on the same day gives the same suggestions, so tests give the same result every run.
- **Colour:** k-means with k = 4 in CIELAB on about 4,000 garment pixels. Each cluster is named after the closest of about 60 named colours, measured with CIEDE2000.

## 5. Small dependencies, beyond the brief's stack

| Choice | Why |
|---|---|
| **wouter** (router, ~2 KB) | All we need is tab navigation; react-router is about 10× bigger. |
| **fflate** (zip, MIT) | Faster and smaller than JSZip for backups. |
| **vite-plugin-pwa** | Generates the offline service worker. |
| A small typed `t()` with `en.ts` and `hi.ts` | Not i18next. The build fails if a Hindi string is missing. Hindi needs review by a native speaker. |
| System fonts | Android already ships Noto Sans Devanagari, so there's no Google Fonts call. |

## 6. Folder structure (as built)

```
Closest-Zero/
├─ public/icons/           app icon (SVG) and the PNGs made from it (npm run icons)
├─ public/models/          U²-Netp cut-out model (4.4 MB) and its Apache-2.0 licence
├─ scripts/
│  ├─ make-icons.mjs       renders the PNG icons with Playwright's Chromium
│  └─ make-clip-labels.mjs pre-computes CLIP text embeddings for every type and pattern
├─ src/
│  ├─ app/                 shell: routes, theme, tab bar, toast, offline banner
│  ├─ features/            one folder per screen
│  │  ├─ onboarding/
│  │  ├─ add/              photo -> cutout -> colours -> one-screen editor
│  │  ├─ closet/           grid, filters, laundry, item editor
│  │  ├─ planner/          tomorrow: weather, 3 outfits, lock, swap, wore it
│  │  ├─ builder/          build an outfit with a live score
│  │  └─ me/               settings, backup, reminder, privacy, about, tester stats
│  ├─ components/          OutfitCard, ScoreRing, ItemFields, CityPicker, ColourGrid…
│  ├─ engine/              pure TS: filters, search, mmr, reasons, taste, worker
│  │  └─ rules/            one file per scoring rule
│  ├─ colour/              lab, deltaE, kmeans, named palette, extraction
│  ├─ imaging/             background removal, photo pipeline, sample SVGs
│  ├─ ml/                  optional on-device AI: model registry, hash-checked download,
│  │                       U²-Net and CLIP pre/post-processing, worker, label table
│  ├─ services/            weather, backup, calendar reminder, engine input
│  ├─ db/                  Dexie schema + the only module that writes (repo.ts)
│  ├─ store/               Zustand: settings (language, theme), UI state
│  ├─ i18n/                en.ts, hi.ts, t()
│  ├─ data/                catalogue, occasions, trends, Indian cities, 40-item sample closet
│  ├─ hooks/               live IndexedDB queries, weather, online status
│  ├─ lib/                 dates, slots, install prompt, byte formatting
│  └─ types/               Item, Outfit, Preferences, TrendPack…
├─ tests/e2e/              Playwright: the core flows, offline, CSP, smart features
├─ docs/                   SPEC.md, PLAN.md
├─ DECISIONS.md
├─ README.md
└─ LICENSE
```

Unit tests sit next to the code they check (for example `src/engine/rules.test.ts`). The 40-item closet lives in `src/data/closet40.ts` because it is both a test fixture and the in-app sample closet.

## 7. Phase 1 slices

| # | Slice | Status |
|---|---|---|
| S0 | Scaffold: Vite + React + TS, Tailwind with light/dark themes, PWA, Dexie, Zustand, English/Hindi, Vitest + Playwright | Done |
| S1 | Colour science: LAB/LCh, CIEDE2000, ~59 named colours, k-means | Done (unit tests) |
| S2 | Engine rules: hard filters, the 7 scores and the penalties, plus the 40-item closet | Done (one test per rule) |
| S3 | Engine search: two-stage search, MMR, reason chips, Web Worker | Done: 3 outfits on screen in ~0.4 s with the CPU slowed 4×; engine 3-30 ms |
| S4 | Onboarding with the privacy explainer | Done (6 short steps, all skippable) |
| S5 | Add items: camera or gallery batch, resize, background removal, colour extraction, one-screen edit | Done (background removal without ML, see D-023) |
| S6 | Closet grid: filters, laundry toggle, wear count, cost per wear | Done |
| S7 | Weather: Open-Meteo, bundled city list, 3-hour cache, attribution, offline fallback | Done |
| S8 | Tomorrow planner, outfit card, Lock it, calendar reminder | Done |
| S9 | Feedback: like, dislike, wore it, swap one item; personalTaste learns | Done |
| S10 | Outfit builder with live score and reasons | Done |
| S11 | On-device ML: background removal model, CLIP tags with confidence | Done, opt-in in Me (D-017, D-018, D-035 to D-037). Type: 67% right, 89% in top 3, on held-out catalogue photos |
| S12 | Backup: zip export and import; delete everything | Done |
| S13 | Ship: About and licences, offline check, Playwright flows, 44 px tap targets | Done. Pushes to `main` deploy to GitHub Pages once Pages is switched on in the repo settings |

**Testing note:** weather is tested with a fake forecast, and the recognition model is tested from a local copy (D-038). The real Hugging Face download was checked once by hand in Chromium. Check both live on a phone after deploying.

## 8. Phase 2 slices

| # | Item from the brief | Status |
|---|---|---|
| P2-5 | Anchor remix: one item, 5 looks (college, date, festival, interview, weekend) | Done. Closet → tap an item → "Looks around this item" (D-039, D-040, D-043) |
| P2-4 | "Will it go?" checker: top 5 outfits with scores and reasons, "unlocks N new outfits", "you already own something like it" | Done, without the optional try-on. Build → "Will it go?" (D-041, D-042) |
| P2-1 | Me-Model capture with MediaPipe pose checks | Done. Me → Me-Model: front photo, then a turn to the left, taken by themselves when you hold still (D-044, D-045, D-046) |
| P2-3 | Instant offline preview on pose landmarks | Done. "On me" on any outfit card once you have a Me-Model (D-047, D-049) |
| P2-2 | Photo try-on with CatVTON | Not built: the photo would go to a third-party Hugging Face Space whose logging and training use we can't check (D-048) |

## 9. Phase 3 slices

| # | Item from the brief | Status |
|---|---|---|
| P3-2 | Closet gaps: the one item that unlocks the most new outfits | Done. Build → "Closet gaps" (D-050, D-051, D-052) |
| P3-6 | Friend poll: share 2 outfits through the Web Share API, no backend | Done. Tomorrow → "Ask friends: A or B?" (D-053) |

## 10. Still open

- Deploy: pushes to the repo's default branch publish to GitHub Pages. To publish from `main` instead, set the default branch to `main` in the repo settings (the build can't change repo settings).
- Try the Me-Model on a real phone: the capture was tested with Chromium's fake camera and one sample photo, so the pose thresholds (D-046) may need tuning for different bodies, clothes and light.
- Try "Ask friends" on a real Android phone: the share sheet was tested with a stand-in, because desktop Chromium has none.
- Measure recognition on real phone photos (the 67% figure is from catalogue photos), and time the smart features on a mid-range Android phone.
- Have a native speaker review the Hindi strings in `src/i18n/hi.ts`.
- The GitHub repo is named "Closest-Zero"; the app is called "Closet Zero". Rename the repo if the extra "s" was a typo.
