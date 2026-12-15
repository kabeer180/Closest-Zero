# Closet Zero

A free, private AI stylist and digital wardrobe. Closet Zero turns photos of clothes you already own into ready-to-wear outfits that suit the weather, the occasion and your style, so you can decide tomorrow's outfit in under 60 seconds.

**Status: Phase 1 works.** Onboarding, adding clothes from photos, the closet, tomorrow's planner with weather, explained outfits, feedback that learns, the outfit builder, backup and "delete everything" all run on the phone. Optional on-device AI (better cut-outs, type and pattern suggestions) can be turned on in Me. From Phase 2: "Looks around this item" builds 5 looks around one piece, and "Will it go?" checks a piece before you buy it. Live at https://kabeer180.github.io/Closest-Zero/ once GitHub Pages is switched on (see [Deploying](#deploying-free)).

## Principles

- **Rs 0 to run:** no paid APIs, servers, databases or domains.
- **Private by default:** photos and data stay on your phone (IndexedDB). The only data that leaves the phone is your city's coordinates, sent to Open-Meteo for the weather. If you turn on recognition, its model is downloaded once from huggingface.co; nothing is sent with it. A Content-Security-Policy in the build blocks every other host.
- **Free forever:** no ads, paywall or affiliate links.
- **Works offline** after the first load, except the weather. Smart features work offline once downloaded.
- **Explainable:** every suggested outfit shows 2-3 short reasons, taken from the scores that produced it.
- **Respectful:** never comments on weight or body size, and never analyses or alters body, skin or face.

## Setup

