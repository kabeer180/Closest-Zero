# Decisions

Why each choice was made, in 1-2 lines. **Accepted** decisions come from the brief ([docs/SPEC.md](docs/SPEC.md)) or were approved. **Proposed** ones are waiting for the owner's "go" (see [docs/PLAN.md](docs/PLAN.md)).

## Architecture

**D-001. Static PWA, no backend.** Accepted.
A static site on Cloudflare Pages costs Rs 0 (C1), and with no server there is nowhere for user data to leak to (C2).

**D-002. React + TypeScript + Vite, Tailwind, Zustand, Dexie.** Accepted.
All free and widely used. TypeScript catches data-model mistakes at compile time, and Dexie gives a simple, typed API over IndexedDB.

**D-003. The outfit engine is pure TypeScript with no React or browser APIs.** Proposed.
It can be unit-tested in Node, run in a Web Worker so the UI never freezes, and explained line by line.

**D-004. ML is optional for the engine.** Proposed.
Models only add tags and embeddings. If they are never downloaded, the engine runs on tags set by hand, so the app still works on slow phones and networks.

## Outfit engine

**D-005. Two-stage search: score base outfits first, then add a layer and accessory to the best ~50.** Proposed.
Adding layers to every combination multiplies 3,600 to 25,000+. Adding them afterwards stays fast without beam search for normal closets. Beam search takes over above 20,000 base outfits.

**D-006. Score item pairs once, up front.** Proposed.
150 items make 22,500 pairs, which is cheap. Scoring an outfit then becomes a few table lookups instead of repeated colour maths.

**D-007. Each rule is a pure function returning `{score, reasonKey}`.** Proposed.
Reason chips are taken from the rules that added the most to the score, so the explanation always matches the maths (C5) and no LLM is needed.

**D-008. personalTaste is logistic regression with weights starting at 0.** Proposed.
sigmoid(0) = 0.5 gives the neutral start the brief asks for. It's small, trains on the phone, and each weight can be read and explained.

**D-009. Near-duplicate = sharing 2 or more core items; MMR picks the top 5.** Proposed.
A clear, testable definition of "non-duplicate" for the Phase 1 done criteria.

**D-010. No randomness in the engine.** Proposed.
The same closet on the same day gives the same suggestions, so tests are repeatable and bugs can be reproduced.

**D-011. Colour: k-means (k = 4) in CIELAB, named by nearest CIEDE2000 match among ~60 colours.** Proposed.
CIELAB distances match how people see colour difference, and CIEDE2000 is the standard formula for "how different do these two colours look".

## Data

**D-012. Add `material?` to Item.** Proposed.
The rain rule ("no suede or white canvas shoes") can't work without it.

**D-013. New tables: DayPlan, FeedbackEvent, WeatherCache, Settings.** Proposed.
Locking an outfit, training personalTaste and the 3-hour weather cache each need somewhere to live.

**D-014. Store photos as WebP (max 1024 px) and call `navigator.storage.persist()`.** Proposed.
About 45 MB for 150 items fits IndexedDB easily, but only if the browser is told not to clear it when space runs low.

## Privacy and cost

**D-015. 9 pm reminder via a calendar `.ics` event, not push notifications.** Proposed.
Timed web notifications need a push server, which breaks C1 and "no backend". The calendar app notifies for free and works offline.

**D-016. Bundle ~500 Indian cities instead of calling a geocoding API.** Proposed.
Removes a network call, so the weather request is the only thing that leaves the phone.

**D-017. Download models once from huggingface.co and cache them.** Proposed, needs approval.
Cloudflare Pages won't host files over 25 MiB, and the CLIP model is about 90 MB. Only the model file is downloaded; no user data is sent.

**D-018. Background removal with U²-Netp (Apache-2.0).** Proposed.
`@imgly/background-removal` is AGPL-3.0 and BRIA RMBG is non-commercial only. U²-Netp is permissive and small.

**D-019. No analytics; success metrics from a local "Tester stats" export.** Proposed.
Third-party trackers break C2 and the DPDP Act basics.

**D-020. System fonts only.** Proposed.
Android already ships Noto Sans Devanagari for Hindi, so no Google Fonts request is needed.

## Small dependencies

**D-021. wouter for routing, fflate for zip, vite-plugin-pwa for offline.** Proposed.
Each is small and permissively licensed. wouter is about 2 KB, against roughly 10× that for react-router.

**D-022. A tiny typed `t()` for English and Hindi instead of i18next.** Proposed.
The build fails if a Hindi string is missing, and it adds almost nothing to the bundle.
