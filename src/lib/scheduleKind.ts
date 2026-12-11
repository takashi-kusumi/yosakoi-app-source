import { isGatheringItem } from "@/lib/scheduleParse";

export type PerformanceKind = "パレード" | "ステージ";

/** 演舞の行の備考から、パレードかステージかを見つける */
export function performanceKind(note: string | null | undefined): PerformanceKind | null {
  if (!note) return null;
  if (note.includes("パレード")) return "パレード";
  if (note.includes("ステージ")) return "ステージ";
  return null;
}

/** パレード／ステージを取り除いた、残りの備考（なければ null）。「地図」だけの備考も出さない */
export function noteWithoutKind(note: string | null | undefined): string | null {
  if (!note) return null;
  const rest = note.replace(/パレード|ステージ/g, "").replace(/\s+/g, " ").trim();
  return rest && rest !== "地図" ? rest : null;
}

export { isGatheringItem };
