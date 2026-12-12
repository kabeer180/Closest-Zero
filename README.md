# Closet Zero

A free, private AI stylist and digital wardrobe. Closet Zero turns photos of clothes you already own into ready-to-wear outfits that suit the weather, the occasion and your style, so you can decide tomorrow's outfit in under 60 seconds.

**Status: Phase 1 works.** Onboarding, adding clothes from photos, the closet, tomorrow's planner with weather, explained outfits, feedback that learns, the outfit builder, backup and "delete everything" all run on the phone. Not deployed yet. On-device ML models (S11) are waiting for approval; see [docs/PLAN.md](docs/PLAN.md).

## Principles

- **Rs 0 to run:** no paid APIs, servers, databases or domains.
- **Private by default:** photos and data stay on your phone (IndexedDB). The only request that leaves the phone is your city's coordinates, sent to Open-Meteo for the weather. A Content-Security-Policy in the build blocks every other host.
- **Free forever:** no ads, paywall or affiliate links.
- **Works offline** after the first load, except the weather.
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
| `npm test` | Unit tests: colour science, background removal, every engine rule, search, services |
| `npm run test:e2e` | Builds, then runs the core flows in a phone-sized Chromium |
| `npm run typecheck` | TypeScript only |
| `npm run icons` | Re-render the PNG icons from `public/icons/icon.svg` |

The first time you run the end-to-end tests on your own computer, install the browser with `npx playwright install chromium`.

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

**Privacy and backup**
1. Me → Export backup: a zip with all your data and photos downloads.
2. Me → Delete everything: the app returns to the welcome screen with nothing stored.
3. Me → Import backup with the zip from step 1: everything comes back.

## Deploying (free)

It is a static site, so any free static host works. Two options:

- **Cloudflare Pages:** Workers & Pages → Create → Pages → Connect to Git → pick this repo. Build command `npm run build`, output directory `dist`.
- **GitHub Pages:** build with `BASE_PATH=/Closest-Zero/ npm run build` and publish `dist/`. Hash routing (`#/closet`) means no rewrite rules are needed.

## How it works, briefly

- **Photos** are resized and saved as WebP on the phone. The background is removed with plain image maths (border colour + flood fill), and the main colours are found with k-means in CIELAB and named with CIEDE2000 (`src/colour`, `src/imaging`).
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
| Weather data by [Open-Meteo.com](https://open-meteo.com/) | CC BY 4.0 (free API is for non-commercial use) | Tomorrow's forecast |

Build and test tools (not shipped): Vite, TypeScript, Vitest, Playwright, all MIT or Apache-2.0.

Planned for later phases, not in the app yet: U²-Netp (Apache-2.0) for ML cutouts, a CLIP-family model for tags, MediaPipe (Apache-2.0), CatVTON via a public Hugging Face Space (CC BY-NC-SA 4.0), MakeHuman base mesh (CC0). Each needs approval before it is added. The About screen in the app lists the same shipped components.

The Hindi strings were written for this app and should be reviewed by a native speaker.
