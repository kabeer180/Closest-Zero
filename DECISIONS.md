# Decisions

Why each choice was made, in 1-2 lines. **Accepted** decisions come from the brief ([docs/SPEC.md](docs/SPEC.md)), were approved, or were made while building Phase 1. **Needs approval** ones wait for the owner, because they add a large download or a new network call.

## Architecture

**D-001. Static PWA, no backend.** Accepted.
A static site on Cloudflare Pages or GitHub Pages costs Rs 0 (C1), and with no server there is nowhere for user data to leak to (C2).

**D-002. React + TypeScript + Vite, Tailwind, Zustand, Dexie.** Accepted.
All free and widely used. TypeScript catches data-model mistakes at compile time, and Dexie gives a simple, typed API over IndexedDB.

**D-003. The outfit engine is pure TypeScript with no React or browser APIs.** Accepted.
It is unit-tested in Node (`src/engine/*.test.ts`), runs in a Web Worker so the UI never freezes, and can be explained line by line.

**D-004. ML is optional for the engine.** Accepted.
Models would only add tags and embeddings. Phase 1 runs entirely on tags set by hand plus on-device colour maths, so it works on slow phones and networks.

**D-025. Hash routing (`#/closet`).** Accepted.
Works on any static host with no server rewrite rules, including GitHub Pages in a sub-folder (`BASE_PATH`).

**D-026. A Content-Security-Policy is the code-level privacy proof.** Accepted.
Production builds only allow network requests to the app itself and `api.open-meteo.com`. An end-to-end test checks that a request to any other host is blocked. Dev mode has no CSP because Vite's hot reload needs inline scripts.

## Outfit engine

**D-005. Two-stage search: score base outfits first, then add a layer and accessory to the best 60.** Accepted.
Adding layers to every combination multiplies the work. Below 18 °C feels-like a layer is required, so layers join stage 1. Beam search (best 80 top-bottom pairs) takes over above 20,000 base outfits; a test covers a 60 × 40 × 25 closet.

**D-006. Score item pairs once, up front.** Accepted.
A pair-similarity table (Float32Array, n × n) makes scoring an outfit a few lookups instead of repeated maths.

**D-007. Each rule is a pure function returning a score and reason candidates.** Accepted.
Reason chips are the strongest reason from each of the 3 components that added the most, so the explanation always matches the maths (C5) and no LLM is needed.

**D-008. personalTaste is logistic regression with weights starting at 0.** Accepted.
sigmoid(0) = 0.5 gives the neutral start the brief asks for. 12 readable features, centred at 0.5, plus a small per-item bias; one SGD step per feedback event.

**D-032. Feedback strength: "wore it" 1.5, like or dislike 1, swaps 0.6.** Accepted.
Actually wearing an outfit is the strongest signal; swapping one item says less about the whole outfit.

**D-009. Near-duplicate = sharing 2 or more core items, or the same one-piece; MMR (λ = 0.7) picks the top 5.** Accepted.
A clear, testable definition of "non-duplicate". The 5 are then shown best-first.

**D-010. No randomness in the engine.** Accepted.
The same closet on the same day gives the same suggestions, so tests are repeatable and bugs can be reproduced. k-means uses a seeded generator for the same reason.

**D-011. Colour: k-means++ (k = 4) in CIELAB, named by nearest CIEDE2000 match among ~59 colours.** Accepted.
CIELAB distances match how people see colour difference; CIEDE2000 is checked against the published reference pairs (Sharma et al. 2005). The palette has Indian names such as rani pink, mustard, bottle green and peacock blue.

**D-027. Rules added while checking real suggestions.** Accepted.
Being over-dressed counts half as much as being under-dressed. Gold is treated as a metallic neutral. Churidar and salwar only go with kurtas. A Nehru jacket goes over kurtas or shirts; only ethnic layers, cardigans or shrugs go over a saree or lehenga; only outerwear goes over a sweater. Loud prints and embroidery are not suggested for interviews. Woollen accessories are dropped in hot weather.

