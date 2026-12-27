import { appendMemo } from './memo';

const getRecognition = () => globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

export const isSpeechSupported = () => Boolean(getRecognition());

const ERRORS = {
  'not-allowed': 'マイクの使用が許可されていません。ブラウザの設定で許可してください。',
  'service-not-allowed': 'このブラウザでは音声認識を使えません。',
  'audio-capture': 'マイクが見つかりません。',
  network: '通信できず、音声を文字にできませんでした。',
};

/** これだけ声がなければ終了する（止め忘れで録音し続けないため） */
export const IDLE_LIMIT_MS = 2 * 60 * 1000;
const MAX_QUICK_ENDS = 5;

/**
 * 音声認識を始める。タップの処理の中で直接呼ぶこと（iOS の制約）。
 * ブラウザは少し黙っただけで認識を終えるので、stop() するまで自動で再開し続ける。
 * onText には、開始からの全文を途中経過も含めて渡す。
 * @returns {{ stop: Function, abort: Function }}
 */
export function startSpeech({ onText, onError, onEnd }) {
  const Recognition = getRecognition();
  let active = null;
  let doneText = ''; // 前回までの認識で聞き取った文
  let currentText = '';
  let lastHeardAt = Date.now();
  let quickEnds = 0;
  let stopping = false;
  let closed = false;
  let timer = null;

  const close = () => {
    closed = true;
    clearTimeout(timer);
    globalThis.document?.removeEventListener('visibilitychange', onHidden);
  };
  const finish = (error) => {
    if (closed) return;
    close();
    if (error) onError(error);
    onEnd();
  };

  const listen = () => {
    const recognition = new Recognition();
    const startedAt = Date.now();
    let fatal = null;
    active = recognition;
    recognition.lang = 'ja-JP';
    recognition.interimResults = true;
    recognition.continuous = false; // true だと Android で同じ文が重複することがある

    recognition.onresult = (e) => {
      if (closed || recognition !== active) return;
      currentText = Array.from(e.results, (r) => r[0].transcript).join('');
      if (currentText) lastHeardAt = Date.now();
      onText(appendMemo(doneText, currentText));
    };
    recognition.onerror = (e) => {
      if (e.error === 'no-speech') return; // 黙っていただけ。onend で再開する
      fatal = e.error === 'aborted' ? '聞き取りが中断されました。' : ERRORS[e.error] || `音声認識に失敗しました（${e.error}）。`;
    };
    recognition.onend = () => {
      if (closed || recognition !== active) return;
      quickEnds = !currentText && Date.now() - startedAt < 500 ? quickEnds + 1 : 0;
      doneText = appendMemo(doneText, currentText);
      currentText = '';
      if (stopping) finish();
      else if (fatal) finish(fatal);
      else if (Date.now() - lastHeardAt >= IDLE_LIMIT_MS) finish('2分間声がなかったため、聞き取りを終了しました。');
      else if (quickEnds >= MAX_QUICK_ENDS) finish('聞き取りを続けられませんでした。');
      else restart();
    };
    recognition.start();
  };

  const restart = () => {
    try {
      listen();
    } catch {
      // 終了処理が終わりきっていない端末があるので、少し待ってもう一度だけ試す
      timer = setTimeout(() => {
        timer = null;
        try {
          listen();
        } catch {
          finish('聞き取りを続けられませんでした。');
        }
      }, 300);
    }
  };

  const stop = () => {
    if (closed || stopping) return;
    stopping = true;
    if (timer) {
      finish(); // 再開待ちの間は onend が来ない
      return;
    }
    active.stop();
    timer = setTimeout(() => finish(), 2000); // onend が届かない端末への備え
  };

  // 画面を閉じた・ロックしたら止める
  function onHidden() {
    if (document.hidden) stop();
  }

  listen();
  globalThis.document?.addEventListener('visibilitychange', onHidden);

  return {
    stop,
    abort: () => {
      if (closed) return;
      close();
      active.abort();
    },
  };
}
