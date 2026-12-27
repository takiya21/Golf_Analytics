const isFilled = (value) => value !== undefined && value !== '';

/**
 * 手入力の表から、保存するホールだけを取り出す。
 * 入れてから消したホールは含めない（保存済みのスコアを空で上書きしないため）。
 * @returns {{ holes: Object, missing: string[] }} missing はスコアだけ未入力のホール番号
 */
export function collectHoles(input) {
  const filled = Object.entries(input).filter(([, hole]) => Object.values(hole).some(isFilled));
  return {
    holes: Object.fromEntries(filled.filter(([, hole]) => hole.score)),
    missing: filled.filter(([, hole]) => !hole.score).map(([number]) => number),
  };
}
