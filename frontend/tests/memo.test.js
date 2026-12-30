import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isScorable } from '../src/constants/shot';
import { findLastRecordedHole, saveShotLog } from '../src/storage/shotLogs';
import { applyShotLogToRounds } from '../src/utils/shotLogSync';
import { appendMemo } from '../src/utils/memo';
import { findResultPending, missingItems, shotTags, toggleOutcome } from '../src/utils/shotTags';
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

describe('記録した項目の表示', () => {
  it('入力済みの項目と、まだの項目を分ける', () => {
    const shot = { club: '7I', remainingYd: 150, positionType: 'rough', slopes: ['downhill'], wind: ['against'], shotResult: 'fat', outcomes: ['right'] };
    expect(shotTags(shot).map((t) => t.text)).toEqual(['7I', '残り150yd', 'ラフ', '左足下がり', '風 アゲンスト', 'ダフり・右へ']);
    expect(missingItems(shot)).toEqual(['芝', '狙い']);
    expect(missingItems({ club: 'PT' })).toEqual([]);
    expect(missingItems({ club: '1W', positionType: 'tee' })).toEqual(['風', '狙い']);
  });
  it('結果がまだのショットを、新しい順に知らせる。パットは除く', () => {
    const shots = [{ id: 'a', club: '1W' }, { id: 'b', club: '7I' }, { id: 'c', club: 'PT' }];
    expect(findResultPending(shots).id).toBe('b');
    shots[1].outcomes = ['on'];
    expect(findResultPending(shots).id).toBe('a');
    shots[0].penalty = 'ob_replay';
    expect(findResultPending(shots)).toBeUndefined();
  });
  it('両立しない行き先は入れ替え、もう一度押すと消す', () => {
    expect(toggleOutcome(['left', 'short'], 'right')).toEqual(['short', 'right']);
    expect(toggleOutcome(['left', 'short'], 'short')).toEqual(['left']);
    expect(toggleOutcome(undefined, 'on')).toEqual(['on']);
  });
  it('項目の少ない以前の記録も表示できる', () => {
    expect(shotTags({ club: '1W', lie: 'ティー' }).map((t) => t.text)).toEqual(['1W', 'ティー']);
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
