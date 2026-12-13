import { useEffect, useRef, useState } from 'react';

export interface UseWakeLockResult {
  isSupported: boolean;
  isActive: boolean;
}

/**
 * Keeps the screen awake via the Screen Wake Lock API while `enabled` is true.
 * Automatically re-acquires the lock when returning to the foreground on iOS Safari PWA.
 */
export function useWakeLock(enabled: boolean): UseWakeLockResult {
  const isSupported =
    typeof navigator !== 'undefined' &&
    'wakeLock' in navigator &&
    typeof navigator.wakeLock?.request === 'function';

  const [isActive, setIsActive] = useState(false);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    if (!isSupported) {
      setIsActive(false);
      return;
    }

    let cancelled = false;

    const releaseCurrent = async () => {
      const current = sentinelRef.current;
      sentinelRef.current = null;
      if (current && !current.released) {
        try {
          await current.release();
        } catch {
          // Ignore release failures when already released by the OS
        }
      }
      if (!cancelled) {
        setIsActive(false);
      }
    };

    const requestLock = async () => {
      if (cancelled || !enabled) return;
      if (document.visibilityState !== 'visible') return;
      if (sentinelRef.current && !sentinelRef.current.released) return;

      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          void sentinel.release().catch(() => {});
          return;
        }
        sentinelRef.current = sentinel;
        setIsActive(true);

        const handleRelease = () => {
          sentinel.removeEventListener('release', handleRelease);
          if (sentinelRef.current === sentinel) {
            sentinelRef.current = null;
          }
          if (!cancelled) {
            setIsActive(false);
          }
        };
        sentinel.addEventListener('release', handleRelease);
      } catch {
        // Browser denied wake lock (e.g. low power mode or background tab) — silent fallback
        if (!cancelled) {
          setIsActive(false);
        }
      }
    };

    if (enabled) {
      void requestLock();
    } else {
      void releaseCurrent();
    }

    // Mandatory iPhone (iOS Safari PWA) fix: re-acquire wake lock when returning to foreground
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && enabled) {
        void requestLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void releaseCurrent();
    };
  }, [enabled, isSupported]);

  return { isSupported, isActive };
}