**D-024. Hand-made 8-number style vectors instead of CLIP embeddings.** Accepted.
Each type has a vector over [formal, ethnic, sporty, minimal, street, festive, relaxed, classic]. Style coherence and goal fit use these; an embedding is used instead if one exists later.

**D-031. The planner re-runs only when the closet, occasion, forecast or preferences change.** Accepted.
Not on likes, so cards don't jump around under your finger. The learning shows up the next time suggestions are made.

## Data

**D-012. Add `material?` to Item.** Accepted.
The rain rule ("no suede or white canvas shoes") needs it.

**D-013. New tables: dayPlans, feedback, weather, kv (prefs, taste model, stats).** Accepted.
Locking an outfit, training personalTaste and the 3-hour weather cache each need somewhere to live. Photos are in their own `images` table, so listing the closet stays fast.

**D-014. Store photos as WebP (1024 px photo, 768 px cutout, 256 px thumbnail) and call `navigator.storage.persist()`.** Accepted.
Roughly 100-300 KB per item, so 150 items fit easily, but only if the browser is told not to clear it when space runs low.

**D-028. "Wore it" marks tops, dresses and sets as worn; bottoms, layers, shoes and accessories stay clean.** Accepted.
That's how most people wash clothes. "Laundry done" in the closet marks everything clean again.

**D-029. The sample closet is drawn as SVG.** Accepted.
No stock photos means no licences and no downloads, and new users can try the planner in 10 seconds.

**D-030. A new photo's type defaults to the type used last.** Accepted.
Without an image model there is no honest automatic guess, and people usually add several of one type in a row. `tagConfidence.category = 0` is stored so S11 can fill it in later.

## Privacy and cost

**D-015. Evening reminder via a calendar `.ics` event, not push notifications.** Accepted.
Timed web notifications need a push server, which breaks C1. The phone's calendar notifies for free, offline. A Google Calendar link is offered too; the screen says Google sees only the title and time.

**D-016. Bundle ~140 Indian cities instead of calling a geocoding API.** Accepted.
Removes a network call, so the weather request is the only thing that leaves the phone. "Use my location" snaps GPS to the nearest listed city on the phone; the exact position is never stored or sent.

**D-023. Phase 1 background removal is plain image maths, not ML.** Accepted.
It reads the border colour and flood-fills the background, then keeps the largest shape. It needs no download and works offline, but only on a plain background (bed, floor, wall); on a busy one it keeps the full photo and says so.

**D-017. Download models once from huggingface.co and cache them.** Needs approval.
For S11 (better cutouts, automatic tags). Cloudflare Pages won't host files over 25 MiB. Only the model file is downloaded; no user data is sent.

**D-018. ML background removal with U²-Netp (Apache-2.0).** Needs approval (with D-017).
`@imgly/background-removal` is AGPL-3.0 and BRIA RMBG is non-commercial only. U²-Netp is permissive and small.

**D-019. No analytics; success metrics from a local "Tester stats" screen.** Accepted.
Third-party trackers break C2 and the DPDP Act basics. Testers share their numbers by choice, with the Share button.

**D-020. System fonts only.** Accepted.
Android already ships Noto Sans Devanagari for Hindi, so no Google Fonts request is needed.

**D-033. MIT licence for the code.** Accepted.
Lets others learn from and reuse the code. The app itself stays free, with no ads, paywall or affiliate links (C3).

## Small dependencies

**D-021. wouter for routing, fflate for zip, vite-plugin-pwa for offline.** Accepted.
Each is small and permissively licensed. wouter is about 2 KB, against roughly 10× that for react-router.

**D-022. A tiny typed `t()` for English and Hindi instead of i18next.** Accepted.
The build fails if a Hindi string is missing, and it adds almost nothing to the bundle. The Hindi was written for this app and should be checked by a native speaker.

## Testing

**D-034. End-to-end tests run on the production build in a phone-sized Chromium, with the forecast mocked.** Accepted.
The service worker and the CSP only exist in production builds. The forecast is faked so tests don't depend on the network or tomorrow's weather.
