const PREFIX = 'golfys_';

const appKeys = () => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));

/** このアプリの全データを1つの JSON 文字列にまとめる */
export function createBackup() {
  const data = Object.fromEntries(appKeys().map((k) => [k, localStorage.getItem(k)]));
  return JSON.stringify({ app: 'golfys', version: 1, exportedAt: new Date().toISOString(), data }, null, 2);
}

/** バックアップの中身を検証して data を返す。使えなければ理由付きで例外を投げる */
export function parseBackup(text) {
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error('ファイルを読み取れませんでした');
  }
  const data = backup?.data;
  if (backup?.app !== 'golfys' || !data || typeof data !== 'object') {
    throw new Error('Golfys のバックアップファイルではありません');
  }
  Object.entries(data).forEach(([key, value]) => {
    if (!key.startsWith(PREFIX) || typeof value !== 'string') throw new Error('不正なデータが含まれています');
  });
  let rounds;
  try {
    rounds = JSON.parse(data.golfys_rounds ?? '[]');
  } catch {
    rounds = null;
  }
  if (!Array.isArray(rounds)) throw new Error('ラウンドのデータが壊れています');
  return { data, roundCount: rounds.length };
}

const replaceAll = (data) => {
  appKeys().forEach((k) => localStorage.removeItem(k));
  Object.entries(data).forEach(([k, v]) => localStorage.setItem(k, v));
};

/** 今のデータを全てバックアップの内容に置き換える。途中で失敗したら元に戻す */
export function restoreBackup(data) {
  const before = Object.fromEntries(appKeys().map((k) => [k, localStorage.getItem(k)]));
  try {
    replaceAll(data);
  } catch (e) {
    replaceAll(before);
    throw e;
  }
}
