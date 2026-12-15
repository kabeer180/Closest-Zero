import { useState, type ReactNode } from 'react';
import type { Item, Reason } from '../types/domain';
import type { OutfitSlots } from '../engine/types';
import { ItemImage } from './ItemImage';
import { ScoreRing } from './ui';
import { Icon } from './Icon';
import { useT } from '../i18n';
import { garmentKind } from '../body/warp';
import { PreviewSheet, useHasBody } from '../features/body/PreviewSheet';

/**
 * The hero of the app: the outfit as a flat-lay of cutouts, the score as a
 * small ring, and 2-3 reason chips.
 */
export function OutfitCard({
  slots,
  items,
  score,
  reasons,
  warnings,
  header,
  children,
}: {
  slots: OutfitSlots;
  items: Map<string, Item>;
  score?: number;
  reasons: Reason[];
  warnings?: string[];
  header?: ReactNode;
  children?: ReactNode;
}) {
  const { reason, t } = useT();
  const hasBody = useHasBody();
  const [preview, setPreview] = useState(false);
  const get = (id?: string) => (id ? items.get(id) : undefined);
  const upper = get(slots.upper);
  const bottom = get(slots.bottom);
  const layer = get(slots.layer);
  const shoes = get(slots.footwear);
  const acc = get(slots.accessory);
  const worn = [upper, bottom, layer, shoes, acc].filter((i): i is Item => !!i);
  const canPreview = hasBody && worn.some((i) => garmentKind(i));

  // Grid areas change with what's in the outfit, so the flat-lay stays balanced.
  const side = layer ? 'layer' : acc ? 'acc' : 'shoes';
  const areas = bottom
    ? `"upper upper ${side}" "bottom bottom ${layer && acc ? 'acc' : layer ? 'layer' : side}" "bottom bottom shoes"`
    : `"upper upper ${side}" "upper upper ${layer && acc ? 'acc' : side}" "upper upper shoes"`;

  const cell = (item: Item | undefined, area: string, kind: 'cutout' | 'thumb' = 'cutout') =>
    item && (
      <div style={{ gridArea: area }} className="flex min-h-0 items-center justify-center p-1">
        <ItemImage item={item} kind={kind} className="max-h-full max-w-full" />
      </div>
    );

  return (
    <article className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
      {header}
      <div className="relative">
        <div
          className="flatlay grid aspect-[5/4] gap-1 bg-gradient-to-br from-stone-100 to-stone-200/60 p-3 dark:from-stone-800 dark:to-stone-900"
          style={{ gridTemplateColumns: '1fr 1fr 0.9fr', gridTemplateRows: '1fr 1fr 0.8fr', gridTemplateAreas: areas }}
        >
          {cell(upper, 'upper')}
          {cell(bottom, 'bottom')}
          {cell(layer, 'layer')}
          {cell(shoes, 'shoes', 'thumb')}
          {cell(acc, 'acc', 'thumb')}
        </div>
        {score !== undefined && (
          <div className="absolute top-2 left-2 rounded-full bg-white/90 p-0.5 shadow dark:bg-stone-900/90">
            <ScoreRing score={score} size={46} />
          </div>
        )}
        {canPreview && (
          <button
            type="button"
            onClick={() => setPreview(true)}
            className="absolute top-2 right-2 inline-flex min-h-11 items-center gap-1 rounded-full bg-white/90 px-3 text-sm font-semibold text-emerald-900 shadow dark:bg-stone-900/90 dark:text-emerald-200"
          >
            <Icon name="body" size={18} />
            {t('preview.open')}
          </button>
        )}
      </div>
      {preview && <PreviewSheet open onClose={() => setPreview(false)} items={worn} />}
      <div className="px-3 pt-3">
        {warnings && warnings.length > 0 && (
          <ul className="mb-2 space-y-1">
            {warnings.map((w) => (
              <li key={w} className="rounded-lg bg-amber-100 px-3 py-1.5 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                {w}
              </li>
            ))}
          </ul>
        )}
        <ul className="flex flex-wrap gap-1.5" aria-label="Why this works">
          {reasons.map((r) => (
            <li
              key={r.key + JSON.stringify(r.params)}
              className="rounded-full bg-emerald-50 px-3 py-1 text-sm text-emerald-900 ring-1 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-100 dark:ring-emerald-900"
            >
              {reason(r)}
            </li>
          ))}
        </ul>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 p-3">{children}</div>}
    </article>
  );
}
