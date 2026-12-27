import { readJson, writeJson } from './json';

const KEY = 'golfys_rounds';
const LEGACY_CLUBS = { 'ドライバー': '1W', 'パター': 'PT', '-': '' };

/** 以前のバージョンで保存されたホールの値を、現在の表記にそろえる */
function normalizeHole(hole) {
  const h = { ...hole };
  if (h.first_club in LEGACY_CLUBS) h.first_club = LEGACY_CLUBS[h.first_club];
  if (h.fairway_kept === '-') h.fairway_kept = '';
  if (h._from_shotlog === true) {
    // 旧版の自動記録は、ラフを一律「左」、ペナルティを OB と同数にしていた
    if (h.fairway_kept === '左') h.fairway_kept = '外れ';
    h.penalty_count = 0;
  }
  return h;
}

/** 保存済みの全ラウンドを読み込む */
export function loadRounds() {
  return readJson(KEY, [], Array.isArray)
    .filter((r) => r && typeof r === 'object')
    .map((r) => ({
      ...r,
      holes: Object.fromEntries(
        Object.entries(r.holes || {}).filter(([, h]) => h).map(([n, h]) => [n, normalizeHole(h)])
      ),
    }));
}

/** 全ラウンドを保存する。成功したら true */
export function saveRounds(rounds) {
  return writeJson(KEY, rounds);
}
