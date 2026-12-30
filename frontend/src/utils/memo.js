/** 今あるメモの後ろに、聞き取った文を足す */
export const appendMemo = (memo, text) => [memo?.trim(), text?.trim()].filter(Boolean).join('、');
