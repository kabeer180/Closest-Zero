import { PALETTE } from '../colour/palette';
import { useT } from '../i18n';
import { Icon } from './Icon';

/** Tri-state colour picker: tap once to love, twice to avoid, again to clear. */
export function ColourGrid({
  loved,
  avoided,
  onChange,
}: {
  loved: string[];
  avoided: string[];
  onChange: (loved: string[], avoided: string[]) => void;
}) {
  const { t, colour } = useT();
  const cycle = (id: string) => {
    if (loved.includes(id)) onChange(loved.filter((x) => x !== id), [...avoided, id]);
    else if (avoided.includes(id)) onChange(loved, avoided.filter((x) => x !== id));
    else onChange([...loved, id], avoided);
  };
  return (
    <ul className="grid grid-cols-4 gap-2 sm:grid-cols-5">
      {PALETTE.map((c) => {
        const state = loved.includes(c.id) ? 'love' : avoided.includes(c.id) ? 'avoid' : 'none';
        return (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => cycle(c.id)}
              aria-label={`${colour(c.id)}: ${state === 'love' ? t('onb.colours.love') : state === 'avoid' ? t('onb.colours.avoid') : t('common.none')}`}
              className={`flex w-full flex-col items-center gap-1 rounded-2xl p-1.5 text-xs ${
                state === 'love'
                  ? 'bg-emerald-50 ring-2 ring-emerald-600 dark:bg-emerald-950'
                  : state === 'avoid'
                    ? 'bg-red-50 ring-2 ring-red-600 dark:bg-red-950'
                    : 'ring-1 ring-transparent'
              }`}
            >
              <span className="relative flex size-10 items-center justify-center rounded-full ring-1 ring-black/10" style={{ background: c.hex }}>
                {state === 'love' && <Icon name="heart" size={18} className="text-white drop-shadow" />}
                {state === 'avoid' && <Icon name="close" size={18} className="text-white drop-shadow" />}
              </span>
              <span className="line-clamp-1">{colour(c.id)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function Swatch({ id, size = 20 }: { id: string; size?: number }) {
  const c = PALETTE.find((p) => p.id === id);
  return <span className="inline-block shrink-0 rounded-full ring-1 ring-black/15" style={{ width: size, height: size, background: c?.hex ?? '#ccc' }} aria-hidden />;
}
