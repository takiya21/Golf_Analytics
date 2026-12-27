/** 今あるメモの後ろに、聞き取った文を足す */
export const appendMemo = (memo, text) => [memo?.trim(), text?.trim()].filter(Boolean).join('、');

/**
 * 記録したい項目の目安。pattern はメモで触れたかどうかの大まかな判定で、
 * 記録漏れに気づくための表示にだけ使う（値の読み取りや分析には使わない）。
 */
export const MEMO_ITEMS = [
  {
    key: 'club', label: 'クラブ', example: '7番',
    pattern: /ドライバー|スプーン|バフィー|クリーク|ユーティリティ|ウッド|アイアン|ウェッジ|ウエッジ|パター|ピッチング|[0-9０-９一二三四五六七八九]\s*番|[1-9]\s*[WUI](?![a-z])|\b(PW|AW|SW|LW|PT)\b/i,
    filled: (shot) => Boolean(shot.club),
  },
  { key: 'remaining', label: '残りyd', example: '残り150', pattern: /残り|のこり|[0-9０-９]\s*(ヤード|yd|yard)/i },
  {
    key: 'lie', label: 'ライ', example: 'ラフ',
    // 「グリーン左狙い」「グリーンまで」などは、ボールの場所ではないので除く
    pattern: /ティー(アップ|グラウンド|ショット)|ラフ|バンカー|カラー|ベアグラウンド|林|ディボット|(フェアウェイ|フェアウエイ|グリーン)(?!.{0,4}(狙|ねら|まで|方向))/,
    filled: (shot) => Boolean(shot.positionType),
  },
  {
    key: 'slope', label: '傾斜', example: '左足下がり',
    pattern: /左足|右足|つま先|爪先|平ら|平坦|フラット|傾斜|上り|下り/,
    filled: (shot) => shot.slopes?.length > 0,
  },
  { key: 'grass', label: '芝', example: '逆目・深い', pattern: /芝|順目|逆目|深い|深め|浅い|浅め|浮い|沈|濡れ/ },
  { key: 'wind', label: '風', example: 'アゲンスト', pattern: /風|フォロー|アゲンスト|アゲインスト/ },
  { key: 'target', label: '狙い', example: 'ピン右', pattern: /狙|ねら/ },
  {
    key: 'result', label: '結果', example: 'ダフって右',
    pattern: /ナイス|ダフ|トップ|スライス|フック|シャンク|OB|オービー|ショートし|オーバー|乗った|乗り|外れ|外し|曲が|(右|左)に(出|行|飛|曲|外)|カップイン|入った/i,
    filled: (shot) => Boolean(shot.shotResult),
  },
];

/** 記録済みの項目の key 一覧（メモで触れたか、詳細で入力したもの） */
export const recordedItems = (shot) => MEMO_ITEMS
  .filter(({ pattern, filled }) => filled?.(shot) || pattern.test(shot.memo || ''))
  .map(({ key }) => key);

/** メモで OB に触れているか（罰打の選び忘れに気づくための表示にだけ使う） */
export const saysOb = (memo) => /OB|ＯＢ|オービー/i.test(memo || '');
