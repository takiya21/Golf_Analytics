import { readJson, writeJson } from './json';

const KEY = 'golfys_layups';
const isPosition = (p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lng);

/** 自分で動かした中間地点の目安。形式: { "ホール番号": { lat, lng }, ... } */
export function loadLayups() {
  const saved = readJson(KEY, {}, (v) => v !== null && typeof v === 'object' && !Array.isArray(v));
  return Object.fromEntries(Object.entries(saved).filter(([, pos]) => isPosition(pos)));
}

/** 1ホール分の目安を保存する。pos が null なら、最初の位置に戻す。保存後の全ホール分を返す */
export function saveLayup(holeNumber, pos) {
  const layups = loadLayups();
  if (pos) layups[holeNumber] = pos;
  else delete layups[holeNumber];
  writeJson(KEY, layups);
  return layups;
}
