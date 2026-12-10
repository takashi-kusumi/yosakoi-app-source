import type { OwnFlow } from "@/lib/venueFlow";

/** 自チームの演舞の、同じ会場の前3チーム・自チーム・後ろ3チームの流れ */
export function VenueFlowView({ flow }: { flow: OwnFlow }) {
  const line = (time: string, team: string, key: string) => (
    <li key={key} className="flex items-baseline gap-2 text-xs text-neutral-600">
      <span className="w-10 shrink-0 tabular-nums text-neutral-400">{time}</span>
      <span className="min-w-0 flex-1 break-words">{team}</span>
    </li>
  );
  return (
    <div className="rounded-xl border border-neutral-200 bg-white px-3 py-2.5">
      <p className="mb-1.5 text-[11px] font-bold text-neutral-400">{flow.venue}の流れ</p>
      <ul className="space-y-1">
        {flow.before.length === 0 && <li className="text-[11px] text-neutral-400">（この前のチームはありません）</li>}
        {flow.before.map((e, i) => line(e.timeText, e.team, `b${i}`))}
        <li className="flex items-baseline gap-2 rounded-lg bg-orange-100 px-2 py-1.5 text-sm font-bold text-orange-900">
          <span className="w-10 shrink-0 tabular-nums">{flow.timeText}</span>
          <span className="min-w-0 flex-1 break-words">{flow.team}</span>
          <span className="shrink-0 text-[10px]">自チーム</span>
        </li>
        {flow.after.map((e, i) => line(e.timeText, e.team, `a${i}`))}
        {flow.after.length === 0 && <li className="text-[11px] text-neutral-400">（この後のチームはありません）</li>}
      </ul>
    </div>
  );
}
