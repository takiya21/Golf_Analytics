const DAY_NAMES = ['日', '月', '火', '水', '木', '金', '土'];

/**
 * 端末のタイムゾーンでの日付を "YYYY-MM-DD" で返す。
 * toISOString() は UTC なので、日本では朝9時前が前日の日付になってしまう。
 */
export function toLocalDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** "YYYY-MM-DD" → "M/D(曜)"。日付として読めない値は「日付不明」 */
export function formatDateLabel(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '日付不明';
  return `${d.getMonth() + 1}/${d.getDate()}(${DAY_NAMES[d.getDay()]})`;
}