You need [Node.js](https://nodejs.org/) 20 or later.

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints (usually http://localhost:5173). To open it on your phone, run `npm run dev -- --host` and visit your computer's address from the phone on the same Wi-Fi.

| Command | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run build` | Type-check, then build the installable app into `dist/` |
| `npm run preview` | Serve the built app (offline mode and the CSP only exist here) |
| `npm test` | Unit tests: colour science, background removal, every engine rule, search, services, model pre/post-processing and download checks |
| `npm run test:e2e` | Builds, then runs the core flows in a phone-sized Chromium |
| `npm run typecheck` | TypeScript only |
| `npm run icons` | Re-render the PNG icons from `public/icons/icon.svg` |

The first time you run the end-to-end tests on your own computer, install the browser with `npx playwright install chromium`. The recognition test runs only when you point it at a local copy of the 85 MB model: `CLIP_MODEL=/path/to/vision_model_quantized.onnx npm run test:e2e`.

The Me-Model test uses Chromium's fake camera. Without a video it checks that the camera opens and the pose checker loads; to run the whole capture, make a looping video from a full-body photo and pass it in:

```bash
python3 scripts/make-fake-camera.py person.jpg person.y4m
```

```bash
POSE_VIDEO=$PWD/person.y4m npx playwright test tests/e2e/body.spec.ts
```

## Try it in 3 steps

**Tomorrow's outfits**
1. Open the app, tap through onboarding, pick your city, then choose "Try a sample closet".
2. See tomorrow's weather and 3 outfits, each with a score and 2-3 reasons. Tap another occasion (Office, Festival…) and watch them change.
3. Tap "Lock it" on one, then reload: it stays locked for tomorrow.

**Add your own clothes**
1. Go to Closet → +, then "Choose photos" (or "Take a photo"). Lay each item flat on a plain bed, floor or wall.
2. Check the cutout and the colours it found, pick the type, tap "Save & next".
3. Open Closet: your item is there. Tap it to edit, change its status or see cost per wear.

**Feedback and builder**
1. On Tomorrow, tap 👍 or 👎 on an outfit, or the ⇄ button to swap one item.
2. In Build, tap a top, a bottom and shoes; the score and reasons update live.
3. Save it, then tap "Wore it today": its items' wear counts go up.

**Smart features (on-device AI)**
1. Me → Smart features → "Download and turn on (18.5 MB)" under Better cut-outs. Wait for "On".
2. Add a photo of a garment on a patterned bedsheet: the caption says "Background removed by on-device AI".
3. Turn on "Recognise item type" (99.1 MB, Wi-Fi), add another photo: "Looks like" shows the top 3 types, and a confident guess is already selected. Remove frees the space again.

**Looks around this item (remix)**
1. Closet → tap any item → "Looks around this item".
2. See one look each for College, Date, Festival, Interview and Weekend, each with a score and reasons. If the piece is wrong for an occasion it says so ("Too casual for Interview.").
3. Tap "Another" to see the next look, or "Save look" to keep it in Build.

**Will it go? (before you buy)**
1. Build → "Will it go?" → take or choose a photo of the piece in the shop.
2. Check the type and colour, then tap "See what it goes with": you see how many of your items it goes with, how many new 70+ outfits it unlocks, and the top 5 outfits. Change the occasion chip to compare.
3. Tap "I bought it: add to closet": the closet count goes up by one. If you leave without tapping it, nothing is saved and the photo is gone.

**Closet gaps (what to buy next)**
1. Build → "Closet gaps".
2. See the one basic that would add the most outfits scoring 70+ for your usual occasion, how many of your items it goes with, and an example outfit with reasons.
3. Tap another row to see its example, or another occasion chip to compare. Layers are listed separately under "For cooler days".

**Ask friends: A or B?**
1. On Tomorrow, scroll below the outfits and tap "Ask friends: A or B?".
2. Two looks are picked (tap another to swap one in). The picture shows just the clothes, labelled A and B.
3. Tap Share and send it on WhatsApp (or "Save image"). When friends reply, tap "A won" or "B won": it counts as a like.

**Me-Model (your photo, for previews)**
1. Me → Me-Model. Tick both boxes, then "Download the pose checker (16.5 MB) and open the camera". Prop the phone up and step back until your head and feet are in view.
2. Face the camera and hold still: the photo is taken by itself when the hint turns green. Then turn a little to your left and hold still again.
3. Check both photos and tap "Save my Me-Model". Me-Model now shows them, with "Delete my Me-Model" underneath.

**Preview on me (offline)**
1. Make a Me-Model first (above), then go to Tomorrow.
2. Tap "On me" on any outfit: your clothes' cut-outs are laid over your photo, labelled "Preview, not exact fit". Accessories are listed as "Not shown".
3. Tap "Turned" to see the side photo, or "Save image". Turn on airplane mode and try again: it still works.

**Privacy and backup**
1. Me → Export backup: a zip with all your data and photos downloads.
2. Me → Delete everything: the app returns to the welcome screen with nothing stored.
3. Me → Import backup with the zip from step 1: everything comes back.

## Deploying (free)

It is a static site, so any free static host works. Two options:

- **Cloudflare Pages:** Workers & Pages → Create → Pages → Connect to Git → pick this repo. Build command `npm run build`, output directory `dist`.
- **GitHub Pages (set up):** `.github/workflows/pages.yml` builds with `BASE_PATH=/Closest-Zero/` and publishes on every push to the repo's default branch. Turn it on once in the repo: Settings → Pages → Source → "GitHub Actions". Hash routing (`#/closet`) means no rewrite rules are needed.

## How it works, briefly

- **Photos** are resized and saved as WebP on the phone. The background is removed with plain image maths (border colour + flood fill), or with the U²-Netp model if Better cut-outs is on, and the main colours are found with k-means in CIELAB and named with CIEDE2000 (`src/colour`, `src/imaging`).
- **Recognition** (optional) runs CLIP's image model in a Web Worker and compares the photo with pre-computed text descriptions of each type and pattern (`src/ml`). On 705 held-out catalogue photos it picked the right type 67% of the time and had it in its top 3 89% of the time; real phone photos may do worse, so it only fills in a type when it is at least 50% sure.
- **The engine** (`src/engine`) is plain TypeScript in a Web Worker. It filters out what can't be worn (laundry, wrong dress level, suede in the rain…), scores every combination on 7 components (colour harmony, style, occasion, weather, trend, your taste, freshness), subtracts penalties, picks 5 varied outfits with MMR, and turns the top-scoring components into reason chips.
- **Your taste** is a small logistic regression that starts neutral and learns from likes, dislikes, swaps and what you actually wear.
- All design choices and the reasons for them are in [DECISIONS.md](DECISIONS.md).

## Documents

| File | What's in it |
|---|---|
| [docs/SPEC.md](docs/SPEC.md) | The original product brief |
| [docs/PLAN.md](docs/PLAN.md) | Build plan, folder structure and slice status |
| [DECISIONS.md](DECISIONS.md) | Why each choice was made |

## Licences and attributions

The code is under the [MIT licence](LICENSE). Shipped to the phone:

| Component | Licence | Used for |
|---|---|---|
| [React](https://react.dev/) | MIT | UI |
| [Dexie.js](https://dexie.org/) and dexie-react-hooks | Apache-2.0 | IndexedDB storage |
| [Zustand](https://github.com/pmndrs/zustand) | MIT | Settings and UI state |
| [wouter](https://github.com/molefrog/wouter) | Unlicense | Routing |
| [fflate](https://github.com/101arrowz/fflate) | MIT | Backup zip |
| [Tailwind CSS](https://tailwindcss.com/) | MIT | Styling |
| [Workbox](https://developer.chrome.com/docs/workbox) via vite-plugin-pwa | MIT | Offline support |
| [ONNX Runtime Web](https://onnxruntime.ai/) | MIT | Runs the optional models (14.2 MB, downloaded with the first smart feature) |
| [U²-Netp](https://github.com/xuebinqin/U-2-Net), Qin et al. | Apache-2.0 | Better cut-outs (4.4 MB, served by the app; licence in `public/models/`) |
| [CLIP ViT-B/32](https://github.com/openai/CLIP), OpenAI; ONNX export [Xenova/clip-vit-base-patch32](https://huggingface.co/Xenova/clip-vit-base-patch32) | MIT | Type and pattern suggestions (85 MB, from huggingface.co on request) |
| [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) 0.10.35, Google | Apache-2.0 | Pose checks for the Me-Model (11.5 MB, served by the app, downloaded when you start a Me-Model) |
| [Pose Landmarker lite](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) (BlazePose GHUM 3D), Google | Apache-2.0 | Finds shoulders, hips, knees and feet in the Me-Model photo (5.8 MB, served by the app; licence in `public/models/`) |
| Weather data by [Open-Meteo.com](https://open-meteo.com/) | CC BY 4.0 (free API is for non-commercial use) | Tomorrow's forecast |

Build and test tools (not shipped): Vite, TypeScript, Vitest, Playwright, all MIT or Apache-2.0.

Not used: CatVTON photo try-on (it would send your photo to a third-party server, D-048) and the MakeHuman base mesh. The About screen in the app lists the same shipped components.

The Hindi strings were written for this app and should be reviewed by a native speaker.
