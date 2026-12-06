"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FESTIVAL_ROLES, MAX_ROLE_OTHER_LENGTH } from "@/lib/roles";

type Status = "ATTENDING" | "UNDECIDED" | "NOT_ATTENDING";

export type BulkEventRow = {
  id: string;
  title: string;
  /** 予定の種類（PRACTICE / FESTIVAL / PARTY）。上の絞り込みに使う */
  type: string;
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
  /** 一緒に参加すると回答済みのお子さん */
  children: { id: string; role: string | null; roleOther: string | null }[];
};

/** 自分が登録しているお子さん（登録していない人は空） */
export type BulkKid = { id: string; displayName: string; hasEmail: boolean };

type KidAnswer = { on: boolean; role: string; roleOther: string };
const kidKey = (eventId: string, kidId: string) => `${eventId}:${kidId}`;

const OPTIONS: { value: Status; label: string; active: string }[] = [
  { value: "ATTENDING", label: "参加", active: "border-emerald-600 bg-emerald-600 text-white" },
  { value: "UNDECIDED", label: "調整中", active: "border-sky-600 bg-sky-600 text-white" },
  { value: "NOT_ATTENDING", label: "不参加", active: "border-neutral-600 bg-neutral-600 text-white" },
];

/**
 * 複数の予定に、1画面でまとめて回答するフォーム。
 * ボタンを選ぶだけでは保存されず、最後の「まとめて保存」で一度に送信する。
 */
