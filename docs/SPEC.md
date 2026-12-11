# Closet Zero: product brief

The original brief for the project, kept as the source of truth. The build plan that answers it is in [PLAN.md](PLAN.md), and the reasons behind each choice are in [../DECISIONS.md](../DECISIONS.md).

## Product in one line

Closet Zero turns photos of clothes I already own into ready-to-wear outfits that suit me, the weather, the occasion and current trends, and previews them on a photo of me, so I can decide tomorrow's outfit in under 60 seconds.

## Users

- Indian college students and young professionals (18-28) with 30-150 clothing items, mixing western wear and Indian ethnic wear.
- Devices: mid-range Android phones (4-6 GB RAM). Development laptop: 8 GB RAM, no GPU.

## Non-negotiable constraints

- **C1. Rs 0 running cost.** No paid APIs, servers, databases, domains or app-store fees. If a feature needs money, stop and propose a free alternative or mark it out of scope.
- **C2. Private by default.** All photos and data stay on the device (IndexedDB). Nothing leaves the device except an explicit try-on or optional AI call that the user triggers and is told about.
- **C3. Free forever and non-commercial:** no ads, paywall or affiliate links. (CatVTON is CC BY-NC-SA 4.0 and Open-Meteo's free API is non-commercial.)
- **C4. Works offline after first load (PWA),** except weather, try-on and optional AI text.
- **C5. Explainable:** every suggested outfit shows 2-3 short reasons, e.g. "navy + white: classic contrast", "light layers: 31 C today".
- **C6. Respectful:** never comment on weight or body size, never default to "slimming" advice, never alter body shape, skin tone or face in any image.

## Tech stack (all free)

- **App:** React + TypeScript + Vite as an installable PWA; Tailwind CSS; Zustand for state; Dexie.js over IndexedDB.
- **On-device AI:** Transformers.js with a CLIP-family image model for auto-tagging and embeddings (WebGPU, WASM fallback); MediaPipe Tasks Vision (Pose Landmarker for photo guidance and body proportions, Image Segmenter for person and clothing masks); an in-browser background-removal model for garment cutouts (check its licence; prefer permissive ones).
- **Colour:** k-means in CIELAB on the garment mask, mapped to ~60 named colours including Indian names (mustard, rani pink, bottle green, off-white).
- **Weather:** Open-Meteo forecast API, no key; cache for 3 hours; show the required attribution.
- **Try-on:** CatVTON through an existing public Hugging Face Space via @gradio/client. The user signs in with their own free Hugging Face account so the GPU quota is theirs. Design for about 3 try-ons per user per day: queue requests and cache results by outfit hash.
- **Optional AI text (bring your own key):** the user may paste their own Groq or Gemini key, stored only on device, for style chat and trend explanations. The app must work fully without it. Never send photos to any free tier that uses data for training.
- **3D (Phase 3 only):** three.js + react-three-fiber with a MakeHuman CC0 base body mesh and morph targets.
- **Hosting:** static build on Cloudflare Pages with a free subdomain. No backend.
- **Tests:** Vitest for the outfit engine, Playwright for the 3 core flows.

## Data model

- **Item:** id, photo, cutout (webp), category (top, bottom, dress, ethnic set, layer, footwear, accessory), subcategory (t-shirt, shirt, kurta, jeans, chinos, churidar, ...), colours[] (name, LAB, share %), pattern (solid, stripe, check, print, embroidery), warmth 1-5, formality 1-5, fit (slim, regular, relaxed, oversized), seasons[], tags[], embedding, status (clean, worn, laundry), wearCount, lastWorn, price (optional), addedAt.
- **Outfit:** id, itemIds[], score, reasons[], occasion, weatherSnapshot, source (engine, user, remix), rating (-1, 0, 1), wornOn[].
- **MeModel:** frontPhoto, threeQuarterPhoto, poseLandmarks, heightCm, derived proportions (shoulder:hip, torso:leg), fitPreferences, colourPreferences (chosen by the user, never inferred from skin), consentAt.
- **TrendPack:** version, month, region, trends[] of {id, name, palettes[], keyPieces[], silhouettes[], pairings[], avoid[], weight}.
- **Preferences:** styleGoals (minimal, streetwear, smart-casual, ethnic fusion, ...), neverTogether[] colour pairs, usualOccasions, city.

## Outfit engine: the heart of the app, never random

1. **Hard filters:** complete structure (top + bottom + footwear, or dress/ethnic set + footwear, plus optional layer and accessory); only clean items; warmth matches feels-like temperature; no suede or white canvas shoes when rain is forecast; formality within 1 step of the occasion.
2. **Score every valid combination.** 30 tops x 15 bottoms x 8 shoes = 3,600 combos, which is fine on a phone; switch to beam search above 20,000.

   `score = 0.30 colourHarmony + 0.20 styleCoherence + 0.15 occasionFit + 0.10 weatherFit + 0.10 trendMatch + 0.10 personalTaste + 0.05 freshness - penalties`

   - **colourHarmony:** neutrals plus at most one accent; complementary, analogous and monochrome rules in LCh; enough lightness contrast between top and bottom; at most one bold pattern.
   - **styleCoherence:** mean pairwise cosine similarity of item embeddings, weighted toward the user's style goals.
   - **personalTaste:** a small on-device logistic regression trained on likes, dislikes and "wore it" (starts neutral at 0.5).
   - **trendMatch:** overlap with the active TrendPack.
   - **freshness:** favours items not worn in 7+ days.
   - **penalties:** same full outfit within 14 days, two statement pieces, any neverTogether pair.
3. **Diversity:** return the top 5 using Maximal Marginal Relevance so they are not near-duplicates.
4. **Reasons:** build 2-3 reason chips from the rules that fired. No LLM needed.
5. **Learning:** thumbs up/down, "wore it" and single-item swaps update personalTaste.

Write unit tests for every rule against a 40-item fixture closet.

## Phase 1: MVP (about 3-4 weeks)

1. **Onboarding in under 3 minutes:** style goals, city, usual occasions, colours I love or avoid, privacy explainer.
2. **Fast adding:** batch camera or gallery; automatic background removal and tags with confidence; one-screen edit. Goal: 10 items in 5 minutes.
3. **Closet grid** with filters (category, colour, occasion, status), laundry toggle, wear count.
4. **Tomorrow planner:** at a chosen time (default 9 pm) show 3 outfits for tomorrow from the forecast and the chosen occasion; "Lock it" pins one for the morning.
5. **Outfit builder:** tap items to build my own; live score and reasons; save.
6. **Feedback:** like, dislike, wore it, and "swap one item" (same outfit, different shoes).
7. **Backup:** export and import a zip (JSON + images).

**Done when:** 5 valid, non-duplicate outfits for the 40-item fixture in under 500 ms on a mid-range phone; works offline; no network calls except weather.

## Phase 2: Me-Model and try-on

1. **Me-Model capture:** guided in-app camera only (no gallery upload, so it is always the user's own body). Two full-body photos (front and three-quarter) in fitted neutral clothes. MediaPipe checks framing, light and pose live. Consent screen first; delete any time.
2. **Photo try-on:** pick an outfit and CatVTON renders it on the Me-Model photo (top and bottom as separate passes). Label it "preview, not exact fit". Show a quota meter.
3. **Instant preview, unlimited and offline:** garment cutouts warped onto the pose landmarks over the Me-Model photo, so there is always a preview when try-ons run out.
4. **"Will it go?" checker:** photograph or upload one new piece (in a shop, from a friend) and get the top 5 matches in my closet with scores, reasons, an optional try-on, and "unlocks N new outfits". This answers "should I buy this?".
5. **Anchor remix:** pick one item and get 5 looks built around it (college, date, festival, interview, weekend).

## Phase 3: creative extras

1. **3D body twin:** MakeHuman CC0 body shaped from my height and Me-Model proportions; rotate 360 degrees; shows where hems fall (kurta length, cropped vs regular). Labelled as a proportion model, not a photo.
2. **Closet gaps:** compute which single missing item would unlock the most new high-scoring outfits, e.g. "white sneakers add 23 outfits".
3. **Packing mode:** trip length, forecast and occasions in; the smallest capsule that covers every day out.
4. **Festival and wedding mode:** ethnic and fusion rules (kurta + churidar + mojari, Nehru jacket layering, stole and dupatta colours) tied to an Indian festival calendar.
5. **Weekly style recap card:** items worn, most-worn colour, forgotten items to bring back, cost per wear if prices were entered.
6. **Friend poll:** share 2 outfit cards through the Web Share API (WhatsApp) for a quick vote. No backend.
7. **Trend updates:** fetch a static trends.json from the GitHub repo monthly; show "trending this month" badges on matching outfits.

## Safety, privacy and law

- Me-Model and try-on only for the device owner: camera capture with a turn-left, turn-right prompt.
- No try-on for innerwear or swimwear categories. Run an on-device NSFW classifier on every try-on result and discard anything flagged.
- Follow India's DPDP Act 2023 basics: consent per purpose, a "delete everything" button, no data sale, no third-party trackers.
- About screen with every attribution and model licence.

## Design direction

Clean, fast, thumb-first, light and dark themes. The outfit card is the hero: large cutouts arranged as a flat-lay, the score as a small ring, 2-3 reason chips. English and Hindi strings from day one. Contrast that passes WCAG AA and tap targets of at least 44 px.

## Ways of working

- Build in small vertical slices. After each slice, give 3 steps to test it.
- Ask before adding any dependency over 5 MB or any new network call.
- If anything conflicts with C1-C6, stop and say so. Never silently add a paid service.
- Keep DECISIONS.md (why each choice) and a README with setup steps and licences.

## Success metrics

- Picking tomorrow's outfit takes under 60 seconds.
- At least 5 of 10 test users still open the app in week 3.
- At least 70% of suggested outfits are rated "would wear".
