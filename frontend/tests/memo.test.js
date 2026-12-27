import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isScorable } from '../src/constants/shot';
import { findLastRecordedHole, saveShotLog } from '../src/storage/shotLogs';
import { applyShotLogToRounds } from '../src/utils/shotLogSync';
import { appendMemo, recordedItems } from '../src/utils/memo';
import { IDLE_LIMIT_MS, isSpeechSupported, startSpeech } from '../src/utils/speech';
import { installLocalStorage } from './helpers';

const D = '2026-12-01';
const drive = { club: '1W', positionType: 'tee', shotType: 'normal' };
const memoOnly = { club: '', memo: '残り150', shotType: 'normal' };

beforeEach(installLocalStorage);

describe('メモだけのショット', () => {
  it('クラブ未入力がある間はスコアを作らず、そろったら作る', () => {
    expect(isScorable([], D)).toBe(false);
    expect(applyShotLogToRounds([], 1, { [D]: [drive, memoOnly] }, [D])).toEqual([]);
    const done = applyShotLogToRounds([], 1, { [D]: [drive, { ...memoOnly, club: '7I' }] }, [D]);
    expect(done[0].holes[1].score).toBe(2);
  });
  it('途中のホールのスコアは外すが、手入力のスコアには触れない', () => {
    const auto = applyShotLogToRounds([], 1, { [D]: [drive] }, [D]);
    expect(applyShotLogToRounds(auto, 1, { [D]: [drive, memoOnly] }, [D])).toEqual([]);
    const manual = [{ id: 1, play_date: D, holes: { 1: { score: 5 } } }];
    expect(applyShotLogToRounds(manual, 1, { [D]: [memoOnly] }, [D])).toBe(manual);
  });
  it('その日に最後に記録したホールを返す', () => {
    expect(findLastRecordedHole(D)).toBe(null);
    saveShotLog(9, { [D]: [{ recordedAt: '2026-12-01T01:00:00Z' }] });
    saveShotLog(2, { [D]: [{ recordedAt: '2026-12-01T03:00:00Z' }] });
    saveShotLog(5, { '2026-12-02': [{ recordedAt: '2026-12-02T03:00:00Z' }] });
    expect(findLastRecordedHole(D)).toBe(2);
  });
});

describe('記録項目の目安', () => {
  const items = (memo, rest) => recordedItems({ memo, ...rest });
  it('話した内容から、触れた項目を判定する', () => {
    expect(items('残り150、左足下がりのラフ、7番、ピン右狙い')).toEqual(['club', 'remaining', 'lie', 'slope', 'target']);
    expect(items('逆目でアゲンスト、ダフって右')).toEqual(['grass', 'wind', 'result']);
    expect(items('')).toEqual([]);
    expect(recordedItems({ club: '1W' })).toEqual(['club']); // メモの無い以前の記録
  });
  it('狙いや距離で言った「グリーン」はライと見なさない', () => {
    expect(items('グリーン左狙い')).toEqual(['target']);
    expect(items('グリーンまで残り150')).toEqual(['remaining']);
    expect(items('フェアウェイから')).toEqual(['lie']);
  });
  it('詳細で入力した項目も記録済みとする', () => {
    expect(items('', { club: '7I', positionType: 'rough', slopes: ['flat'], shotResult: 'fat' })).toEqual(['club', 'lie', 'slope', 'result']);
  });
});

describe('音声認識', () => {
  let recs;
  let cb;
  let failStart; // true なら次の start() を1回だけ失敗させる
  const rec = () => recs.at(-1);
  const say = (...texts) => rec().onresult({ results: texts.map((t) => [{ transcript: t }]) });
  const end = (ms = 5000) => { vi.advanceTimersByTime(ms); rec().onend(); };
  beforeEach(() => {
    vi.useFakeTimers();
    recs = [];
    failStart = false;
    cb = { onText: vi.fn(), onError: vi.fn(), onEnd: vi.fn() };
    globalThis.webkitSpeechRecognition = class {
      constructor() { recs.push(this); this.stop = vi.fn(); this.abort = vi.fn(); }
      start() {
        if (!failStart) return;
        failStart = false;
        throw new Error('busy');
      }
    };
  });
  afterEach(() => { delete globalThis.webkitSpeechRecognition; vi.useRealTimers(); });

  it('対応の有無を判定し、メモの後ろに足す', () => {
    expect(isSpeechSupported()).toBe(true);
    delete globalThis.webkitSpeechRecognition;
    expect(isSpeechSupported()).toBe(false);
    expect(appendMemo('', '残り150')).toBe('残り150');
    expect(appendMemo('残り150', 'ダフった')).toBe('残り150、ダフった');
  });
  it('黙って認識が切れても再開し、前の文を残して続ける', () => {
    const s = startSpeech(cb);
    say('残り'); say('残り150'); end();
    rec().onerror({ error: 'no-speech' }); end();
    say('ラフ', 'から');
    expect(recs).toHaveLength(3);
    expect(cb.onText).toHaveBeenLastCalledWith('残り150、ラフから');
    expect(cb.onEnd).not.toHaveBeenCalled();
    s.stop(); end(10);
    expect(cb.onEnd).toHaveBeenCalledTimes(1);
    expect(cb.onError).not.toHaveBeenCalled();
    expect(recs).toHaveLength(3);
  });
  it('終了の合図が届かない端末でも、止めれば終わる', () => {
    startSpeech(cb).stop();
    vi.advanceTimersByTime(2000);
    expect(cb.onEnd).toHaveBeenCalledTimes(1);
    rec().onend();
    expect(cb.onEnd).toHaveBeenCalledTimes(1);
  });
  it('許可がない・声がないまま・すぐ切れ続ける場合は、理由を伝えて終わる', () => {
    startSpeech(cb);
    rec().onerror({ error: 'not-allowed' }); end(10);
    expect(cb.onError.mock.calls[0][0]).toContain('マイク');
    startSpeech(cb); end(IDLE_LIMIT_MS);
    expect(cb.onError.mock.calls[1][0]).toContain('2分間');
    startSpeech(cb);
    for (let i = 0; i < 5; i++) end(10);
    expect(cb.onError.mock.calls[2][0]).toContain('続けられません');
    expect(cb.onEnd).toHaveBeenCalledTimes(3);
  });
  it('再開に失敗したら少し待って試し直し、待つ間も止められる', () => {
    const s = startSpeech(cb);
    failStart = true; end();
    expect(recs).toHaveLength(2);
    vi.advanceTimersByTime(300);
    expect(recs).toHaveLength(3);
    say('続き');
    expect(cb.onText).toHaveBeenLastCalledWith('続き');
    failStart = true; end(); s.stop();
    expect(cb.onEnd).toHaveBeenCalledTimes(1);
  });
  it('中止後は何も渡さない', () => {
    const s = startSpeech(cb);
    s.abort(); say('後から'); rec().onend();
    expect(cb.onText).not.toHaveBeenCalled();
    expect(cb.onEnd).not.toHaveBeenCalled();
    expect(recs).toHaveLength(1);
  });
});
