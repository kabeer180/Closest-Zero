# Decisions

Why each choice was made, in 1-2 lines. **Accepted** decisions come from the brief ([docs/SPEC.md](docs/SPEC.md)), were approved by the owner, or were made while building. Anything that adds a large download or a new network call is asked about first.

## Architecture

**D-001. Static PWA, no backend.** Accepted.
A static site on Cloudflare Pages or GitHub Pages costs Rs 0 (C1), and with no server there is nowhere for user data to leak to (C2).

**D-002. React + TypeScript + Vite, Tailwind, Zustand, Dexie.** Accepted.
All free and widely used. TypeScript catches data-model mistakes at compile time, and Dexie gives a simple, typed API over IndexedDB.

**D-003. The outfit engine is pure TypeScript with no React or browser APIs.** Accepted.
It is unit-tested in Node (`src/engine/*.test.ts`), runs in a Web Worker so the UI never freezes, and can be explained line by line.

**D-004. ML is optional for the engine.** Accepted.
Models only help fill in an item's tags when it is added. The engine runs on tags (set by hand or accepted from a suggestion) plus on-device colour maths, so the whole app works on slow phones and with no downloads.

**D-025. Hash routing (`#/closet`).** Accepted.
Works on any static host with no server rewrite rules, including GitHub Pages in a sub-folder (`BASE_PATH`).

**D-026. A Content-Security-Policy is the code-level privacy proof.** Accepted.
Production builds only allow network requests to the app itself, `api.open-meteo.com`, and `huggingface.co` plus its CDN `*.hf.co` (for the optional model download, D-017). `script-src` adds `'wasm-unsafe-eval'`, which lets the browser compile the model runtime but still forbids JavaScript `eval`. An end-to-end test checks that another host is blocked even when it answers. Dev mode has no CSP because Vite's hot reload needs inline scripts.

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

**D-024. Hand-made 8-number style vectors, even when a CLIP embedding exists.** Accepted.
Each type has a vector over [formal, ethnic, sporty, minimal, street, festive, relaxed, classic]; style coherence and goal fit always use these. CLIP similarity says two photos look alike (two white shirts), not that two items go together, and its scale differs. The embedding is still stored with the item for later uses such as "you may already own this".

**D-031. The planner re-runs only when the closet, occasion, forecast or preferences change.** Accepted.
Not on likes, so cards don't jump around under your finger. The learning shows up the next time suggestions are made.

## Phase 2: remix and "Will it go?"

**D-039. Anchor search reuses the outfit search with one slot fixed.** Accepted.
"Looks around this item" and "Will it go?" pin the chosen item to its slot (a top fixes the top and drops dresses; a layer or accessory is forced into stage 2), then run the same filters, scores and MMR as the planner. There is no second engine to keep in step, and the reasons still match the maths (C5). It takes 2-9 ms on the 40-item closet.

**D-040. Remix and the checker ignore laundry and weather.** Accepted.
They give ideas, not tomorrow's plan: a shirt in the wash still goes with your jeans next week, and a sweater shouldn't be ruled out because today is hot. Weather scores a neutral 0.5. The dress-level filter still applies, so a T-shirt says "Too casual for Interview." instead of forcing a bad look.

**D-041. A "good" outfit scores 70 or more.** Accepted.
On the 40-item sample without weather, 70 is the 75th percentile of all college outfits, and the planner's top 5 score 70-85. So "unlocks N new outfits" counts outfits the planner could really suggest. The verdict is "a lot" at 10 or more, "some" at 3 or more, "only a little" at 1 or more, and "nothing yet" at 0.

**D-042. The checker keeps the shop photo in memory only.** Accepted.
It is processed on the phone and held in a JavaScript Map until you leave the screen. Nothing is written to IndexedDB unless you tap "I bought it: add to closet" (C2). "You already own something like it" compares type and main colour (CIEDE2000 of 10 or less), because that works for everyone; a CLIP embedding only exists when recognition is on.