export function BulkAnswerForm({ rows, kids = [] }: { rows: BulkEventRow[]; kids?: BulkKid[] }) {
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

  // 予定ごと・お子さんごとの「一緒に参加」と役割
  const initialKids = (r: BulkEventRow, k: BulkKid): KidAnswer => {
    const a = r.children.find((c) => c.id === k.id);
    return { on: !!a, role: a?.role ?? "", roleOther: a?.roleOther ?? "" };
  };
  const [kidAnswers, setKidAnswers] = useState<Record<string, KidAnswer>>(
    Object.fromEntries(rows.flatMap((r) => kids.map((k) => [kidKey(r.id, k.id), initialKids(r, k)])))
  );
  const setKid = (r: BulkEventRow, k: BulkKid, patch: Partial<KidAnswer>) =>
    setKidAnswers((prev) => ({ ...prev, [kidKey(r.id, k.id)]: { ...prev[kidKey(r.id, k.id)], ...patch } }));
  const kidSelectable = (r: BulkEventRow, k: BulkKid) => r.hasRoles || k.hasEmail;
  // お子さんを選べるのも、役割を選べるのも、「参加」か「調整中」のとき（役割は参加なら必須・調整中なら任意）
  const canPickKids = (r: BulkEventRow) => statuses[r.id] === "ATTENDING" || statuses[r.id] === "UNDECIDED";
  const withRole = canPickKids;
  const kidsChanged = (r: BulkEventRow) =>
    canPickKids(r) &&
    kids.some((k) => {
      const now = kidAnswers[kidKey(r.id, k.id)];
      const was = initialKids(r, k);
      if (!kidSelectable(r, k)) return false;
      return (
        now.on !== was.on ||
        (r.hasRoles && now.on && (now.role !== was.role || now.roleOther !== was.roleOther))
      );
    });
  // お子さんの役割も、親が「参加」なら必須・「調整中」なら任意
  const kidsMissingRole = (r: BulkEventRow) =>
    r.hasRoles && canPickKids(r)
      ? kids.filter((k) => {
          const a = kidAnswers[kidKey(r.id, k.id)];
          return a.on && ((statuses[r.id] === "ATTENDING" && !a.role) || (a.role === "OTHER" && !a.roleOther.trim()));
        }).length
      : 0;
  // 「お子さんもすべて親と一緒に」: 表示中の予定のうち、親が「参加」「調整中」のものすべてで、
  // 選べるお子さんを全員チェックし、役割も親と同じにする（保存は最後の「まとめて保存」で）
  function kidsAllWithParent() {
    setKidAnswers((prev) => {
      const next = { ...prev };
      for (const r of rows) {
        if (isHidden(r) || !canPickKids(r)) continue;
        for (const k of kids) {
          if (!kidSelectable(r, k)) continue;
          next[kidKey(r.id, k.id)] = { on: true, role: roles[r.id] ?? "", roleOther: roleOthers[r.id] ?? "" };
        }
      }
      return next;
    });
  }

  const isChanged = (r: BulkEventRow) =>
    kidsChanged(r) ||
    !!statuses[r.id] &&
    (statuses[r.id] !== r.status ||
      (notes[r.id] ?? "") !== (r.note ?? "") ||
      (r.hasRoles &&
        withRole(r) &&
        ((roles[r.id] ?? "") !== (r.role ?? "") || (roleOthers[r.id] ?? "") !== (r.roleOther ?? ""))));
  // お祭りの役割: 「参加」は必須、「調整中」は任意（「その他」を選んだら内容が必要）
  const needsRole = (r: BulkEventRow) =>
    r.hasRoles &&
    withRole(r) &&
    ((statuses[r.id] === "ATTENDING" && !roles[r.id]) || (roles[r.id] === "OTHER" && !roleOthers[r.id]?.trim()));
  const changedCount = useMemo(() => rows.filter(isChanged).length, [rows, statuses, notes, roles, roleOthers, kidAnswers]); // eslint-disable-line react-hooks/exhaustive-deps
  const missingRoleCount = rows.filter(needsRole).length + rows.reduce((n, r) => n + kidsMissingRole(r), 0);

  // 絞り込み: 種類（練習・お祭りなど）と「未回答のみ」。
  // 「未回答のみ」は画面を開いた時点で未回答だった予定を出す（選んだ途端に消えないよう、開いた時点で判定する）。
  // 隠した予定も画面には残しておき（CSSで非表示）、選んだ回答は保存時に一緒に送る
  const [onlyUnanswered, setOnlyUnanswered] = useState(false);
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const types = [...new Map(rows.map((r) => [r.type, r.typeLabel])).entries()];
  const inType = (r: BulkEventRow) => typeFilter === "ALL" || r.type === typeFilter;
  const typedRows = rows.filter(inType);
  const initiallyUnanswered = typedRows.filter((r) => !r.status).length;
  const showUnansweredToggle = initiallyUnanswered > 0 && initiallyUnanswered < typedRows.length;
  const isHidden = (r: BulkEventRow) => !inType(r) || (onlyUnanswered && showUnansweredToggle && !!r.status);
  const visibleRows = rows.filter((r) => !isHidden(r));
  const unansweredCount = visibleRows.filter((r) => !statuses[r.id]).length;

  // 「すべて参加に」などは、いま表示している予定だけに当てはめる
  function fillUnanswered(value: Status) {
    setStatuses((prev) => Object.fromEntries(rows.map((r) => [r.id, prev[r.id] ?? (isHidden(r) ? null : value)])));
  }

  return (
    <form action="/api/events/bulk-respond" method="POST" className="space-y-3 pb-24">
      {types.length > 1 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label="予定の種類">
          {[["ALL", "すべて"] as [string, string], ...types].map(([key, label]) => {
            const n = key === "ALL" ? rows.length : rows.filter((r) => r.type === key).length;
            const active = typeFilter === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTypeFilter(key)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${
                  active ? "bg-neutral-900 text-white" : "border border-neutral-200 bg-white text-neutral-600"
                }`}
              >
                {label} {n}
              </button>
            );
          })}
        </div>
      )}
      {showUnansweredToggle && (
        <div className="flex rounded-xl bg-neutral-100 p-1 text-xs font-bold" role="tablist" aria-label="表示する予定">
          <button
            type="button"
            role="tab"
            aria-selected={!onlyUnanswered}
            onClick={() => setOnlyUnanswered(false)}
            className={`flex-1 rounded-lg py-2 ${!onlyUnanswered ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500"}`}
          >
            すべて（{typedRows.length}件）
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={onlyUnanswered}
            onClick={() => setOnlyUnanswered(true)}
            className={`flex-1 rounded-lg py-2 ${onlyUnanswered ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500"}`}
          >
            未回答のみ（{initiallyUnanswered}件）
          </button>
        </div>
      )}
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
      {kids.length > 0 && visibleRows.some(canPickKids) && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-100 bg-emerald-50/50 px-4 py-3 shadow-sm">
          <span className="text-xs font-semibold text-emerald-800">👪 お子さんを</span>
          <button
            type="button"
            onClick={kidsAllWithParent}
            className="rounded-full border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-700"
          >
            すべて親と一緒に
          </button>
          <span className="w-full text-[10px] leading-relaxed text-emerald-800/70">
            「参加」「調整中」にした予定で、お子さんも同じ回答・同じ役割にします
            {kids.some((k) => !k.hasEmail) ? "（メール未登録のお子さんは、お祭り以外は選ばれません）" : ""}
          </span>
        </div>
      )}

      {rows.map((r) => {
        const current = statuses[r.id];
        const changed = isChanged(r);
        return (
          <div
            key={r.id}
            className={`rounded-2xl border bg-white p-4 shadow-sm ${isHidden(r) ? "hidden " : ""}${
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

            {r.hasRoles && (current === "ATTENDING" || current === "UNDECIDED") && (
              <div className="mt-2 space-y-2">
                <select
                  name={`role_${r.id}`}
                  value={roles[r.id] ?? ""}
                  onChange={(e) => setRoles({ ...roles, [r.id]: e.target.value })}
                  aria-label={`${r.title}の役割`}
                  className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100 ${
                    roles[r.id]
                      ? "border-neutral-300 text-neutral-800"
                      : current === "ATTENDING"
                        ? "border-amber-300 bg-amber-50/50 text-neutral-500"
                        : "border-neutral-300 text-neutral-500"
                  }`}
                >
                  <option value="">{current === "ATTENDING" ? "役割を選んでください（必須）" : "役割（調整中のときは任意）"}</option>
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

            {kids.length > 0 && canPickKids(r) && (
              <div className="mt-2 rounded-xl border border-emerald-100 bg-emerald-50/40 px-3 py-2.5">
                {/* この予定のお子さんの選択を送る（送られた予定だけ、お子さんの参加を保存する） */}
                <input type="hidden" name={`children_${r.id}`} value="1" />
                <p className="text-[11px] font-bold text-emerald-800">
                  👪 {current === "UNDECIDED" ? "参加するかもしれないお子さん" : "一緒に参加するお子さん"}
                </p>
                <div className="mt-1.5 space-y-1.5">
                  {kids.map((k) => {
                    const a = kidAnswers[kidKey(r.id, k.id)];
                    const selectable = kidSelectable(r, k);
                    return (
                      <div key={k.id}>
                        <label
                          className={`flex items-center gap-2 text-sm font-semibold ${selectable ? "text-neutral-800" : "text-neutral-400"}`}
                        >
                          <input
                            type="checkbox"
                            name={`child_${r.id}`}
                            value={k.id}
                            checked={a.on && selectable}
                            disabled={!selectable}
                            onChange={(e) => setKid(r, k, { on: e.target.checked })}
                            className="h-4.5 w-4.5 accent-emerald-600"
                          />
                          {k.displayName}
                          {!selectable && <span className="text-[10px] font-semibold text-amber-700">メール未登録（プロフィールで登録）</span>}
                        </label>
                        {r.hasRoles && a.on && (
                          <div className="mt-1 space-y-1 pl-6">
                            <select
                              name={`childRole_${r.id}_${k.id}`}
                              value={a.role}
                              onChange={(e) => setKid(r, k, { role: e.target.value })}
                              aria-label={`${k.displayName}さんの役割`}
                              className={`w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-sm focus:border-orange-500 focus:outline-none ${
                                a.role ? "" : "text-neutral-500"
                              }`}
                            >
                              <option value="">{current === "ATTENDING" ? "役割を選んでください" : "役割（任意）"}</option>
                              {FESTIVAL_ROLES.map((o) => (
                                <option key={o.value} value={o.value}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                            {a.role === "OTHER" && (
                              <input
                                name={`childRoleOther_${r.id}_${k.id}`}
                                value={a.roleOther}
                                onChange={(e) => setKid(r, k, { roleOther: e.target.value })}
                                maxLength={MAX_ROLE_OTHER_LENGTH}
                                placeholder="役割を入力"
                                className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-sm"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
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
