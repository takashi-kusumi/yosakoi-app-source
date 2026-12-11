"use client";

import { useMemo, useState } from "react";
import { parseSchedule } from "@/lib/scheduleParse";

/**
 * 資料の表をコピーして貼り付けると、その場で読み取った結果を確認用に出す。
 * 「この内容で入れ替える」で送信する（サーバーでも同じ読み取りをやり直す）。
 */
export function ScheduleImportForm({
  eventId,
  day,
  hasRows,
}: {
  eventId: string;
  day: string;
  hasRows: boolean;
}) {
  const [text, setText] = useState("");
  const parsed = useMemo(() => parseSchedule(text), [text]);
  const ready = parsed.rows.length > 0;

  return (
    <form
      action={`/api/admin/events/${eventId}/schedule`}
      method="POST"
      className="space-y-3"
      onSubmit={(e) => {
        if (hasRows && !window.confirm("この日の今の表は、貼り付けた内容に入れ替わります。よろしいですか？")) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="action" value="import" />
      <input type="hidden" name="day" value={day} />
      <textarea
        name="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        placeholder={"ここに、しおりの表をコピーして貼り付けます（例）\n8:30 9:30 朝練 〇〇駐車場\n10:06 10:12 演舞 〇〇公園 パレード"}
        className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm leading-relaxed outline-none focus:border-orange-400"
      />

      {text.trim() && (
        <div className="space-y-2">
          <p className={`text-sm font-bold ${ready ? "text-neutral-800" : "text-red-700"}`}>
            {ready ? `${parsed.rows.length}行を読み取りました` : "行を読み取れませんでした"}
          </p>
          {parsed.problems.length > 0 && (
            <ul className="space-y-0.5 rounded-xl bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
              {parsed.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
          {ready && (
            <ul className="divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200 bg-white">
              {parsed.rows.map((r, i) => (
                <li
                  key={i}
                  className={`flex items-baseline gap-2 px-3 py-1.5 text-xs ${r.isPerformance ? "bg-orange-50" : ""}`}
                >
                  <span className="w-20 shrink-0 tabular-nums text-neutral-500">
                    {r.startText || "—"}
                    {r.endText && `〜${r.endText}`}
                  </span>
                  <span className={`min-w-0 flex-1 ${r.isPerformance ? "font-bold text-orange-800" : "text-neutral-800"}`}>
                    {r.item}
                    {r.place && <span className="ml-1 font-normal text-neutral-500">{r.place}</span>}
                    {r.note && <span className="ml-1 font-normal text-neutral-400">（{r.note}）</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[11px] text-neutral-400">色が付いている行が演舞です。合っているか確認してください。</p>
        </div>
      )}

      <button
        type="submit"
        disabled={!ready}
        className="w-full rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-white shadow-sm active:scale-[0.99] disabled:bg-neutral-200 disabled:text-neutral-400"
      >
        この内容で{hasRows ? "入れ替える" : "取り込む"}
      </button>
    </form>
  );
}