**D-043. Remix doesn't show the same look twice.** Accepted.
Each occasion is searched on its own, and the best college look is often the best date look too. Each section starts on the first look not already shown above it; "Another" steps through the rest.

## Phase 2: Me-Model and instant preview

**D-044. MediaPipe Tasks Vision pinned to 0.10.35, served by the app.** Accepted (owner approved MediaPipe).
Versions 1.0 and later send usage logs to a Google server (odml.pa.googleapis.com) once a minute: the task, the operating system, the version and timings. No images, but it is still a third-party call the user never asked for (C2), and our security policy would block it anyway. 0.10.35 has no such code, and its WebAssembly is smaller (11.2 MB against 14.8 MB). The runtime and the 5.8 MB Pose Landmarker lite model (Apache-2.0) are served from this app's own address, hash-checked and kept in the same Cache Storage as the other models, so pose checks make no request to anyone else and work offline. The download (16.5 MB) only happens when you start a Me-Model.

**D-045. The Me-Model is camera-only, with a "turn a little to your left" step.** Accepted.
The brief asks that only the phone's owner can make one. There is no "choose a photo" button, so a picture of someone else can't be dropped in, and the second photo needs a live turn, which a printed photo or screen can't do. It is not a security boundary (someone could stand a friend in front of the camera), and the screen says the Me-Model is for your own body only. The photo is taken by itself after you hold still for 1.5 s, so you don't need a second person or a timer.

**D-046. Pose checks are relative to your own body.** Accepted.
Shoulder width divided by torso length is about 0.77 in textbooks but measured 0.62 on a real person, so a fixed "facing the camera" threshold failed for some bodies. Facing is judged from where the nose sits between the shoulders (within 8% of shoulder width), and the turn from your own front photo: the shoulders must look at least 20% narrower than they did, and the nose must move towards your left. No number about your body is shown, stored for its own sake or judged (C6); the joint positions are kept only to place clothes.

**D-047. The instant preview moves each cut-out with a 3-point affine transform.** Accepted.
Each garment's flat-lay cut-out is mapped from three of its own points (both shoulder seams and the hem centre for tops; waist and hem for each trouser leg) onto the matching joints in the photo. It is a plain canvas transform, so it runs in a few milliseconds offline on any phone. It doesn't drape or fold cloth, so every image says "Preview, not exact fit" in the picture itself, and the photo underneath is never changed: no reshaping, smoothing, skin or face edits (C6). Accessories and items without a cut-out are listed as "Not shown". Cut-outs are first drawn onto a canvas of fixed size, because browsers give a viewBox-only SVG (the sample closet) a made-up size.

**D-048. CatVTON photo try-on is not built.** Accepted (owner agreed).
It would send your photo to a third-party Hugging Face Space whose logging and training use we can't check, and hosting our own needs a paid account (C1, C2). The instant preview covers "how does this outfit look on me" without anything leaving the phone.

**D-049. The Me-Model is never in backups, and the preview can only be saved.** Accepted.
Backups are zips people move around and share, so body photos stay out of them; "Delete my Me-Model" and "Delete everything" remove them. The preview has "Save image" but no share button, so a body photo is never one tap from leaving the phone.

## Phase 3: closet gaps and friend polls

**D-050. Closet gaps tries 46 plain basics, one at a time, with the planner's own engine.** Accepted.
Each basic (white shirt, black sneakers, beige chinos, a kurta…) is added to the closet on its own and run through the anchor search from D-039, and its outfits scoring 70+ are counted (D-041). So "+55 new outfits" means 55 outfits the planner could really suggest, and the example outfit has its 2-3 reasons (C5). Basics you already own (same type, CIEDE2000 10 or less) are skipped. It takes about 100 ms on the 40-item sample, in the Web Worker. Plain colours only, no brands, no prices and no shop links (C3).

