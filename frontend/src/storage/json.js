/**
 * localStorage から JSON を読む。壊れていて読めない場合は、元の内容を
 * `<key>__corrupt` に退避してから fallback を返す（後の保存で消えないようにするため）。
 */
export function readJson(key, fallback, isValid = () => true) {
  const raw = localStorage.getItem(key);
  if (raw === null) return fallback;
  try {
    const value = JSON.parse(raw);
    if (isValid(value)) return value;
  } catch {
    // 下で退避する
  }
  console.error(`保存データ ${key} を読み込めませんでした`);
  try {
    localStorage.setItem(`${key}__corrupt`, raw);
  } catch {
    // 容量不足で退避できなくても、画面の表示は続ける
  }
  return fallback;
}

/** localStorage に JSON で保存する。失敗したら知らせて false を返す */
export function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.error(e);
    alert('保存できませんでした。ブラウザの空き容量や設定を確認してください。');
    return false;
  }
}
