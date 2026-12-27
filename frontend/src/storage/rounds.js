const KEY = 'golfys_rounds';

/** 保存済みの全ラウンドを読み込む */
export function loadRounds() {
  return JSON.parse(localStorage.getItem(KEY) || '[]');
}

/** 全ラウンドを保存する */
export function saveRounds(rounds) {
  localStorage.setItem(KEY, JSON.stringify(rounds));
}
