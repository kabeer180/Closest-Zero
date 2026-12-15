import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import type { Plugin } from 'vite';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// Content-Security-Policy for production builds. It is the code-level proof of
// the privacy promise: the browser refuses any request to a host not listed
// here, so the app physically cannot send data anywhere except the weather API
// and the optional, user-started model download from Hugging Face (huggingface.co
// redirects to its CDN on *.hf.co). 'wasm-unsafe-eval' lets the browser compile
// the on-device model runtime; it does not allow eval() of JavaScript.
// (Dev mode is left without it because Vite's hot reload injects inline scripts.)
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "connect-src 'self' https://api.open-meteo.com https://huggingface.co https://*.hf.co",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function cspPlugin(): Plugin {
  return {
    name: 'closet-zero-csp',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
    ],
  };
}

// BASE_PATH lets the same build run at a domain root (Cloudflare Pages) or in a
// sub-folder (GitHub Pages). Hash routing means no server rewrite rules are needed.
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    tailwindcss(),
    cspPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg'],
      manifest: {
        name: 'Closet Zero',
        short_name: 'Closet Zero',
        description: 'Your free, private stylist. Outfits from clothes you already own.',
        lang: 'en',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#047857',
        background_color: '#fafaf9',
        categories: ['lifestyle'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the whole app shell so it opens with no network (C4).
        globPatterns: ['**/*.{js,css,html,svg,png,webp,json}'],
        // The pose checker's loader is only for people who turn the Me-Model on.
        globIgnores: ['**/vision_wasm_internal*.js'],
        navigateFallback: 'index.html',
        // Weather is cached in IndexedDB by our own code, so the service worker
        // never caches API responses. The one rule: MediaPipe loads its script
        // and WebAssembly by URL, so those requests are answered from the model
        // cache the app filled (and checked) when the Me-Model was turned on,
        // which keeps the camera checks working offline.
        runtimeCaching: [
          {
            urlPattern: /\/assets\/vision_wasm_internal[^/]*\.(?:js|wasm)$/,
            handler: 'CacheFirst',
            options: { cacheName: 'closet-zero-models' },
          },
        ],
      },
    }),
  ],
  worker: { format: 'es' },
  build: { target: 'es2022', sourcemap: true },
});
