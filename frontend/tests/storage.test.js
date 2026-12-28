import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadRounds, saveRounds } from '../src/storage/rounds';
import { loadLayups, saveLayup } from '../src/storage/layups';
import { loadShotLog } from '../src/storage/shotLogs';
import { createBackup, parseBackup, restoreBackup } from '../src/storage/backup';
import { applyShotLogToRounds } from '../src/utils/shotLogSync';
import { installLocalStorage } from './helpers';

const D = '2026-12-01';
const shot = (club, positionType) => ({ club, positionType, shotType: club === 'PT' ? 'putt' : 'normal' });
const log = { [D]: [shot('1W', 'tee'), shot('7I', 'rough'), shot('PT', 'green')] };

beforeEach(() => {
  installLocalStorage();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('ショットログの反映', () => {
  it('ラウンドが無ければ作り、方向の分からないミスは「外れ」にする', () => {
    const [round] = applyShotLogToRounds([], 1, log, [D]);
    expect(round.play_date).toBe(D);
    expect(round.holes[1]).toMatchObject({ score: 3, putts: 1, first_club: '1W', fairway_kept: '外れ', penalty_count: 0 });
  });
  it('Par3 では FWキープを記録しない', () => {
    expect(applyShotLogToRounds([], 3, log, [D])[0].holes[3].fairway_kept).toBe('');
  });
  it('手入力・手直ししたホールは上書きしない', () => {
    const rounds = [{ id: 1, play_date: D, holes: { 1: { score: 9 } } }];
    expect(applyShotLogToRounds(rounds, 1, log, [D])).toBe(rounds);
  });
  it('変更していない日付には触れない（削除したラウンドを復活させない）', () => {
    expect(applyShotLogToRounds([], 1, log, [])).toEqual([]);
  });
  it('ログが空になったら自動記録のスコアも消える', () => {
    const rounds = applyShotLogToRounds([], 1, log, [D]);
    expect(applyShotLogToRounds(rounds, 1, {}, [D])).toEqual([]);
    const mixed = [{ ...rounds[0], holes: { ...rounds[0].holes, 2: { score: 5 } } }];
    expect(applyShotLogToRounds(mixed, 1, {}, [D])[0].holes).toEqual({ 2: { score: 5 } });
  });
  it('日付不明の旧ログからはスコアを作らない', () => {
    expect(applyShotLogToRounds([], 1, { unknown: log[D] }, ['unknown'])).toEqual([]);
  });
});

describe('保存データ', () => {
  it('壊れたデータは退避して、空として扱う', () => {
    localStorage.setItem('golfys_rounds', '{bad');
    expect(loadRounds()).toEqual([]);
    expect(localStorage.getItem('golfys_rounds__corrupt')).toBe('{bad');
  });
  it('旧バージョンの表記を読み替える', () => {
    saveRounds([{ id: 1, holes: {
      1: { score: 4, first_club: 'ドライバー', fairway_kept: '左' },
      2: { score: 4, first_club: '-', fairway_kept: '左', penalty_count: 1, _from_shotlog: true },
    } }]);
    const { holes } = loadRounds()[0];
    expect(holes[1]).toMatchObject({ first_club: '1W', fairway_kept: '左' });
    expect(holes[2]).toMatchObject({ first_club: '', fairway_kept: '外れ', penalty_count: 0 });
  });
  it('旧形式のショットログ（配列）を読める', () => {
    localStorage.setItem('golfys_shotlog_1', JSON.stringify(log[D]));
    expect(loadShotLog(1).unknown).toHaveLength(3);
  });
});

describe('動かした中間地点', () => {
  const pos = { lat: 34.88, lng: 137.67 };
  it('ホールごとに保存し、そのホールだけ元に戻せる', () => {
    saveLayup(1, pos);
    saveLayup(10, pos);
    expect(loadLayups()).toEqual({ 1: pos, 10: pos });
    expect(saveLayup(1, null)).toEqual({ 10: pos });
    expect(loadLayups()).toEqual({ 10: pos });
  });
  it('位置として使えない値は無視する', () => {
    localStorage.setItem('golfys_layups', JSON.stringify({ 1: { lat: 'x' }, 2: null, 4: pos }));
    expect(loadLayups()).toEqual({ 4: pos });
  });
  it('バックアップに含まれる', () => {
    saveLayup(1, pos);
    expect(JSON.parse(createBackup()).data).toHaveProperty('golfys_layups');
  });
});

describe('バックアップ', () => {
  it('書き出して読み込むと元に戻り、無関係なデータは残る', () => {
    saveRounds([{ id: 1, holes: {} }]);
    localStorage.setItem('golfys_green_notes_1', '右奥は速い');
    localStorage.setItem('other', 'x');
    const text = createBackup();
    saveRounds([]);
    localStorage.setItem('golfys_shotlog_1', '{}');
    const { data, roundCount } = parseBackup(text);
    restoreBackup(data);
    expect(roundCount).toBe(1);
    expect(loadRounds()).toHaveLength(1);
    expect(localStorage.getItem('golfys_green_notes_1')).toBe('右奥は速い');
    expect(localStorage.getItem('golfys_shotlog_1')).toBeNull();
    expect(localStorage.getItem('other')).toBe('x');
  });
  it('別のファイルや不正な内容は拒否する', () => {
    expect(() => parseBackup('abc')).toThrow();
    expect(() => parseBackup('{"app":"x","data":{}}')).toThrow();
    expect(() => parseBackup('{"app":"golfys","data":{"evil":"1"}}')).toThrow();
    expect(() => parseBackup('{"app":"golfys","data":{"golfys_rounds":"{bad"}}')).toThrow();
  });
});
