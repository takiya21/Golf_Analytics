const total = (list, key) => list.reduce((sum, c) => sum + c[key], 0);

/** Par との差に付ける印。Par ちょうどと +3 以上には付けない */
export function scoreMark(score, par) {
  if (!score) return null;
  const diff = score - par;
  if (diff <= -2) return 'eagle';
  return { '-1': 'birdie', 1: 'bogey', 2: 'double' }[diff] ?? null;
}

/** スコアカードの OUT・IN の2段分。未入力のホールがある段は score を null にする */
export function toCardRows(courseHoles, holes) {
  return [['OUT', 0], ['IN', 9]].map(([label, start]) => {
    const cells = courseHoles.slice(start, start + 9).map(({ hole_number: number, par }) => {
      const score = holes?.[number]?.score || null;
      return { number, par, score, mark: scoreMark(score, par) };
    });
    return { label, cells, par: total(cells, 'par'), score: cells.every((c) => c.score) ? total(cells, 'score') : null };
  });
}
