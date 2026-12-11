import type { PerformanceKind } from "@/lib/scheduleKind";

type Size = "sm" | "md" | "lg";

// 隣に並ぶ項目の文字と同じ大きさにそろえる（sm: 14px / md: 15px〜16px / lg: 20px）
const SIZE: Record<Size, string> = {
  sm: "px-2 py-px text-[13px] leading-snug",
  md: "px-2.5 py-px text-[15px] leading-snug",
  lg: "px-3 py-0.5 text-xl leading-tight",
};

/** 演舞の「パレード」「ステージ」を、色のついたラベルで出す。大きさは、隣の項目の文字に合わせる */
export function KindPill({ kind, size = "md" }: { kind: PerformanceKind; size?: Size }) {
  const color = kind === "パレード" ? "bg-sky-600" : "bg-violet-600";
  return <span className={`inline-block rounded-md font-bold text-white ${color} ${SIZE[size]}`}>{kind}</span>;
}
