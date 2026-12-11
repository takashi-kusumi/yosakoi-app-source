"use client";

import { useState } from "react";
import { mapHref } from "@/lib/mapLink";

type Props = {
  action: string;
  day: string;
  icon: string;
  row: {
    id: string;
    item: string;
    startText: string | null;
    endText: string | null;
    place: string | null;
    mapUrl: string | null;
    changedFrom: string | null;
    placeChangedFrom: string | null;
  };
  defaultOpen: boolean;
};

const SINGLE = /^(\d{1,2}):(\d{2})$/;

/** 「9:47」を分ずらして「9:52」にする。「17:48or17:54」のような書き方のときは null（ずらせない） */
function shift(text: string, delta: number): string | null {
  const m = text.trim().match(SINGLE);
  if (!m) return null;
  const total = Math.max(0, Math.min(29 * 60 + 59, Number(m[1]) * 60 + Number(m[2]) + delta));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** 当日の「かんたん変更」の1件分。時刻を±5分ずらす、場所とGoogleマップのリンクを直す、LINE用の文章をコピーする */
export function QuickEditCard({ action, day, icon, row, defaultOpen }: Props) {
  const [start, setStart] = useState(row.startText ?? "");
  const [end, setEnd] = useState(row.endText ?? "");
  const [place, setPlace] = useState(row.place ?? "");
  const [mapUrl, setMapUrl] = useState(row.mapUrl ?? "");
  const [copied, setCopied] = useState(false);
  const canShift = SINGLE.test(start.trim());
  const changed = !!row.changedFrom || !!row.placeChangedFrom;

  function move(delta: number) {
    const s = shift(start, delta);
    if (s === null) return;
    setStart(s);
    const e = end.trim() ? shift(end, delta) : null;
    if (e !== null) setEnd(e);
  }

  async function copyForLine() {
    const href = mapHref({ mapUrl: mapUrl.trim() || null, place });
    const lines = [`【${row.item}】`, `${start || "時間未定"}${end ? `〜${end}` : ""}`];
    if (place.trim()) lines.push(`場所：${place.trim()}`);
    if (href) lines.push(`地図：${href}`);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("この文章をコピーしてください", lines.join("\n"));
    }
  }

  const field =
    "w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-orange-400";

  return (
    <details open={defaultOpen} className={`rounded-xl border bg-white ${changed ? "border-red-300" : "border-neutral-200"}`}>
      <summary className="flex cursor-pointer items-baseline gap-2 px-3 py-2.5 text-sm">
        <span className="w-12 shrink-0 font-bold tabular-nums text-neutral-900">{row.startText || "—"}</span>
        <span aria-hidden>{icon}</span>
        <span className="min-w-0 flex-1 truncate font-semibold text-neutral-800">
          {row.item}
          {row.place && <span className="ml-1 text-[11px] font-normal text-neutral-500">{row.place}</span>}
        </span>
        {changed && <span className="shrink-0 rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">変更あり</span>}
        <span className="shrink-0 text-[11px] font-bold text-orange-700">直す ▾</span>
      </summary>
      <form action={action} method="POST" className="space-y-2.5 border-t border-neutral-100 px-3 py-3">
        <input type="hidden" name="action" value="quick" />
        <input type="hidden" name="day" value={day} />
        <input type="hidden" name="rowId" value={row.id} />

        <div className="flex items-center gap-2">
          <input
            name="start"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            inputMode="text"
            aria-label="開始"
            className="w-24 rounded-lg border-2 border-orange-300 bg-white px-2 py-1.5 text-center text-xl font-extrabold tabular-nums outline-none focus:border-orange-500"
          />
          <span className="text-sm text-neutral-400">〜</span>
          <input
            name="end"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            aria-label="終了"
            placeholder="終了"
            className="w-20 rounded-lg border border-neutral-300 bg-white px-2 py-2 text-center text-sm tabular-nums outline-none focus:border-orange-400"
          />
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            disabled={!canShift}
            onClick={() => move(-10)}
            className="whitespace-nowrap rounded-lg border border-neutral-300 bg-white py-2 text-xs font-bold text-neutral-700 disabled:opacity-40"
          >
            −10分
          </button>
          <button
            type="button"
            disabled={!canShift}
            onClick={() => move(-5)}
            className="whitespace-nowrap rounded-lg border border-neutral-300 bg-white py-2 text-xs font-bold text-neutral-700 disabled:opacity-40"
          >
            −5分
          </button>
          <button
            type="button"
            disabled={!canShift}
            onClick={() => move(5)}
            className="whitespace-nowrap rounded-lg border border-neutral-300 bg-white py-2 text-xs font-bold text-neutral-700 disabled:opacity-40"
          >
            ＋5分
          </button>
          <button
            type="button"
            disabled={!canShift}
            onClick={() => move(10)}
            className="whitespace-nowrap rounded-lg border border-neutral-300 bg-white py-2 text-xs font-bold text-neutral-700 disabled:opacity-40"
          >
            ＋10分
          </button>
        </div>
        {!canShift && start.trim() && (
          <p className="text-[11px] text-neutral-400">「9:47」の形のときだけ、ボタンで動かせます。</p>
        )}

        <input name="place" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="場所" aria-label="場所" className={field} />
        <input
          name="mapUrl"
          value={mapUrl}
          onChange={(e) => setMapUrl(e.target.value)}
          placeholder="Googleマップのリンク（ピンを指定したもの）"
          aria-label="Googleマップのリンク"
          inputMode="url"
          className={field}
        />
        {row.changedFrom && <p className="text-[11px] font-bold text-red-600">時間の変更（元は {row.changedFrom}）</p>}
        {row.placeChangedFrom && <p className="text-[11px] font-bold text-red-600">場所の変更（元は {row.placeChangedFrom}）</p>}

        <div className="grid grid-cols-[1fr_auto] gap-2">
          <button type="submit" className="rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-white shadow-sm active:scale-[0.99]">
            保存する
          </button>
          <button
            type="button"
            onClick={copyForLine}
            className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-3 text-xs font-bold text-emerald-800"
          >
            {copied ? "コピーしました" : "📋 LINE用にコピー"}
          </button>
        </div>
      </form>
    </details>
  );
}
