import { scheduleTimeLabel, splitRowsByNow, type ScheduleRow } from "@/lib/eventSchedule";
import { flowForRow, type OwnFlow } from "@/lib/venueFlow";
import { VenueFlowView } from "@/components/VenueFlowView";
import { isGatheringItem } from "@/lib/scheduleParse";
import { mapHref } from "@/lib/mapLink";
import { rowIcon } from "@/lib/scheduleKind";
import { ScrollToFocus } from "@/components/ScrollToFocus";

/** 備考に書かれた http(s) のリンクだけをリンクにする */
function NoteText({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noopener noreferrer" className="font-semibold text-sky-700 underline underline-offset-2">
            リンク
          </a>
        ) : (
          <span key={i}>{p}</span>
        )
      )}
    </>
  );
}

function Rows({
  rows,
  currentId,
  focusId,
  flows,
  muted,
}: {
  rows: ScheduleRow[];
  currentId?: string | null;
  focusId?: string | null;
  flows: OwnFlow[];
  muted?: boolean;
}) {
  return (
    <ul className="divide-y divide-neutral-100">
      {rows.map((r) => {
        const isNow = r.id === currentId;
        const changed = !!r.changedFrom || !!r.placeChangedFrom;
        const flow = r.isPerformance ? flowForRow(flows, r) : null;
        // 地図のリンクを入れた行と、場所のある集合の行に「地図」を出す
        const mapLink = r.mapUrl || (isGatheringItem(r.item) && r.place) ? mapHref(r) : null;
        return (
          <li
            key={r.id}
            id={r.id === focusId ? "focus-row" : undefined}
            className={`px-3.5 py-2.5 ${
              isNow
                ? "bg-emerald-50"
                : changed
                  ? "bg-amber-50 ring-2 ring-inset ring-red-300"
                  : r.isPerformance
                    ? "bg-orange-50"
                    : ""
            } ${muted ? "opacity-60" : ""}`}
          >
            <div className="flex items-baseline gap-2">
              <span className="w-[5.5rem] shrink-0 text-xs font-semibold tabular-nums text-neutral-500">
                {scheduleTimeLabel(r) || "—"}
              </span>
              <span aria-hidden className="w-5 shrink-0 text-center text-sm">
                {rowIcon(r.item)}
              </span>
              <span className={`min-w-0 flex-1 text-sm ${r.isPerformance ? "font-bold text-orange-800" : "text-neutral-800"}`}>
                {r.item}
              </span>
              {isNow && (
                <span className="shrink-0 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">いま</span>
              )}
              {changed && (
                <span className="shrink-0 rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">変更あり</span>
              )}
            </div>
            {(r.place || r.note || r.changedFrom || r.placeChangedFrom || mapLink) && (
              <div className="mt-0.5 pl-[8.25rem] text-[11px] leading-relaxed text-neutral-500">
                {(r.place || mapLink) && (
                  <p className={r.isPerformance ? "font-semibold text-neutral-700" : ""}>
                    {r.place}
                    {mapLink && (
                      <a
                        href={mapLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${r.place ? "ml-2 " : ""}font-bold text-orange-700 underline underline-offset-2`}
                      >
                        🗺 地図
                      </a>
                    )}
                  </p>
                )}
                {r.placeChangedFrom && <p className="font-bold text-red-600">場所の変更（元は {r.placeChangedFrom}）</p>}
                {r.note && (
                  <p>
                    <NoteText text={r.note} />
                  </p>
                )}
                {r.changedFrom && (
                  <p className="font-bold text-red-600">
                    時間の変更（{r.changedFrom} → {r.startText || "未定"}）
                  </p>
                )}
              </div>
            )}
            {flow && (
              <details className="mt-1.5">
                <summary className="cursor-pointer pl-[8.25rem] text-[11px] font-bold text-orange-700">前後のチームを見る</summary>
                <div className="mt-1.5">
                  <VenueFlowView flow={flow} />
                </div>
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * 当日スケジュールの行の一覧。演舞の行は色つき、直した行は赤い枠と「変更あり」、いまの行は「いま」と出す。
 * nowMin（いまの時刻）を渡すと、終わった予定をたたんで、開いたときに「いま」の位置まで動かす。
 */
export function ScheduleList({
  rows,
  nowMin,
  flows = [],
}: {
  rows: ScheduleRow[];
  nowMin?: number;
  flows?: OwnFlow[];
}) {
  const split = nowMin === undefined ? null : splitRowsByNow(rows, nowMin);
  const currentId = split?.current?.id ?? null;
  const focusId = split ? (split.current?.id ?? split.upcoming[0]?.id ?? null) : null;
  const shown = split ? [...(split.current ? [split.current] : []), ...split.upcoming].sort((a, b) => rows.indexOf(a) - rows.indexOf(b)) : rows;

  return (
    <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
      {focusId && <ScrollToFocus targetId="focus-row" />}
      {split && split.past.length > 0 && (
        <details className="border-b border-neutral-100">
          <summary className="cursor-pointer px-3.5 py-2.5 text-xs font-bold text-neutral-500">
            終わった予定 {split.past.length}件（タップで開く）
          </summary>
          <Rows rows={split.past} flows={flows} muted />
        </details>
      )}
      <Rows rows={shown} currentId={currentId} focusId={focusId} flows={flows} />
    </div>
  );
}
