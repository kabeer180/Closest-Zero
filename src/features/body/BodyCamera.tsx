import { useEffect, useRef, useState } from 'react';
import { useT } from '../../i18n';
import { Button, IconButton } from '../../components/ui';
import { checkFrame, measure, movement, brightnessOf, STILL, type Hint, type View } from '../../body/checks';
import { detectPose, loadPose } from '../../body/pose';
import { LM, type Pt } from '../../body/landmarks';

export interface Shot {
  view: View;
  blob: Blob;
  width: number;
  height: number;
  landmarks: Pt[];
}

/** Hold the pose this long (ms) and the photo takes itself, so nobody has to run back to the phone. */
const HOLD_MS = 1500;
/** Checks per second: enough to feel live, light enough for a budget phone. */
const TICK_MS = 100;
/** Longest side of the stored photo, in pixels. */
const MAX_SIDE = 1280;

const BONES: [number, number][] = [
  [LM.lShoulder, LM.rShoulder],
  [LM.lShoulder, LM.lElbow],
  [LM.lElbow, LM.lWrist],
  [LM.rShoulder, LM.rElbow],
  [LM.rElbow, LM.rWrist],
  [LM.lShoulder, LM.lHip],
  [LM.rShoulder, LM.rHip],
  [LM.lHip, LM.rHip],
  [LM.lHip, LM.lKnee],
  [LM.lKnee, LM.lAnkle],
  [LM.rHip, LM.rKnee],
  [LM.rKnee, LM.rAnkle],
];

/**
 * The guided camera: live checks for light, framing and pose, then two photos,
 * facing and turned a little to the left. Camera only: no gallery upload, so
 * the Me-Model is always of the person holding the phone, and the turn
 * prompt means a printed photo of someone else won't pass.
 */
