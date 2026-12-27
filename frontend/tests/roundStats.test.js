import { describe, expect, it } from 'vitest';
import { COURSE } from '../src/data/course';
import { greenResult, summarizeHoles, summarizeRounds } from '../src/utils/roundStats';
import { calcHoleStats } from '../src/utils/holeStats';

const fullRound = (over) => Object.fromEntries(
  COURSE.holes.map((h) => [h.hole_number, { score: h.par + over, putts: 2 }])
);

describe('ラウンド集計', () => {
  it('FWキープ率は Par3 と未入力を除いて計算する', () => {
    const s = summarizeHoles({
      1: { score: 4, putts: 2, fairway_kept: '〇' },
      2: { score: 5, putts: 2, fairway_kept: '左' },
      3: { score: 3, putts: 2, fairway_kept: '左' }, // Par3
      4: { score: 5, putts: 2, fairway_kept: '' },
    });
    expect(s).toMatchObject({ holeCount: 4, fairwayKept: 1, fairwayTotal: 2, fairwayRate: '50.0', totalPar: 15 });
  });
  it('ベスト・平均スコアに途中までのラウンドを含めない', () => {
    const s = summarizeRounds([fullRound(1), fullRound(0), { 1: { score: 4, putts: 2 } }].map(summarizeHoles));
    expect(s).toMatchObject({ totalRounds: 3, completeRounds: 2, bestScore: 72, worstScore: 90, avgScore: '81.0', avgPutts: '36.0' });
  });
  it('完了したラウンドが無ければ "-" を返す', () => {
    expect(summarizeRounds([summarizeHoles({ 1: { score: 4 } })])).toMatchObject({ bestScore: '-', avgScore: '-', avgPutts: '-' });
    expect(summarizeRounds([])).toMatchObject({ totalRounds: 0, bestScore: '-', fairwayRate: null });
  });
});

describe('パーオン', () => {
  it('乗るまでの打数で判定し、パット未入力なら判定しない', () => {
    expect(greenResult({ score: 4, putts: 2 }, 4)).toBe('par');
    expect(greenResult({ score: 5, putts: 2 }, 4)).toBe('bogey');
    expect(greenResult({ score: 6, putts: 2 }, 4)).toBe('other');
    expect(greenResult({ score: 4 }, 4)).toBeNull();
  });
  it('ホール別統計は未入力の回を母数に含めない', () => {
    const s = calcHoleStats([{ score: 4, putts: 2 }, { score: 5 }], 4);
    expect(s).toMatchObject({ parOnRate: '100.0', avgPutts: '2.00', avgScore: '4.50', roundCount: 2 });
  });
});
