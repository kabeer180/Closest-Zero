import { useLocation } from 'wouter';
import { useT } from '../../i18n';
import { PageHeader } from '../../components/ui';

// Everything shipped to the phone, with its licence. All are free for
// non-commercial use; none needs a paid key.
const LIBRARIES: [string, string][] = [
  ['React', 'MIT'],
  ['Dexie.js + dexie-react-hooks', 'Apache-2.0'],
  ['Zustand', 'MIT'],
  ['wouter', 'Unlicense'],
  ['fflate', 'MIT'],
  ['Tailwind CSS', 'MIT'],
  ['Workbox (via vite-plugin-pwa)', 'MIT'],
  ['ONNX Runtime Web (smart features)', 'MIT'],
  ['U²-Netp cut-out model, Qin et al.', 'Apache-2.0'],
  ['CLIP ViT-B/32 model, OpenAI (ONNX by Xenova)', 'MIT'],
  ['MediaPipe Tasks Vision 0.10.35, Google (Me-Model)', 'Apache-2.0'],
  ['Pose Landmarker lite (BlazePose GHUM 3D), Google', 'Apache-2.0'],
];

export function About() {
  const { t } = useT();
  const [, navigate] = useLocation();
  return (
    <>
      <PageHeader title={t('about.title')} back={() => navigate('/me')} />
      <div className="space-y-4 px-4">
        <section className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
          <p>{t('about.body')}</p>
          <p className="text-stone-700 dark:text-stone-300">{t('about.code')}</p>
          <p className="text-stone-700 dark:text-stone-300">{t('about.weather')}</p>
          <a href="https://github.com/kabeer180/Closest-Zero" target="_blank" rel="noreferrer" className="inline-block font-semibold text-emerald-800 underline dark:text-emerald-300">
            {t('about.source')}
          </a>
          <p className="text-sm text-stone-500">{t('about.version', { v: __APP_VERSION__ })}</p>
        </section>
        <section className="rounded-2xl bg-white p-4 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
          <h2 className="mb-2 font-semibold">{t('about.libraries')}</h2>
          <ul className="divide-y divide-stone-200 dark:divide-stone-800">
            {LIBRARIES.map(([name, licence]) => (
              <li key={name} className="flex justify-between py-2 text-sm">
                <span>{name}</span>
                <span className="text-stone-600 dark:text-stone-400">{licence}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