export function BodyCamera({ onDone, onCancel }: { onDone: (shots: Shot[]) => void; onCancel: () => void }) {
  const { t } = useT();
  const video = useRef<HTMLVideoElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [status, setStatus] = useState<'starting' | 'live' | 'cameraError' | 'poseError'>('starting');
  const [view, setView] = useState<View>('front');
  const [hint, setHint] = useState<Hint>('noPerson');
  const [hold, setHold] = useState(0);
  const shots = useRef<Shot[]>([]);
  const frontRatio = useRef(0.8);
  const viewRef = useRef<View>('front');
  const takeNow = useRef(false);
  const hintEl = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let alive = true;
    let stream: MediaStream | null = null;
    let timer = 0;
    let prev: Pt[] | null = null;
    let held = 0;
    let last = performance.now();
    const small = document.createElement('canvas');
    small.width = 24;
    small.height = 32;
    const sg = small.getContext('2d', { willReadFrequently: true })!;

    const capture = async (v: HTMLVideoElement): Promise<boolean> => {
      const k = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(v.videoWidth * k);
      c.height = Math.round(v.videoHeight * k);
      const g = c.getContext('2d', { willReadFrequently: true })!;
      // The raw camera frame, unmirrored and unfiltered (C6).
      g.drawImage(v, 0, 0, c.width, c.height);
      const lm = await detectPose(c);
      sg.drawImage(c, 0, 0, small.width, small.height);
      const light = brightnessOf(sg.getImageData(0, 0, small.width, small.height).data);
      const aspect = c.width / c.height;
      if (!lm || checkFrame(lm, light, aspect, viewRef.current, frontRatio.current) !== 'ok') return false;
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.9));
      if (!blob) return false;
      shots.current = [...shots.current.filter((s) => s.view !== viewRef.current), { view: viewRef.current, blob, width: c.width, height: c.height, landmarks: lm }];
      if (viewRef.current === 'front') frontRatio.current = measure(lm, aspect).ratio;
      return true;
    };

    const draw = (lm: Pt[] | null, ok: boolean) => {
      const c = overlay.current;
      const v = video.current;
      if (!c || !v) return;
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      const g = c.getContext('2d')!;
      g.clearRect(0, 0, c.width, c.height);
      if (!lm) return;
      g.strokeStyle = ok ? '#34d399' : '#fbbf24';
      g.fillStyle = g.strokeStyle;
      g.lineWidth = Math.max(3, c.width / 150);
      for (const [a, b] of BONES) {
        g.beginPath();
        g.moveTo(lm[a]!.x * c.width, lm[a]!.y * c.height);
        g.lineTo(lm[b]!.x * c.width, lm[b]!.y * c.height);
        g.stroke();
      }
    };

    const tick = async () => {
      const v = video.current;
      if (!alive || !v) return;
      if (v.readyState >= 2 && v.videoWidth) {
        sg.drawImage(v, 0, 0, small.width, small.height);
        const light = brightnessOf(sg.getImageData(0, 0, small.width, small.height).data);
        const lm = await detectPose(v).catch(() => null);
        if (!alive) return;
        const h = checkFrame(lm, light, v.videoWidth / v.videoHeight, viewRef.current, frontRatio.current);
        const now = performance.now();
        const still = movement(prev, lm) < STILL;
        held = h === 'ok' && still ? held + (now - last) : 0;
        last = now;
        prev = lm;
        setHint(h);
        setHold(Math.min(1, held / HOLD_MS));
        // Raw measurements, for tests and for anyone checking how the checks behave.
        if (lm && hintEl.current) {
          const m = measure(lm, v.videoWidth / v.videoHeight);
          hintEl.current.dataset.ratio = m.ratio.toFixed(3);
          hintEl.current.dataset.facing = m.facing.toFixed(3);
        }
        draw(lm, h === 'ok');
        if ((held >= HOLD_MS || (takeNow.current && h === 'ok')) && (await capture(v))) {
          takeNow.current = false;
          held = 0;
          prev = null;
          if (viewRef.current === 'front') {
            viewRef.current = 'side';
            setView('side');
            setHold(0);
          } else {
            alive = false;
            onDone(shots.current);
            return;
          }
        }
        takeNow.current = false;
      }
      if (alive) timer = window.setTimeout(tick, TICK_MS);
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1080 }, height: { ideal: 1920 } },
          audio: false,
        });
      } catch {
        if (alive) setStatus('cameraError');
        return;
      }
      if (!alive) return stream.getTracks().forEach((tr) => tr.stop());
      const v = video.current!;
      v.srcObject = stream;
      await v.play().catch(() => {});
      try {
        await loadPose();
      } catch {
        if (alive) setStatus('poseError');
        return;
      }
      if (!alive) return;
      setStatus('live');
      tick();
    })();

    return () => {
      alive = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
    // onDone is stable for the life of the camera; restarting on facing change is intended.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facing]);

  // The selfie camera is shown mirrored, like a mirror; the saved photo is not.
  const mirror = facing === 'user' ? '-scale-x-100' : '';
  const ok = hint === 'ok';

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white" role="dialog" aria-modal="true" aria-label={t('body.title')}>
      <div className="flex items-center gap-2 p-3">
        <p className="flex-1 font-semibold" data-testid="body-step">
          {t(view === 'front' ? 'body.stepFront' : 'body.stepSide')}
        </p>
        <IconButton icon="flip" label={t('body.flip')} className="text-white" onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))} />
        <IconButton icon="close" label={t('common.cancel')} className="text-white" onClick={onCancel} />
      </div>
      <div className="relative min-h-0 flex-1">
        <video ref={video} playsInline muted className={`absolute inset-0 h-full w-full object-contain ${mirror}`} />
        <canvas ref={overlay} className={`pointer-events-none absolute inset-0 h-full w-full object-contain ${mirror}`} aria-hidden />
      </div>
      <div className="space-y-3 p-4 pb-safe">
        <p ref={hintEl} role="status" aria-live="polite" data-testid="body-hint" data-status={status} data-hint={hint} className={`rounded-2xl px-4 py-3 text-center text-lg font-semibold ${ok ? 'bg-emerald-700' : 'bg-stone-800'}`}>
          {status === 'starting'
            ? t('body.loading')
            : status === 'cameraError'
              ? t('body.cameraError')
              : status === 'poseError'
                ? t('body.poseError')
                : t(`body.hint.${hint}`)}
        </p>
        <div className="h-1.5 overflow-hidden rounded-full bg-stone-800" aria-hidden>
          <div className="h-full bg-emerald-400 transition-[width]" style={{ width: `${hold * 100}%` }} />
        </div>
        <Button className="w-full" icon="camera" disabled={!ok || status !== 'live'} onClick={() => (takeNow.current = true)}>
          {t('body.shutter')}
        </Button>
      </div>
    </div>
  );
}
