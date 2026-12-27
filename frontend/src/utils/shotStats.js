import { POSITIONS, SLOPES, SHOT_RESULTS } from '../constants/shot';
import { shotDistanceYards } from './geo';

const rate = (count, total) => (total > 0 ? Math.round((count / total) * 100) : 0);
const goodCount = (results) => (results.good || 0) + (results.cup_in || 0);
const missCount = (results) => (results.fat || 0) + (results.thin || 0) + (results.shank || 0);
const byCountDesc = (a, b) => b.count - a.count;

/** 1ホール・1日分のショットに、次の地点までの飛距離を付ける */
export function withDistances(shots) {
  return shots.map((shot, i) => ({ ...shot, distance: shotDistanceYards(shot, shots[i + 1]) }));
}

/** getKeys(shot) が返すキーごとに、回数と結果の内訳を数える */
function groupByKeys(shots, getKeys) {
  const groups = {};
  shots.forEach((shot) => {
    getKeys(shot).forEach((key) => {
      groups[key] ??= { count: 0, results: {}, shots: [] };
      const g = groups[key];
      g.count++;
      g.shots.push(shot);
      if (shot.shotResult) g.results[shot.shotResult] = (g.results[shot.shotResult] || 0) + 1;
    });
  });
  return Object.entries(groups);
}

/** クラブ別の飛距離と成功率（OB・ペナルティは飛距離に含めない） */
export function analyzeClubs(shots) {
  return groupByKeys(shots, (s) => (s.club ? [s.club] : []))
    .map(([club, { count, results, shots: clubShots }]) => {
      const d = clubShots
        .filter((s) => s.distance !== null && s.shotType !== 'ob' && s.shotType !== 'penalty')
        .map((s) => s.distance);
      const avg = d.length > 0 ? Math.round(d.reduce((a, b) => a + b, 0) / d.length) : 0;
      return {
        club,
        count,
        avg,
        max: d.length > 0 ? Math.max(...d) : 0,
        min: d.length > 0 ? Math.min(...d) : 0,
        stdDev: d.length >= 2 ? Math.round(Math.sqrt(d.reduce((sum, x) => sum + (x - avg) ** 2, 0) / d.length)) : 0,
        goodRate: rate(goodCount(results), count),
        missRate: rate(missCount(results), count),
      };
    })
    .sort((a, b) => b.avg - a.avg);
}

/** 地点状況別の回数と成功率 */
export function analyzePositions(shots) {
  return groupByKeys(shots, (s) => (s.positionType ? [s.positionType] : []))
    .map(([position, { count, results }]) => ({
      position,
      ...(POSITIONS[position] || { label: position, icon: '📍' }),
      count,
      goodRate: rate(goodCount(results), count),
      results,
    }))
    .sort(byCountDesc);
}

/** 傾斜別の回数・成功率・結果の内訳 */
export function analyzeSlopes(shots) {
  return groupByKeys(shots, (s) => s.slopes || [])
    .map(([slope, { count, results }]) => ({
      slope,
      ...(SLOPES[slope] || { label: slope, icon: '' }),
      count,
      goodRate: rate(goodCount(results), count),
      missRate: rate(missCount(results), count),
      resultBreakdown: Object.entries(results)
        .map(([result, n]) => {
          const { label, icon, color } = SHOT_RESULTS[result] || { label: result, icon: '❓', color: '#999' };
          return { result, label, icon, color, count: n, rate: rate(n, count) };
        })
        .sort(byCountDesc),
    }))
    .sort(byCountDesc);
}

/** ショット結果の割合 */
export function analyzeResults(shots) {
  const groups = groupByKeys(shots, (s) => (s.shotResult ? [s.shotResult] : []));
  const total = groups.reduce((sum, [, g]) => sum + g.count, 0);
  return groups
    .map(([result, { count }]) => {
      const { label, icon, color } = SHOT_RESULTS[result] || { label: result, icon: '❓', color: '#999' };
      return { result, name: `${icon} ${label}`, count, percentage: rate(count, total), color };
    })
    .sort(byCountDesc);
}
