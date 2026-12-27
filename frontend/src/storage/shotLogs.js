import { readJson, writeJson } from './json';

const keyOf = (holeNumber) => `golfys_shotlog_${holeNumber}`;

/** 日付を持たない旧形式のログを入れておくキー */
export const UNKNOWN_DATE = 'unknown';

/**
 * 1ホール分のショットログを読み込む。
 * 形式: { "YYYY-MM-DD": [shot, ...], ... }
 */
export function loadShotLog(holeNumber) {
  const saved = readJson(keyOf(holeNumber), {}, (v) => v !== null && typeof v === 'object');
  if (Array.isArray(saved)) return saved.length > 0 ? { [UNKNOWN_DATE]: saved } : {};
  return saved;
}

/** 1ホール分のショットログを保存する。成功したら true */
export function saveShotLog(holeNumber, shotLogByDate) {
  return writeJson(keyOf(holeNumber), shotLogByDate);
}

/** その日に最後に記録したホール番号。記録が無ければ null */
export function findLastRecordedHole(date) {
  let last = null;
  for (let hole = 1; hole <= 18; hole++) {
    (loadShotLog(hole)[date] || []).forEach(({ recordedAt }) => {
      if (recordedAt && (!last || recordedAt > last.recordedAt)) last = { hole, recordedAt };
    });
  }
  return last?.hole ?? null;
}
