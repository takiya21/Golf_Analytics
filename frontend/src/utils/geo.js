/**
 * 2点間の距離をメートルで計算（Haversine Formula）
 */
export function calcDistanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * メートル → ヤード変換
 */
export function metersToYards(m) {
  return Math.round(m * 1.09361);
}

/**
 * 2点間の方位角（bearing）を度数で計算
 * 北=0°, 東=90°, 南=180°, 西=270°
 */
export function calcBearing(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;
  const dLng = toRad(lng2 - lng1);
  const y = Math.sin(dLng) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/**
 * 2つのショット地点間の距離（ヤード）。どちらかの位置が欠けていれば null
 */
export function shotDistanceYards(from, to) {
  if (!from?.pos || !to?.pos) return null;
  return metersToYards(calcDistanceMeters(from.pos.lat, from.pos.lng, to.pos.lat, to.pos.lng));
}
