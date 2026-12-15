import type { ModelInfo } from './models';

// Models live in Cache Storage (not IndexedDB): they are big, they are not
// personal data, and the worker can read them directly. "Delete everything"
// removes this cache too, because its name starts with "closet-zero".
export const MODEL_CACHE = 'closet-zero-models';

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function isDownloaded(m: ModelInfo): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  return !!(await (await caches.open(MODEL_CACHE)).match(m.url));
}

/** Download once, verify the hash, then cache. Only the file is fetched; nothing is sent. */
export async function downloadModel(m: ModelInfo, onProgress?: (fraction: number) => void, signal?: AbortSignal): Promise<void> {
  const res = await fetch(m.url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal });
  if (!res.ok || !res.body) throw new Error(`download-failed:${res.status}`);
  const reader = res.body.getReader();
  const bytes = new Uint8Array(m.bytes);
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (got + value.length > bytes.length) throw new Error('download-too-large');
    bytes.set(value, got);
    got += value.length;
    onProgress?.(got / m.bytes);
  }
  if (got !== m.bytes || (await sha256Hex(bytes)) !== m.sha256) throw new Error('checksum-mismatch');
  const cache = await caches.open(MODEL_CACHE);
  await cache.put(m.url, new Response(bytes, { headers: { 'content-type': m.type ?? 'application/octet-stream' } }));
}

export async function loadModelBytes(m: ModelInfo): Promise<Uint8Array | null> {
  if (typeof caches === 'undefined') return null;
  const res = await (await caches.open(MODEL_CACHE)).match(m.url);
  return res ? new Uint8Array(await res.arrayBuffer()) : null;
}

export async function removeModel(m: ModelInfo): Promise<void> {
  if (typeof caches !== 'undefined') await (await caches.open(MODEL_CACHE)).delete(m.url);
}
