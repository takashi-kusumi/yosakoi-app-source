/**
 * CSVの1マス分の文字を作る。
 * - Excelで数式として動かされないよう、=、+、-、@ などで始まる文字の前に ' を付ける（名前やメモに悪い文字が入っていても安全にする）
 * - カンマ・改行・ダブルクォートを含むときは、ダブルクォートで囲む
 */
export function csvCell(value: string): string {
  const v = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}
