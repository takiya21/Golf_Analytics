import { useCallback, useEffect, useRef, useState } from 'react';

const FRESH_MS = 10000;
const OPTIONS = { enableHighAccuracy: true, timeout: 20000, maximumAge: 1000 };

const toFix = ({ coords }) => ({
  pos: { lat: coords.latitude, lng: coords.longitude },
  accuracy: Number.isFinite(coords.accuracy) ? Math.round(coords.accuracy) : null,
  at: Date.now(),
});

const errorText = (err) => (err?.code === 1
  ? '位置情報の使用が許可されていません。ブラウザの設定で許可してください。'
  : '現在地を取得できません。空の開けた場所で試してください。');

/** 現在地を追い続け、記録した瞬間の位置をすぐ取り出せるようにする */
export function useCurrentPosition() {
  const latestRef = useRef(null);
  const [fix, setFix] = useState(null);
  const [error, setError] = useState(null);

  const accept = useCallback((position) => {
    const next = toFix(position);
    latestRef.current = next;
    setFix(next);
    setError(null);
    return next;
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) {
      setError('この端末では位置情報を使えません。');
      return undefined;
    }
    const id = navigator.geolocation.watchPosition(accept, (e) => setError(errorText(e)), OPTIONS);
    return () => navigator.geolocation.clearWatch(id);
  }, [accept]);

  /** 新しい位置が手元にあればそれを、無ければ測り直して onFix に渡す */
  const capture = useCallback((onFix) => {
    const latest = latestRef.current;
    if (latest && Date.now() - latest.at < FRESH_MS) {
      onFix(latest);
      return;
    }
    navigator.geolocation?.getCurrentPosition((p) => onFix(accept(p)), (e) => setError(errorText(e)), OPTIONS);
  }, [accept]);

  return { fix, error, capture };
}
