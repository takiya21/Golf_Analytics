import { useEffect } from 'react';

/** active の間、画面が自動で消えないようにする（消えると音声認識も止まるため）。非対応の端末では何もしない */
export function useWakeLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return undefined;
    let released = false;
    let lock = null;
    navigator.wakeLock.request('screen').then((l) => {
      if (released) l.release();
      else lock = l;
    }).catch(() => {});
    return () => {
      released = true;
      lock?.release().catch(() => {});
    };
  }, [active]);
}
