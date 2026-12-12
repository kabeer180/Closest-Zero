import { useEffect, useState } from 'react';
import { db, imageKey, type ImageKind } from '../db/db';
import type { Item } from '../types/domain';
import { useT } from '../i18n';
import { colourById } from '../colour/palette';

/** Load an item image from IndexedDB as an object URL, freed on unmount. */
export function useImageUrl(itemId: string | undefined, kind: ImageKind): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!itemId) return;
    let alive = true;
    let objectUrl: string | null = null;
    (async () => {
      const row = (await db.images.get(imageKey(itemId, kind))) ?? (kind !== 'cutout' ? await db.images.get(imageKey(itemId, 'cutout')) : undefined);
      if (!alive || !row) return;
      objectUrl = URL.createObjectURL(row.blob);
      setUrl(objectUrl);
    })();
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setUrl(null);
    };
  }, [itemId, kind]);
  return url;
}

export function ItemImage({ item, kind = 'thumb', className = '' }: { item: Item; kind?: ImageKind; className?: string }) {
  const url = useImageUrl(item.id, kind);
  const { item: name } = useT();
  const hex = colourById(item.colours[0]?.name ?? '')?.hex ?? '#ccc';
  if (!url) return <div className={`rounded-xl ${className}`} style={{ background: hex, opacity: 0.35 }} aria-label={name(item)} role="img" />;
  return <img src={url} alt={name(item)} className={`object-contain ${className}`} draggable={false} />;
}
