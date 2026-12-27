const getRecognition = () => globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

export const isSpeechSupported = () => Boolean(getRecognition());

const ERRORS = {
  'not-allowed': 'マイクの使用が許可されていません。ブラウザの設定で許可してください。',
  'service-not-allowed': 'このブラウザでは音声認識を使えません。',
  'audio-capture': 'マイクが見つかりません。',
  network: '通信できず、音声を文字にできませんでした。',
  'no-speech': '声を聞き取れませんでした。',
};

/** 今あるメモの後ろに、聞き取った文を足す */
export const appendMemo = (memo, text) => [memo?.trim(), text.trim()].filter(Boolean).join('、');

/**
 * 音声認識を始める。タップの処理の中で直接呼ぶこと（iOS の制約）。
 * 途中経過も onText に渡す。確定結果が届かない端末があるため、最後の途中経過も残せるようにしている。
 * @returns {{ stop: Function, abort: Function }}
 */
export function startSpeech({ onText, onError, onEnd }) {
  const recognition = new (getRecognition())();
  recognition.lang = 'ja-JP';
  recognition.interimResults = true;
  recognition.continuous = false; // true だと Android で同じ文が重複することがある
  let closed = false;

  recognition.onresult = (e) => {
    if (!closed) onText(Array.from(e.results, (r) => r[0].transcript).join(''));
  };
  recognition.onerror = (e) => {
    if (!closed && e.error !== 'aborted') onError(ERRORS[e.error] || `音声認識に失敗しました（${e.error}）`);
  };
  recognition.onend = () => {
    if (closed) return;
    closed = true;
    onEnd();
  };
  recognition.start();

  return {
    stop: () => recognition.stop(),
    abort: () => { closed = true; recognition.abort(); },
  };
}
