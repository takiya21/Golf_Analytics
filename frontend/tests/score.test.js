import { beforeEach, describe, expect, it } from 'vitest';
import { countStrokes, isScorable, numberShots, shotTypeOf } from '../src/constants/shot';
import { attachToShot } from '../src/hooks/useShotLog';
import { loadRounds, saveRounds } from '../src/storage/rounds';
import { loadShotLog, saveShotLog } from '../src/storage/shotLogs';
import { shotDistanceYards } from '../src/utils/geo';
import { collectHoles } from '../src/utils/holeInput';
import { saysOb } from '../src/utils/memo';
import { applyShotLogToRounds } from '../src/utils/shotLogSync';
import { installLocalStorage } from './helpers';

const D = '2026-12-29';
const OLD = '2026-12-27';
const drive = { club: '1W', positionType: 'tee' };
const iron = { club: '7I', positionType: 'fairway' };
const putt = { club: 'PT', positionType: 'green' };
const scoreOf = (shots, hole = 1) => applyShotLogToRounds([], hole, { [D]: shots }, [D])[0]?.holes[hole];

beforeEach(installLocalStorage);

describe('ホールアウト', () => {
  it('途中のホールはスコアに数えず、ホールアウトしたら数える', () => {
    expect(scoreOf([drive, iron])).toBeUndefined();
    expect(scoreOf([drive, iron, { ...putt, holedOut: true }])).toMatchObject({ score: 3, putts: 1 });
    expect(scoreOf([drive, { ...iron, shotResult: 'cup_in' }]).score).toBe(2);
  });
  it('ホールアウトの後に打数を足すと、途中に戻る', () => {
    expect(isScorable([drive, { ...putt, holedOut: true }, putt], D)).toBe(false);
  });
  it('印が無かった頃の記録は、これまでどおり数える', () => {
    expect(isScorable([drive, iron], OLD)).toBe(true);
    expect(isScorable([drive, iron], 'unknown')).toBe(true);
    expect(isScorable([], OLD)).toBe(false);
  });
});

describe('OB・罰打', () => {
  const done = { ...putt, holedOut: true };
  it('打ち直しは+1、前方からは+2をスコアに足す', () => {
    expect(scoreOf([{ ...drive, penalty: 'ob_replay', shotType: 'ob' }, drive, done]))
      .toMatchObject({ score: 4, ob_count: 1, penalty_count: 0, fairway_kept: '外れ' });
    expect(scoreOf([{ ...drive, penalty: 'ob_forward', shotType: 'ob' }, iron, done])).toMatchObject({ score: 5, ob_count: 1 });
  });
  it('池などは OB と分けて数え、読み直しても消えない', () => {
    const rounds = applyShotLogToRounds([], 1, { [D]: [{ ...drive, penalty: 'hazard', shotType: 'penalty' }, iron, done] }, [D]);
    saveRounds(rounds);
    expect(loadRounds()[0].holes[1]).toMatchObject({ score: 4, ob_count: 0, penalty_count: 1 });
  });
  it('何打目かに罰打を含める', () => {
    const shots = [{ ...drive, penalty: 'ob_forward' }, iron, putt];
    expect(numberShots(shots).map((s) => s.number)).toEqual([1, 4, 5]);
    expect(countStrokes(shots)).toBe(5);
  });
  it('以前の「OB/ペナ」の記録は、打数を変えずに OB と数える', () => {
    expect(scoreOf([drive, { club: '1W', positionType: 'ob_penalty', shotType: 'ob' }, done])).toMatchObject({ score: 3, ob_count: 1 });
  });
  it('ショット種別を決め、OBのショットは飛距離を出さない', () => {
    expect(shotTypeOf({ penalty: 'ob_replay', club: '1W' })).toBe('ob');
    expect(shotTypeOf({ penalty: '', club: 'PT' })).toBe('putt');
    const pos = { lat: 34.88, lng: 137.67 };
    expect(shotDistanceYards({ pos, penalty: 'ob_replay' }, { pos })).toBeNull();
  });
  it('メモの OB に気づく', () => {
    expect(saysOb('右にOB')).toBe(true);
    expect(saysOb('右のラフ')).toBe(false);
  });
});

describe('遅れて届いた位置', () => {
  it('ホールを移った後でも、元のホールのショットに保存する', () => {
    saveShotLog(1, { [D]: [{ id: 'a', pos: null, memo: '残り150' }] });
    attachToShot(1, 'a', { pos: { lat: 1, lng: 2 }, accuracy: 6 });
    expect(loadShotLog(1)[D][0]).toMatchObject({ pos: { lat: 1, lng: 2 }, accuracy: 6, memo: '残り150' });
  });
  it('削除済みのショットなら何もしない', () => {
    attachToShot(2, 'x', { accuracy: 6 });
    expect(loadShotLog(2)).toEqual({});
  });
});

describe('手入力', () => {
  it('入れてから消したホールは保存しない', () => {
    expect(collectHoles({ 1: { score: undefined, first_club: '' }, 3: { score: 4 } })).toEqual({ holes: { 3: { score: 4 } }, missing: [] });
  });
  it('スコアだけ抜けているホールを知らせる', () => {
    expect(collectHoles({ 2: { putts: 2 } })).toEqual({ holes: {}, missing: ['2'] });
  });
});
