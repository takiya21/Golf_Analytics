const keyOf = (holeNumber) => `golfys_shotlog_${holeNumber}`;

/**
 * 1ホール分のショットログを読み込む。
 * 形式: { "YYYY-MM-DD": [shot, ...], ... }
 * @param {string} legacyDate - 日付を持たない旧形式（配列）に割り当てるキー
 */
export function loadShotLog(holeNumber, legacyDate = 'unknown') {
  try {
    const parsed = JSON.parse(localStorage.getItem(keyOf(holeNumber)) || '{}');
    if (Array.isArray(parsed)) return parsed.length > 0 ? { [legacyDate]: parsed } : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/** 1ホール分のショットログを保存する */
export function saveShotLog(holeNumber, shotLogByDate) {
  localStorage.setItem(keyOf(holeNumber), JSON.stringify(shotLogByDate));
}
