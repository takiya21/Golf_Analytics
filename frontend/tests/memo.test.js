import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isScorable } from '../src/constants/shot';
import { findLastRecordedHole, saveShotLog } from '../src/storage/shotLogs';
import { applyShotLogToRounds } from '../src/utils/shotLogSync';
import { appendMemo, isSpeechSupported, startSpeech } from '../src/utils/speech';
import { installLocalStorage } from './helpers';

const D = '2026-12-01';
const drive = { club: '1W', positionType: 'tee', shotType: 'normal' };
const memoOnly = { club: '', memo: '残り150', shotType: 'normal' };

beforeEach(installLocalStorage);

describe('メモだけのショット', () => {
  it('クラブ未入力がある間はスコアを作らず、そろったら作る', () => {
    expect(isScorable([])).toBe(false);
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

describe('音声認識', () => {
  let rec;
  beforeEach(() => {
    globalThis.webkitSpeechRecognition = class {
      constructor() { rec = this; this.start = vi.fn(); this.stop = vi.fn(); this.abort = vi.fn(); }
    };
  });
  afterEach(() => { delete globalThis.webkitSpeechRecognition; });
  const say = (...texts) => rec.onresult({ results: texts.map((t) => [{ transcript: t }]) });

  it('対応の有無を判定し、メモの後ろに足す', () => {
    expect(isSpeechSupported()).toBe(true);
    delete globalThis.webkitSpeechRecognition;
    expect(isSpeechSupported()).toBe(false);
    expect(appendMemo('', '残り150')).toBe('残り150');
    expect(appendMemo('残り150', 'ダフった')).toBe('残り150、ダフった');
  });
  it('途中経過を渡し、エラーを日本語にし、中止後は何も渡さない', () => {
    const cb = { onText: vi.fn(), onError: vi.fn(), onEnd: vi.fn() };
    const s = startSpeech(cb);
    say('残り'); say('残り150', 'ラフ');
    expect(cb.onText.mock.calls).toEqual([['残り'], ['残り150ラフ']]);
    rec.onerror({ error: 'not-allowed' });
    expect(cb.onError.mock.calls[0][0]).toContain('マイク');
    s.abort(); say('後から'); rec.onend();
    expect(cb.onText).toHaveBeenCalledTimes(2);
    expect(cb.onEnd).not.toHaveBeenCalled();
  });
});
