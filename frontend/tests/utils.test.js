import { describe, expect, it } from 'vitest';
import { formatDateLabel, toLocalDateString } from '../src/utils/date';
import { calcBearing, calcDistanceMeters, offsetPosition, shotDistanceYards, zoomToFit } from '../src/utils/geo';
import { scoreMark, toCardRows } from '../src/utils/scoreCard';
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
  it('ティーからグリーンの直線距離が、ヤード表示と大きく違わない', () => {
    COURSE.holes.forEach(({ hole_number: n, yardage }) => {
      const { tee, green } = HOLE_COORDINATES[n];
      const ratio = shotDistanceYards({ pos: tee }, { pos: green }) / yardage;
      expect(ratio, `Hole ${n}`).toBeGreaterThan(0.8); // 曲がったホールは直線のほうが短い
      expect(ratio, `Hole ${n}`).toBeLessThan(1.05);
    });
  });
  it('Par4・Par5 には、ティーから約240ydで、道のりがヤード表示と合う中間地点がある', () => {
    COURSE.holes.forEach(({ hole_number: n, par, yardage }) => {
      const { tee, layup, green } = HOLE_COORDINATES[n];
      expect(Boolean(layup), `Hole ${n}`).toBe(par > 3);
      if (!layup) return;
      const first = shotDistanceYards({ pos: tee }, { pos: layup });
      const ratio = (first + shotDistanceYards({ pos: layup }, { pos: green })) / yardage;
      expect(Math.abs(first - 240), `Hole ${n}`).toBeLessThanOrEqual(5);
      expect(ratio, `Hole ${n}`).toBeGreaterThan(0.8);
      expect(ratio, `Hole ${n}`).toBeLessThan(1.05);
    });
  });
  it('別のホールと同じ場所が登録されていない', () => {
    ['tee', 'green'].forEach((kind) => {
      COURSE.holes.forEach(({ hole_number: a }) => {
        COURSE.holes.filter(({ hole_number: b }) => b > a).forEach(({ hole_number: b }) => {
          const gap = shotDistanceYards({ pos: HOLE_COORDINATES[a][kind] }, { pos: HOLE_COORDINATES[b][kind] });
          expect(gap, `${a}番と${b}番の${kind}`).toBeGreaterThan(10);
        });
      });
    });
  });
});

describe('地図の表示範囲', () => {
  it('距離が2倍になると、ズームが1段下がる', () => {
    expect(zoomToFit(200, 34.88, 400) - zoomToFit(400, 34.88, 400)).toBeCloseTo(1);
  });
  it('ズーム17で400pxに収まる距離は、緯度35度付近で約392m', () => {
    expect(zoomToFit(392, 34.88, 400)).toBeCloseTo(17, 1);
  });
  it('高さが足りなくても有限の値を返す', () => {
    expect(Number.isFinite(zoomToFit(calcDistanceMeters(34.88, 137.67, 34.89, 137.67), 34.88, -20))).toBe(true);
  });
});

describe('地図の中心をずらす', () => {
  it('指定した向きと距離だけ動く', () => {
    const from = { lat: 34.88, lng: 137.67 };
    const to = offsetPosition(from, 200, 300, 0);
    expect(calcDistanceMeters(from.lat, from.lng, to.lat, to.lng)).toBeCloseTo(300, 0);
    expect(calcBearing(from.lat, from.lng, to.lat, to.lng)).toBeCloseTo(200, 0);
  });
  it('right は進む向きの右手になる', () => {
    const from = { lat: 34.88, lng: 137.67 };
    const to = offsetPosition(from, 0, 0, 100);
    expect(calcBearing(from.lat, from.lng, to.lat, to.lng)).toBeCloseTo(90, 0);
  });
});

describe('スコアカード', () => {
  it('Par との差で印が決まる', () => {
    expect([2, 3, 4, 5, 6, 7].map((s) => scoreMark(s, 4))).toEqual(['eagle', 'birdie', null, 'bogey', 'double', null]);
    expect(scoreMark(null, 4)).toBe(null);
  });
  it('未入力のホールがある段は合計を出さない', () => {
    const holes = Object.fromEntries(COURSE.holes.slice(0, 10).map((h) => [h.hole_number, { score: h.par }]));
    const [out, inn] = toCardRows(COURSE.holes, holes);
    expect([out.score, out.par, inn.score, inn.par]).toEqual([36, 36, null, 36]);
  });
});
