import { useSyncExternalStore } from 'react';

// Chrome on Android fires `beforeinstallprompt` once, early. We keep it so
// the "Install app" button in Me can show the install dialog later.

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    notify();
  });
  addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
}

export function useInstallPrompt(): (() => Promise<void>) | null {
  const ev = useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    () => deferred,
    () => null,
  );
  if (!ev) return null;
  return async () => {
    await ev.prompt();
    await ev.userChoice;
    deferred = null;
    notify();
  };
}
