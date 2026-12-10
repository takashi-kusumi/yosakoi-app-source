"use client";

import { useMemo, useState } from "react";
import { computeOwnFlows } from "@/lib/venueFlow";
import { VenueFlowView } from "@/components/VenueFlowView";

type Parsed = {
  month: number | null;
  day: number | null;
  venues: string[];
  slots: { venue: string; timeText: string; team: string }[];
  rowCount: number;
  ownTeamKeyword: string;
};

/**
 * 公式の演舞順のPDFを選ぶと、読み取った結果を確認用に出す。
 * 「この内容で取り込む」で、読み取った表の中身だけを送って保存する（PDFそのものは保存しない）。
 */
export function VenuePdfImportForm({
  eventId,
  day,
  dayLabel,
  hasSlots,
}: {
  eventId: string;
  day: string;
  /** 選んでいる日の表示（例: 11/28(土)） */
  dayLabel: string;
  hasSlots: boolean;
}) {
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const flows = useMemo(
    () => (parsed ? computeOwnFlows(parsed.slots, parsed.ownTeamKeyword) : []),
    [parsed]
  );

  // 選んでいる日（YYYY-MM-DD）と、PDFの見出しの日付が違うときの注意
  const [, selMonth, selDay] = day.split("-").map(Number);
  const dateMismatch = parsed && parsed.month !== null && parsed.day !== null && (parsed.month !== selMonth || parsed.day !== selDay);

  async function onFile(file: File | undefined) {
    setParsed(null);
    setError("");
    if (!file) return;
    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch(`/api/admin/events/${eventId}/schedule/pdf`, { method: "POST", body });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? "読み取れませんでした");
      } else {
        setParsed(json as Parsed);
      }
    } catch {
      setError("通信に失敗しました。もう一度試してください");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <input
        type="file"
        accept="application/pdf,.pdf"
        onChange={(e) => onFile(e.target.files?.[0])}
        className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-900 file:px-3 file:py-2 file:text-sm file:font-bold file:text-white"
      />
      {busy && <p className="text-xs text-neutral-500">読み取っています…</p>}
      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}

      {parsed && (
        <div className="space-y-3">
          <p className="text-sm font-bold text-neutral-800">
            {parsed.venues.length}会場・{parsed.slots.length}件のチームを読み取りました
            {parsed.month && parsed.day ? `（PDFの日付: ${parsed.month}月${parsed.day}日）` : ""}
          </p>
          {dateMismatch && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
              PDFの日付（{parsed.month}月{parsed.day}日）と、いま選んでいる日（{dayLabel}）が違います。日を間違えていないか確認してください。
            </p>
          )}
          <p className="text-[11px] text-neutral-500">会場: {parsed.venues.join("、")}</p>

          {flows.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-bold text-neutral-700">
                自チーム（「{parsed.ownTeamKeyword}」）の演舞は {flows.length}回です。前後のチームを確認してください
              </p>
              {flows.map((f) => (
                <VenueFlowView key={`${f.venue}${f.timeText}`} flow={f} />
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
              「{parsed.ownTeamKeyword}」が表の中に見つかりませんでした。この日は演舞がないか、チーム名の書き方が違う可能性があります。
            </p>
          )}

          <form
            action={`/api/admin/events/${eventId}/schedule`}
            method="POST"
            onSubmit={(e) => {
              if (hasSlots && !window.confirm("この日の今の公式の演舞順は、読み取った内容に入れ替わります。よろしいですか？")) {
                e.preventDefault();
              }
            }}
          >
            <input type="hidden" name="action" value="importVenue" />
            <input type="hidden" name="day" value={day} />
            <input type="hidden" name="slots" value={JSON.stringify({ venues: parsed.venues, slots: parsed.slots })} />
            <button
              type="submit"
              className="w-full rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-white shadow-sm active:scale-[0.99]"
            >
              この内容で{hasSlots ? "入れ替える" : "取り込む"}（{dayLabel}）
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
