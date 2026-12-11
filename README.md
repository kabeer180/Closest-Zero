# Closet Zero

A free, private AI stylist and digital wardrobe. Closet Zero turns photos of clothes you already own into ready-to-wear outfits that suit you, the weather, the occasion and current trends, so you can decide tomorrow's outfit in under 60 seconds.

**Status: planning.** There is no app code yet. Building starts with slice S0 in [docs/PLAN.md](docs/PLAN.md).

## Principles

- **Rs 0 to run:** no paid APIs, servers, databases or domains.
- **Private by default:** photos and data stay on your phone. Nothing leaves it unless you trigger it and are told first.
- **Free forever:** no ads, paywall or affiliate links.
- **Works offline** after the first load, except weather, try-on and optional AI text.
- **Explainable:** every suggested outfit shows 2-3 short reasons.
- **Respectful:** never comments on weight or body size, and never alters body shape, skin tone or face.

## Documents

| File | What's in it |
|---|---|
| [docs/SPEC.md](docs/SPEC.md) | The original product brief |
| [docs/PLAN.md](docs/PLAN.md) | Build plan, folder structure and the Phase 1 slices |
| [DECISIONS.md](DECISIONS.md) | Why each choice was made |

## Setup

Setup steps arrive with slice S0. You'll need Node.js 20 or later and npm.

## Licences and attributions

The code licence is still to be decided (MIT is proposed). Third-party licences, so far:

| Component | Licence | Used for | Phase |
|---|---|---|---|
| Weather data by [Open-Meteo.com](https://open-meteo.com/) | CC BY 4.0 (free API is non-commercial) | Tomorrow's forecast | 1 |
| U²-Netp (proposed) | Apache-2.0 | Garment cutouts | 1 |
| CLIP-family model (to be chosen) | To be confirmed | Auto-tagging, embeddings | 1 |
| MediaPipe Tasks Vision | Apache-2.0 | Pose and segmentation | 2 |
| CatVTON (via a public Hugging Face Space) | CC BY-NC-SA 4.0 | Photo try-on | 2 |
| MakeHuman base mesh | CC0 | 3D body twin | 3 |

This table will be kept up to date as each dependency is added, and the app's About screen will show the same list.
