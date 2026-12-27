/** 数値入力欄の文字列を数値にする。空欄は「未入力」として undefined（0 とは区別する） */
export function parseCount(text) {
  const n = parseInt(text, 10);
  return Number.isNaN(n) ? undefined : n;
}
