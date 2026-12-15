import { useMemo, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useItems } from '../../hooks/data';
import { deleteItem, setStatus, updateItem } from '../../db/repo';
import { useT } from '../../i18n';
import { toast } from '../../store/ui';
import { CATEGORIES } from '../../data/catalog';
import { OCCASIONS, occasionById } from '../../data/occasions';
import type { Category, Item, ItemStatus, OccasionId } from '../../types/domain';
import { ItemImage } from '../../components/ItemImage';
import { ItemFields } from '../../components/ItemFields';
import { Swatch } from '../../components/ColourGrid';
import { Button, Chip, EmptyState, IconButton, PageHeader, Sheet, Toggle3 } from '../../components/ui';
import { Icon } from '../../components/Icon';

interface Filters {
  status: ItemStatus | null;
  colour: string | null;
  occasion: OccasionId | null;
}

const NO_FILTERS: Filters = { status: null, colour: null, occasion: null };

/** Same ±1 dress-level rule the engine uses, so the filter matches suggestions. */
function suits(item: Item, occasion: OccasionId): boolean {
  const target = occasionById(occasion).formality;
  return Math.abs(item.formality - target) <= (item.category === 'accessory' ? 1.5 : 1);
}

export function Closet() {
  const { t, item: name, colour } = useT();
  const items = useItems();
  const [category, setCategory] = useState<Category | null>(null);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);

  const counts = useMemo(() => {
    const m = new Map<Category, number>();
    for (const i of items ?? []) m.set(i.category, (m.get(i.category) ?? 0) + 1);
    return m;
  }, [items]);
  const coloursPresent = useMemo(() => [...new Set((items ?? []).map((i) => i.colours[0]?.name).filter(Boolean) as string[])], [items]);

  if (!items) return <PageHeader title={t('closet.title')} />;

  const shown = [...items].sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || b.addedAt - a.addedAt).filter(
    (i) =>
      (!category || i.category === category) &&
      (!filters.status || i.status === filters.status) &&
      (!filters.colour || i.colours.some((c) => c.name === filters.colour)) &&
      (!filters.occasion || suits(i, filters.occasion)),
  );
  const dirty = items.filter((i) => i.status !== 'clean');
  const activeFilters = Number(!!filters.status) + Number(!!filters.colour) + Number(!!filters.occasion);

  const addLink = (
    <Link href="/add" aria-label={t('closet.add')} className="inline-flex size-11 items-center justify-center rounded-full bg-emerald-700 text-white dark:bg-emerald-500 dark:text-stone-950">
      <Icon name="plus" />
    </Link>
  );

  if (items.length === 0)
    return (
      <>
        <PageHeader title={t('closet.title')} action={addLink} />
        <EmptyState
          title={t('closet.empty')}
          action={
            <Link href="/add" className="inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-4 font-semibold text-white dark:bg-emerald-500 dark:text-stone-950">
              {t('closet.add')}
            </Link>
          }
        />
      </>
    );

  return (
    <>
      <PageHeader
        title={t('closet.title')}
        subtitle={t('closet.count', { n: items.length })}
        action={
          <>
            <Link href="/check" aria-label={t('check.title')} className="inline-flex size-11 items-center justify-center rounded-full text-stone-700 dark:text-stone-300">
              <Icon name="sparkle" />
            </Link>
            <IconButton icon="filter" label={t('closet.filters')} onClick={() => setFilterOpen(true)} className={activeFilters ? 'text-emerald-700 dark:text-emerald-400' : ''} />
            {addLink}
          </>
        }
      />

      <div className="flex gap-2 overflow-x-auto px-4 pb-2">
        <Chip selected={!category} onClick={() => setCategory(null)}>
          {t('common.all')}
        </Chip>
        {CATEGORIES.filter((c) => counts.has(c)).map((c) => (
          <Chip key={c} selected={category === c} onClick={() => setCategory(c)}>
            {t(`category.${c}`)} <span className="opacity-70">{counts.get(c)}</span>
          </Chip>
        ))}
      </div>

      {dirty.length > 0 && (
        <div className="px-4 pb-2">
          <Button
            variant="secondary"
            icon="laundry"
            className="w-full"
            onClick={async () => {
              await setStatus(
                dirty.map((i) => i.id),
                'clean',
              );
              toast(t('closet.laundryDone', { n: dirty.length }));
            }}
          >
            {t('closet.laundryDone', { n: dirty.length })}
          </Button>
        </div>
      )}

      {shown.length === 0 ? (
        <EmptyState
          title={t('closet.noMatch')}
          action={
            <Button variant="secondary" onClick={() => (setFilters(NO_FILTERS), setCategory(null))}>
              {t('closet.filter.clear')}
            </Button>
          }
        />
      ) : (
        <ul className="grid grid-cols-3 gap-2 px-4 pt-1" data-testid="closet-grid">
          {shown.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                onClick={() => setEditing(i)}
                className="relative flex w-full flex-col overflow-hidden rounded-2xl bg-white text-left ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800"
              >
                <ItemImage item={i} className="aspect-square w-full bg-stone-100 p-1.5 dark:bg-stone-800" />
                {i.status !== 'clean' && (
                  <span className="absolute top-1.5 left-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-900 dark:text-amber-100">
                    {t(`status.${i.status}`)}
                  </span>
                )}
                <span className="px-2 pt-1 text-xs leading-tight font-medium line-clamp-2">{name(i)}</span>
                <span className="px-2 pb-1.5 text-[11px] text-stone-600 dark:text-stone-400">
                  {i.wearCount ? t('closet.wears', { n: i.wearCount }) : t('closet.neverWorn')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={filterOpen} onClose={() => setFilterOpen(false)} title={t('closet.filters')}>
        <div className="space-y-5">
          <FilterRow label={t('closet.filter.status')}>
            {(['clean', 'worn', 'laundry'] as const).map((s) => (
              <Chip key={s} selected={filters.status === s} onClick={() => setFilters({ ...filters, status: filters.status === s ? null : s })}>
                {t(`status.${s}`)}
              </Chip>
            ))}
          </FilterRow>
          <FilterRow label={t('closet.filter.colour')}>
            {coloursPresent.map((c) => (
              <Chip key={c} selected={filters.colour === c} onClick={() => setFilters({ ...filters, colour: filters.colour === c ? null : c })}>
                <Swatch id={c} size={16} /> {colour(c)}
              </Chip>
            ))}
          </FilterRow>
          <FilterRow label={t('closet.filter.occasion')}>
            {OCCASIONS.map((o) => (
              <Chip key={o.id} selected={filters.occasion === o.id} onClick={() => setFilters({ ...filters, occasion: filters.occasion === o.id ? null : o.id })}>
                {t(`occasion.${o.id}`)}
              </Chip>
            ))}
          </FilterRow>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setFilters(NO_FILTERS)}>
              {t('closet.filter.clear')}
            </Button>
            <Button className="flex-1" onClick={() => setFilterOpen(false)}>
              {t('common.done')}
            </Button>
          </div>
        </div>
      </Sheet>

      {editing && <ItemSheet key={editing.id} item={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-stone-700 dark:text-stone-300">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function ItemSheet({ item, onClose }: { item: Item; onClose: () => void }) {
  const { t, item: name } = useT();
  const [, navigate] = useLocation();
  const [draft, setDraft] = useState(item);
  const save = async () => {
    await updateItem(item.id, draft);
    onClose();
  };
  const remove = async () => {
    if (!confirm(t('item.deleteConfirm'))) return;
    await deleteItem(item.id);
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={name(draft)}>
      <div className="space-y-5">
        <ItemImage item={item} kind="cutout" className="mx-auto h-48 w-full rounded-2xl bg-stone-100 p-2 dark:bg-stone-800" />
        <Button variant="secondary" icon="sparkle" className="w-full" onClick={() => (onClose(), navigate(`/remix/${encodeURIComponent(item.id)}`))}>
          {t('remix.open')}
        </Button>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Toggle3
            label={t('item.status')}
            value={draft.status}
            onChange={(v) => setDraft({ ...draft, status: v as ItemStatus })}
            options={(['clean', 'worn', 'laundry'] as const).map((s) => ({ value: s, label: t(`status.${s}`) }))}
          />
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {draft.wearCount ? t('closet.wears', { n: draft.wearCount }) : t('closet.neverWorn')}
            {draft.price && draft.wearCount ? ` · ₹${Math.round(draft.price / draft.wearCount)}/wear` : ''}
          </p>
        </div>
        <ItemFields item={draft} onChange={setDraft} />
        <div className="sticky bottom-0 -mx-4 flex gap-2 bg-stone-50 px-4 py-3 dark:bg-stone-900">
          <Button variant="danger" icon="trash" onClick={remove} aria-label={t('item.delete')} />
          <Button className="flex-1" onClick={save}>
            {t('common.save')}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
