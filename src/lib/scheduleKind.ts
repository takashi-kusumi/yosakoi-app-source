import { isGatheringItem, isPerformanceItem } from "@/lib/scheduleParse";

/** 項目の種類ごとの絵（一覧で見分けやすくするため） */
export function rowIcon(item: string): string {
  if (isGatheringItem(item)) return "📍";
  if (isPerformanceItem(item)) return "💃";
  if (item.includes("移動")) return "🚌";
  if (item.includes("休憩") || item.includes("昼食") || item.includes("食事")) return "🍙";
  if (item.includes("待機")) return "⏳";
  if (item.includes("点呼")) return "📣";
  if (item.includes("着替") || item.includes("準備")) return "👘";
  if (item.includes("練")) return "🥁";
  if (item.includes("締め") || item.includes("解散")) return "👏";
  return "🕒";
}
