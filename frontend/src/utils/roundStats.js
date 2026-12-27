import { COURSE, getPar } from '../data/course';

const sum = (list, key) => list.reduce((total, x) => total + (x[key] || 0), 0);
const average = (list, key) => (list.length > 0 ? sum(list, key) / list.length : null);
const fixed = (value, digits = 1) => (value === null ? '-' : value.toFixed(digits));

/** count / total を "12.3" の形で返す。母数が 0 なら null */
export const percent = (count, total) => (total > 0 ? ((count / total) * 100).toFixed(1) : null);

/** 割合の表示用。null は "-" */
export const formatPercent = (value) => (value === null || value === undefined ? '-' : `${value}%`);

export const hasPutts = (hole) => hole.putts !== undefined && hole.putts !== null;

/** フェアウェイキープ率の対象か（Par3 と未入力は対象外） */
export const countsForFairway = (hole, par) => par !== 3 && !!hole.fairway_kept && hole.fairway_kept !== '-';

/**
 * グリーンに乗るまでの打数で分類する。パット未入力なら判定できないので null
 * @returns {'par'|'bogey'|'other'|null}
 */
export function greenResult(hole, par) {
  if (!hasPutts(hole)) return null;
  const shots = hole.score - hole.putts;
  if (shots <= par - 2) return 'par';
  return shots === par - 1 ? 'bogey' : 'other';
}

/** スコアが入力済みのホールを { ...hole, number, par } の一覧で返す */
export function playedHoles(holes) {
  return COURSE.holes
    .filter(({ hole_number: n }) => holes?.[n]?.score)
    .map(({ hole_number: n }) => ({ ...holes[n], number: n, par: getPar(n) }));
}

/** 1ラウンド分のホールデータを集計する */
export function summarizeHoles(holes) {
  const played = playedHoles(holes);
  const fairway = played.filter((h) => countsForFairway(h, h.par));
  const fairwayKept = fairway.filter((h) => h.fairway_kept === '〇').length;
  const out = played.filter((h) => h.number <= 9);
  const inn = played.filter((h) => h.number >= 10);
  return {
    holeCount: played.length,
    isComplete: played.length === COURSE.holes.length,
    totalPar: sum(played, 'par'),
    totalScore: sum(played, 'score'),
    totalPutts: sum(played, 'putts'),
    puttHoles: played.filter(hasPutts).length,
    fairwayKept,
    fairwayTotal: fairway.length,
    fairwayRate: percent(fairwayKept, fairway.length),
    outScore: out.length === 9 ? sum(out, 'score') : null,
    inScore: inn.length === 9 ? sum(inn, 'score') : null,
  };
}

/**
 * 全ラウンドの基本統計。
 * スコアは途中までのラウンドを混ぜると比べられないので、18ホール完了分だけで計算する。
 */
export function summarizeRounds(summaries) {
  const complete = summaries.filter((r) => r.isComplete);
  const scores = complete.map((r) => r.totalScore);
  const withPutts = complete.filter((r) => r.puttHoles === r.holeCount);
  return {
    totalRounds: summaries.length,
    completeRounds: complete.length,
    avgScore: fixed(average(complete, 'totalScore')),
    bestScore: scores.length > 0 ? Math.min(...scores) : '-',
    worstScore: scores.length > 0 ? Math.max(...scores) : '-',
    avgPutts: fixed(average(withPutts, 'totalPutts')),
    fairwayRate: percent(sum(summaries, 'fairwayKept'), sum(summaries, 'fairwayTotal')),
    avgOut: fixed(average(summaries.filter((r) => r.outScore !== null), 'outScore')),
    avgIn: fixed(average(summaries.filter((r) => r.inScore !== null), 'inScore')),
  };
}
