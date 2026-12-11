import type { PerformanceKind } from "@/lib/scheduleKind";

/** 演舞の「パレード」「ステージ」を、遠くからでも分かる大きめのラベルで出す */
export function KindPill({ kind, large = false }: { kind: PerformanceKind; large?: boolean }) {
  const color = kind === "パレード" ? "bg-sky-600" : "bg-violet-600";
  return (
    <span
      className={`inline-block rounded-full px-2.5 font-bold text-white ${color} ${
        large ? "py-1 text-sm" : "py-0.5 text-xs"
      }`}
    >
      {kind}
    </span>
  );
}
