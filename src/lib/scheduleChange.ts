// 「変更あり」を出す期間。しおりの時間・場所の変更は、お祭りの前日の18時以降に直したものだけを「変更あり」にする。
// （前日の18時より前の直しは、まだ決める途中の直しなので、メンバーには「変更」として見せない）

/** 前日の18時（日本時間）。dayKey は、お祭りの日の「YYYY-MM-DD」 */
export function changeCutoff(dayKey: string): Date {
  return new Date(new Date(`${dayKey}T00:00:00+09:00`).getTime() - 6 * 60 * 60 * 1000);
}

/** その時刻の直しが、「変更あり」の対象か */
export function isChangeWindow(dayKey: string, at: Date = new Date()): boolean {
  return at.getTime() >= changeCutoff(dayKey).getTime();
}
