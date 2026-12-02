"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FESTIVAL_ROLES, MAX_ROLE_OTHER_LENGTH } from "@/lib/roles";

type Status = "ATTENDING" | "UNDECIDED" | "NOT_ATTENDING";

export type BulkEventRow = {
  id: string;
  title: string;
  typeLabel: string;
  typeChipClass: string;
  dateLabel: string;
  weekday: string;
  location: string | null;
  deadline: string | null;
  status: Status | null;
  note: string | null;
  /** よさこい祭りなら、参加するときに役割も選ぶ */
  hasRoles: boolean;
  role: string | null;
  roleOther: string | null;
};

const OPTIONS: { value: Status; label: string; active: string }[] = [
  { value: "ATTENDING", label: "参加", active: "border-emerald-600 bg-emerald-600 text-white" },
  { value: "UNDECIDED", label: "未定", active: "border-sky-600 bg-sky-600 text-white" },
  { value: "NOT_ATTENDING", label: "不参加", active: "border-neutral-600 bg-neutral-600 text-white" },
];

/**
 * 複数の予定に、1画面でまとめて回答するフォーム。
 * ボタンを選ぶだけでは保存されず、最後の「まとめて保存」で一度に送信する。
 */
export function BulkAnswerForm({ rows }: { rows: BulkEventRow[] }) {
  const [statuses, setStatuses] = useState<Record<string, Status | null>>(
    Object.fromEntries(rows.map((r) => [r.id, r.status]))
  );
  const [notes, setNotes] = useState<Record<string, string>>(
    Object.fromEntries(rows.map((r) => [r.id, r.note ?? ""]))
  );
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>(
    Object.fromEntries(rows.map((r) => [r.id, !!r.note]))
  );
  const [roles, setRoles] = useState<Record<string, string>>(Object.fromEntries(rows.map((r) => [r.id, r.role ?? ""])));
  const [roleOthers, setRoleOthers] = useState<Record<string, string>>(
    Object.fromEntries(rows.map((r) => [r.id, r.roleOther ?? ""]))
  );

  const isChanged = (r: BulkEventRow) =>
    !!statuses[r.id] &&
    (statuses[r.id] !== r.status ||
      (notes[r.id] ?? "") !== (r.note ?? "") ||
      (r.hasRoles &&
        statuses[r.id] === "ATTENDING" &&
        ((roles[r.id] ?? "") !== (r.role ?? "") || (roleOthers[r.id] ?? "") !== (r.roleOther ?? ""))));
  // よさこい祭りで「参加」を選んだのに役割が未選択のもの（保存できない）
  const needsRole = (r: BulkEventRow) =>
    r.hasRoles && statuses[r.id] === "ATTENDING" && (!roles[r.id] || (roles[r.id] === "OTHER" && !roleOthers[r.id]?.trim()));
  const changedCount = useMemo(() => rows.filter(isChanged).length, [rows, statuses, notes, roles, roleOthers]); // eslint-disable-line react-hooks/exhaustive-deps
  const missingRoleCount = rows.filter(needsRole).length;
  const unansweredCount = rows.filter((r) => !statuses[r.id]).length;

  function fillUnanswered(value: Status) {
    setStatuses((prev) => Object.fromEntries(rows.map((r) => [r.id, prev[r.id] ?? value])));
  }

  return (
    <form action="/api/events/bulk-respond" method="POST" className="space-y-3 pb-24">
      {unansweredCount > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-sm">
          <span className="text-xs font-semibold text-neutral-600">未回答 {unansweredCount}件を</span>
          <button
            type="button"
            onClick={() => fillUnanswered("ATTENDING")}
            className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700"
          >
            すべて参加に
          </button>
          <button
            type="button"
            onClick={() => fillUnanswered("NOT_ATTENDING")}
            className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-bold text-neutral-600"
          >
            すべて不参加に
          </button>
        </div>
      )}

      {rows.map((r) => {
        const current = statuses[r.id];
        const changed = isChanged(r);
        return (
          <div
            key={r.id}
            className={`rounded-2xl border bg-white p-4 shadow-sm ${
              changed ? "border-orange-300" : !current ? "border-amber-200" : "border-neutral-200"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-neutral-500">
                  <span className={r.weekday === "日" ? "text-red-500" : r.weekday === "土" ? "text-sky-600" : ""}>
                    {r.dateLabel}
                  </span>
                  <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${r.typeChipClass}`}>
                    {r.typeLabel}
                  </span>
                </p>
                <Link
                  href={`/events/${r.id}`}
                  onClick={(e) => {
                    if (changedCount > 0 && !window.confirm("保存していない回答があります。保存せずに予定の詳細を開きますか？")) {
                      e.preventDefault();
                    }
                  }}
                  className="mt-0.5 flex min-w-0 items-center gap-1 text-[15px] font-bold text-neutral-900 underline-offset-2 active:underline"
                >
                  <span className="truncate">{r.title}</span>
                  <span className="shrink-0 text-xs font-semibold text-orange-600">詳細 ›</span>
                </Link>
                {r.location && <p className="truncate text-xs text-neutral-400">📍 {r.location}</p>}
                {r.deadline && !r.status && (
                  <p className="text-[11px] font-semibold text-amber-700">⏰ {r.deadline}</p>
                )}
              </div>
              {changed ? (
                <span className="shrink-0 rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-bold text-orange-700">変更あり</span>
              ) : !current ? (
                <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">未回答</span>
              ) : null}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label={`${r.title}の回答`}>
              {OPTIONS.map((o) => (
                <label
                  key={o.value}
                  className={`cursor-pointer rounded-xl border py-2.5 text-center text-sm font-bold transition ${
                    current === o.value ? o.active : "border-neutral-200 bg-white text-neutral-600"
                  }`}
                >
                  <input
                    type="radio"
                    name={`status_${r.id}`}
                    value={o.value}
                    checked={current === o.value}
                    onChange={() => setStatuses({ ...statuses, [r.id]: o.value })}
                    className="sr-only"
                  />
                  {o.label}
                </label>
              ))}
            </div>

            {r.hasRoles && current === "ATTENDING" && (
              <div className="mt-2 space-y-2">
                <select
                  name={`role_${r.id}`}
                  value={roles[r.id] ?? ""}
                  onChange={(e) => setRoles({ ...roles, [r.id]: e.target.value })}
                  required
                  aria-label={`${r.title}の役割`}
                  className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100 ${
                    roles[r.id] ? "border-neutral-300 text-neutral-800" : "border-amber-300 bg-amber-50/50 text-neutral-500"
                  }`}
                >
                  <option value="">役割を選んでください（必須）</option>
                  {FESTIVAL_ROLES.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                {roles[r.id] === "OTHER" && (
                  <input
                    type="text"
                    name={`roleOther_${r.id}`}
                    required
                    maxLength={MAX_ROLE_OTHER_LENGTH}
                    value={roleOthers[r.id] ?? ""}
                    onChange={(e) => setRoleOthers({ ...roleOthers, [r.id]: e.target.value })}
                    placeholder="役割を入力（例: 衣装係）"
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm placeholder:text-neutral-300 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
                  />
                )}
              </div>
            )}

            {openNotes[r.id] ? (
              <input
                type="text"
                name={`note_${r.id}`}
                maxLength={100}
                value={notes[r.id]}
                onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })}
                placeholder="メモ（例: 30分遅れます）"
                className="mt-2 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm placeholder:text-neutral-300 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
              />
            ) : (
              <>
                <input type="hidden" name={`note_${r.id}`} value={notes[r.id]} />
                <button
                  type="button"
                  onClick={() => setOpenNotes({ ...openNotes, [r.id]: true })}
                  className="mt-2 text-xs font-semibold text-neutral-400"
                >
                  ＋ メモを付ける
                </button>
              </>
            )}
          </div>
        );
      })}

      <div className="fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-30 border-t border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto max-w-2xl">
          <button
            type="submit"
            disabled={changedCount === 0 || missingRoleCount > 0}
            className="w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white shadow-sm disabled:bg-neutral-300"
          >
            {missingRoleCount > 0
              ? `お祭りの役割を選んでください（${missingRoleCount}件）`
              : changedCount > 0
                ? `${changedCount}件の回答をまとめて保存`
                : "回答を選んでください"}
          </button>
        </div>
      </div>
    </form>
  );
}
