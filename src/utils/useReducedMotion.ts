import { useEffect, useState } from 'react';
import { useGameStore } from '../store/useGameStore';

export function useOsReducedMotion(): boolean {
  const [osReduced, setOsReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => {
      setOsReduced(event.matches);
    };
    setOsReduced(mq.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return osReduced;
}

export function useEffectiveReducedMotion(): boolean {
  const settingReduced = useGameStore((s) => s.progress.settings.reducedMotion);
  const osReduced = useOsReducedMotion();
  return settingReduced || osReduced;
}

