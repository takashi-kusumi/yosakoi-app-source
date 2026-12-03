"use client";

import { useState } from "react";
import { decodeCsvBytes, importTypeLabel, parseCsv, validateImport, type ImportRow } from "@/lib/eventImport";
import { formatDayKey } from "@/lib/multiday";

/**
 * CSVファイルを選ぶと、その場で中身を読み取って確認用の一覧を出す。
 * エラーが無ければ「この内容で登録」で送信する（サーバーでも同じ検証をし直す）。
 */
export function CsvImportForm() {
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onFile(file: File | undefined) {
    setRows([]);
    setError(null);
    setCsv("");
    if (!file) return;
    setFileName(file.name);
    const text = decodeCsvBytes(await file.arrayBuffer());
    const result = validateImport(parseCsv(text));
    if (result.error) {
      setError(result.error);
      return;
    }
    setRows(result.rows);
    setCsv(text);
  }

  const errorCount = rows.filter((r) => r.errors.length > 0).length;
  const ready = rows.length > 0 && errorCount === 0;

  return (
    <form action="/api/admin/events/import" method="POST" onSubmit={() => setSubmitting(true)} className="space-y-3">
      <input type="hidden" name="csv" value={csv} />
      <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-neutral-300 bg-white px-4 py-6 text-center active:bg-neutral-50">
        <span className="text-2xl">📄</span>
        <span className="text-sm font-bold text-neutral-700">{fileName || "CSVファイルを選ぶ"}</span>
        <span className="text-[11px] text-neutral-400">選ぶと、登録する前に内容を確認できます</span>
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => onFile(e.target.files?.[0])}
          className="sr-only"
        />
      </label>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {rows.length > 0 && (
        <>
          <p className={`text-sm font-bold ${errorCount ? "text-red-700" : "text-neutral-800"}`}>
            {errorCount ? `${errorCount}件にエラーがあります。CSVを直してから選び直してください` : `${rows.length}件の予定を登録します`}
          </p>
          <ul className="space-y-2">
            {rows.map((r) => (
              <li
                key={r.line}
                className={`rounded-xl border px-3.5 py-2.5 text-sm ${
                  r.errors.length ? "border-red-200 bg-red-50" : "border-neutral-200 bg-white"
                }`}
              >
                {r.event ? (
                  <>
                    <p className="text-[11px] font-semibold text-neutral-500">
                      {r.line}行目 ・ {importTypeLabel(r.event.type)}
                    </p>
                    <p className="font-bold text-neutral-900">{r.event.title}</p>
                    <p className="text-xs text-neutral-600">
                      {r.event.day
                        ? `${formatDayKey(r.event.day)}${r.event.endDay ? `〜${formatDayKey(r.event.endDay)}` : ""} ${
                            r.event.startTime ? `${r.event.startTime}〜${r.event.endTime ?? ""}` : "時間未定"
                          }`
                        : "日時未定"}
                      {r.event.location && `　📍 ${r.event.location}`}
                    </p>
                    {(r.event.feeAmount != null || r.event.deadline) && (
                      <p className="text-[11px] text-neutral-400">
                        {r.event.feeAmount != null && `参加費 ${r.event.feeAmount.toLocaleString()}円　`}
                        {r.event.deadline &&
                          `締切 ${formatDayKey(r.event.deadline.slice(0, 10))} ${r.event.deadline.slice(11)}`}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-[11px] font-semibold text-red-700">{r.line}行目</p>
                    <ul className="mt-0.5 list-disc pl-4 text-xs text-red-700">
                      {r.errors.map((e) => (
                        <li key={e}>{e}</li>
                      ))}
                    </ul>
                  </>
                )}
              </li>
            ))}
          </ul>
          <button
            type="submit"
            disabled={!ready || submitting}
            className="w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white disabled:bg-neutral-300"
          >
            {submitting ? "登録しています…" : ready ? `この内容で${rows.length}件を登録する` : "エラーを直してください"}
          </button>
        </>
      )}
    </form>
  );
}
