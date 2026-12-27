import { describe, expect, it } from 'vitest';
import { formatDateLabel, toLocalDateString } from '../src/utils/date';
import { shotDistanceYards } from '../src/utils/geo';
import { parseCount } from '../src/utils/number';
import { analyzeClubs, analyzePositions, analyzeResults, withDistances } from '../src/utils/shotStats';
import { COURSE } from '../src/data/course';
import { HOLE_COORDINATES } from '../src/data/courseCoordinates';

describe('日付', () => {
  it('日本の朝9時前でも当日の日付になる', () => {
    expect(toLocalDateString(new Date('2026-12-27T07:30:00+09:00'))).toBe('2026-12-27');
  });
  it('日付でない値は「日付不明」と表示する', () => {
    expect(formatDateLabel('unknown')).toBe('日付不明');
    expect(formatDateLabel('2026-12-27')).toBe('12/27(日)');
  });
});

describe('入力値', () => {
  it('空欄と 0 を区別する', () => {
    expect(parseCount('')).toBeUndefined();
    expect(parseCount('0')).toBe(0);
    expect(parseCount('5')).toBe(5);
  });
});

describe('ショット分析', () => {
  const tee = { ...HOLE_COORDINATES[3].tee };
  const green = { ...HOLE_COORDINATES[3].green };

  it('位置が欠けたショットは飛距離を null にする', () => {
    expect(shotDistanceYards({ pos: tee }, { pos: undefined })).toBeNull();
    expect(shotDistanceYards({ pos: tee }, undefined)).toBeNull();
  });
  it('次の地点までの距離をクラブ別に集計する', () => {
    const shots = withDistances([
      { club: '7I', pos: tee, positionType: 'tee', shotResult: 'good', shotType: 'normal' },
      { club: 'PT', pos: green, positionType: 'green', shotType: 'putt' },
    ]);
    const iron = analyzeClubs(shots).find((c) => c.club === '7I');
    expect(iron).toMatchObject({ count: 1, avg: 183, goodRate: 100, missRate: 0 });
    expect(analyzePositions(shots)).toHaveLength(2);
    expect(analyzeResults(shots)).toMatchObject([{ result: 'good', percentage: 100 }]);
  });
});

describe('コースデータ', () => {
  it('18ホールで、Par の合計がコースの Par と一致する', () => {
    expect(COURSE.holes).toHaveLength(18);
    expect(COURSE.holes.reduce((s, h) => s + h.par, 0)).toBe(COURSE.par);
  });
  it('直線距離がヤード表示を1割以上超えるホールには、要確認の印がある', () => {
    COURSE.holes.forEach(({ hole_number: n, yardage }) => {
      const c = HOLE_COORDINATES[n];
      const tooLong = shotDistanceYards({ pos: c.tee }, { pos: c.green }) > yardage * 1.1;
      expect(!!c.needsReview, `Hole ${n}`).toBe(tooLong);
    });
  });
});