**D-051. Layers are ranked on their own.** Accepted.
A jacket goes over outfits you can already make, so it "adds" hundreds (an overshirt: 339 on the sample) and would always win. Tops, bottoms, one-pieces and shoes are ranked together; layers get a separate "For cooler days" list that says "layers over N outfits".

**D-052. Suggestions stay within the kinds of clothes you already wear.** Accepted.
The app never asks or guesses gender. Some basics only appear if the closet already has a related type: heels, flats, palazzos, skirts and short kurtis need a dress, skirt, saree, blouse or similar; a Nehru jacket needs a kurta; kolhapuris, mojaris and a churidar need some Indian wear. Everything else is suggested to everyone.

**D-053. The friend poll is a picture shared through the phone's share sheet, with no server.** Accepted.
"Ask friends: A or B?" on Tomorrow draws two outfits' cut-outs side by side, labelled A and B, as a 1080 x 700 PNG, and hands it to the Web Share API (WhatsApp, Instagram or any app you choose). Friends simply reply; a voting page would need a server (C1) and would send outfits to it (C2). When you tap "A won" or "B won" it counts as a like for that outfit, so suggestions learn from friends too. The picture holds only the clothes: never the Me-Model, a score or your name. Phones that can't share files get "Save image" instead. The image is drawn as soon as the pair is picked, because browsers only open the share sheet straight after a tap.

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

**D-017. The big model comes from huggingface.co once, pinned and hash-checked; small files ship with the app.** Accepted (approved by the owner).
Recognition needs CLIP's 85 MB image model, over the 25 MiB file limit of free static hosts, so it is downloaded from a pinned Hugging Face commit when the user taps "Download and turn on", checked against its SHA-256 and kept in Cache Storage. A file that doesn't match is thrown away. The request sends no cookies or referrer, and no user data. The 4.4 MB cut-out model and the 14.2 MB runtime are served by the app itself, so better cut-outs need no third-party request.

**D-018. AI background removal with U²-Netp (Apache-2.0).** Accepted (approved by the owner).
`@imgly/background-removal` is AGPL-3.0 and BRIA RMBG is non-commercial only. U²-Netp is permissive and small (4.4 MB); preprocessing matches rembg's. Its output is cleaned like the maths cut-out (largest blob only, soft 2 px edge), and if it fails the maths cut-out (D-023) is used.

**D-035. ONNX Runtime Web, WebAssembly only, one thread, loaded only when a smart feature is on.** Accepted.
It runs both models in a Web Worker that closes after a minute idle, so the 100+ MB of model memory is freed while you plan outfits. One thread because multi-threaded WebAssembly needs cross-origin isolation headers that GitHub Pages can't send. The 14.2 MB `.wasm` is not in the offline precache; it is downloaded with the first feature and kept with the models.

**D-036. Type and pattern recognition: CLIP ViT-B/32 zero-shot, 8-bit model, label text pre-computed.** Accepted.
The text side (62 types x 3 prompts, 5 patterns) is computed once by `scripts/make-clip-labels.mjs` into a 184 KB table, so only the image model reaches the phone. Measured on 705 held-out catalogue photos (not phone photos, so real use may be lower): right type 67% of the time, in the top 3 89%, right category 93%, about 150 ms per photo on a laptop CPU. The 4-bit model was no more accurate and 3x slower. A label-prior correction lowered accuracy, so it was dropped.

**D-037. Suggestions are filled in only when the model is sure; otherwise they are chips.** Accepted.
Type is filled in at probability >= 0.5 (right 82% of the time on the test set); below that the top 3 are one-tap chips. Pattern is weaker (54% right on 241 labelled photos), so it is filled in only at >= 0.7 (right 28 of 32 times) and never as "embroidery", the most common mistake on plain clothes. Every field stays editable.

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

**D-038. The recognition e2e test runs only when a local copy of the model is given (`CLIP_MODEL`).** Accepted.
CI should not download 85 MB, and Playwright's request interception crashes on a response that size. The test puts the model into the cache the way a finished download would; the download and its checksum are unit-tested, and the real Hugging Face download was checked once by hand.
