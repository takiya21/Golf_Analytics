/** コースの基本データ。Par・ヤードはここだけで管理する */
const PARS = [4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 3, 5, 4, 4, 4, 3, 5, 4];
const YARDAGES = [420, 306, 182, 443, 472, 350, 173, 391, 492, 400, 151, 500, 442, 320, 366, 191, 508, 383];

export const COURSE = {
  id: 'lake-hamamatsu',
  name: 'レイク浜松カントリークラブ',
  par: 72,
  holes: PARS.map((par, i) => {
    const number = i + 1;
    const yardage = YARDAGES[i];
    return {
      hole_number: number,
      par,
      yardage,
      image: `${import.meta.env.BASE_URL}hole_img/lake-hamamatsu/Hole${number}_par${par}_${yardage}yard.webp`,
    };
  }),
};

/** ホール番号からホール情報を取得（無ければ undefined） */
export const getHole = (holeNumber) => COURSE.holes[Number(holeNumber) - 1];

/** ホール番号から Par を取得 */
export const getPar = (holeNumber) => getHole(holeNumber)?.par;
