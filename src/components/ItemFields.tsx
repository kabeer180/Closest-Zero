import { useState } from 'react';
import type { Category, Item, ItemColour, Material } from '../types/domain';
import { CATEGORIES, FITS, MATERIALS, PATTERNS, subcategoriesOf, subcategoryById } from '../data/catalog';
import { PALETTE, colourById } from '../colour/palette';
import { useT, type MessageKey } from '../i18n';
import { Chip, Sheet } from './ui';
import { Swatch } from './ColourGrid';
import { Icon } from './Icon';

/** Picking a type fills in sensible warmth, dress level, fit and material. */
export function withSubcategory(item: Item, subId: string): Item {
  const s = subcategoryById(subId);
  if (!s) return item;
  return { ...item, category: s.category, subcategory: s.id, warmth: s.warmth, formality: s.formality, fit: s.fit, material: s.material, seasons: s.seasons };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-semibold text-stone-700 dark:text-stone-300">{label}</legend>
      {children}
    </fieldset>
  );
}

function Scale({ label, value, onChange, labels }: { label: string; value: number; onChange: (v: number) => void; labels: (n: number) => string }) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-sm font-semibold text-stone-700 dark:text-stone-300">
        {label} <span className="font-normal">{labels(value)}</span>
      </span>
      <input
        type="range"
        min={1}
        max={5}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={labels(value)}
        className="h-11 w-full accent-emerald-700"
      />
    </label>
  );
}

/** One-screen item editor, shared by "Add clothes" and the closet. */
export function ItemFields({ item, onChange }: { item: Item; onChange: (next: Item) => void }) {
  const { t, sub, colour } = useT();
  const [picking, setPicking] = useState<number | null>(null);
  const set = (patch: Partial<Item>) => onChange({ ...item, ...patch });

  const setColour = (index: number, id: string) => {
    const c = colourById(id);
    if (!c) return;
    const colours: ItemColour[] = [...item.colours];
    if (index >= colours.length) {
      colours.push({ name: id, lab: c.lab, share: 0.2 });
    } else colours[index] = { ...colours[index]!, name: id, lab: c.lab };
    const total = colours.reduce((s, x) => s + x.share, 0) || 1;
    set({ colours: colours.map((x) => ({ ...x, share: x.share / total })), tagConfidence: { ...item.tagConfidence, colours: 1 } });
    setPicking(null);
  };
  const removeColour = (index: number) => {
    const colours = item.colours.filter((_, i) => i !== index);
    const total = colours.reduce((s, x) => s + x.share, 0) || 1;
    set({ colours: colours.map((x) => ({ ...x, share: x.share / total })) });
  };

  return (
    <div className="space-y-5">
      <Field label={t('item.category')}>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c: Category) => (
            <Chip key={c} selected={item.category === c} onClick={() => c !== item.category && onChange(withSubcategory(item, subcategoriesOf(c)[0]!.id))}>
              {t(`category.${c}`)}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label={t('item.subcategory')}>
        <div className="flex flex-wrap gap-2">
          {subcategoriesOf(item.category).map((s) => (
            <Chip key={s.id} selected={item.subcategory === s.id} onClick={() => onChange(withSubcategory(item, s.id))}>
              {sub(s.id)}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label={t('item.colours')}>
        <p className="-mt-1 text-sm text-stone-600 dark:text-stone-400">{t('item.coloursHint')}</p>
        <ul className="flex flex-wrap gap-2">
          {item.colours.map((c, i) => (
            <li key={`${c.name}-${i}`} className="flex items-center rounded-full bg-white ring-1 ring-stone-300 dark:bg-stone-900 dark:ring-stone-700">
              <button type="button" onClick={() => setPicking(i)} className="flex min-h-11 items-center gap-2 pr-1 pl-3 text-sm font-medium">
                <Swatch id={c.name} />
                {colour(c.name)}
                <span className="text-stone-500">{Math.round(c.share * 100)}%</span>
              </button>
              {item.colours.length > 1 && (
                <button type="button" onClick={() => removeColour(i)} aria-label={`${t('common.delete')} ${colour(c.name)}`} className="flex size-11 items-center justify-center rounded-full text-stone-500">
                  <Icon name="close" size={16} />
                </button>
              )}
            </li>
          ))}
          {item.colours.length < 3 && (
            <li>
              <Chip onClick={() => setPicking(item.colours.length)}>
                <Icon name="plus" size={16} /> {t('item.addColour')}
              </Chip>
            </li>
          )}
        </ul>
      </Field>

      <Field label={t('item.pattern')}>
        <div className="flex flex-wrap gap-2">
          {PATTERNS.map((p) => (
            <Chip key={p} selected={item.pattern === p} onClick={() => set({ pattern: p })}>
              {t(`pattern.${p}`)}
            </Chip>
          ))}
        </div>
      </Field>

      <Scale label={t('item.warmth')} value={item.warmth} onChange={(warmth) => set({ warmth })} labels={(n) => t(`item.warmth.${n}` as MessageKey)} />
      <Scale label={t('item.formality')} value={item.formality} onChange={(formality) => set({ formality })} labels={(n) => t(`item.formality.${n}` as MessageKey)} />

      <Field label={t('item.fit')}>
        <div className="flex flex-wrap gap-2">
          {FITS.map((f) => (
            <Chip key={f} selected={item.fit === f} onClick={() => set({ fit: f })}>
              {t(`fit.${f}`)}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label={t('item.material')}>
        <div className="flex flex-wrap gap-2">
          {MATERIALS.map((m: Material) => (
            <Chip key={m} selected={item.material === m} onClick={() => set({ material: item.material === m ? undefined : m })}>
              {t(`material.${m}`)}
            </Chip>
          ))}
        </div>
      </Field>

      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-300">{t('item.label')}</span>
        <input
          value={item.label ?? ''}
          onChange={(e) => set({ label: e.target.value || undefined })}
          placeholder={t('item.labelPlaceholder')}
          maxLength={40}
          className="min-h-12 w-full rounded-xl bg-white px-4 ring-1 ring-stone-300 dark:bg-stone-900 dark:ring-stone-700"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-300">{t('item.price')}</span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={item.price ?? ''}
          onChange={(e) => set({ price: e.target.value ? Math.max(0, Number(e.target.value)) : undefined })}
          className="min-h-12 w-full rounded-xl bg-white px-4 ring-1 ring-stone-300 dark:bg-stone-900 dark:ring-stone-700"
        />
      </label>

      <Sheet open={picking !== null} onClose={() => setPicking(null)} title={t('item.pickColour')}>
        <ul className="grid grid-cols-4 gap-2">
          {PALETTE.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => picking !== null && setColour(picking, c.id)} className="flex w-full flex-col items-center gap-1 rounded-2xl p-1.5 text-xs hover:bg-stone-100 dark:hover:bg-stone-800">
                <span className="size-10 rounded-full ring-1 ring-black/10" style={{ background: c.hex }} aria-hidden />
                <span className="line-clamp-1">{colour(c.id)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  );
}
