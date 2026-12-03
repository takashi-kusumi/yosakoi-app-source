"use client";

import Link from "next/link";
import { useState } from "react";
import { FESTIVAL_ROLES, MAX_ROLE_OTHER_LENGTH } from "@/lib/roles";

type ChildRow = {
  id: string;
  displayName: string;
  hasEmail: boolean;
  attending: boolean;
  role: string | null;
  roleOther: string | null;
};

/**
 * 予定の詳細の「一緒に参加するお子さん」。親が「参加」のときだけ選べる。
 * - よさこい祭り: お子さんごとに役割を選ぶ（必須）
 * - 練習・イベント: 入館証のため、メールアドレスを登録したお子さんだけ選べる
 */
export function ChildrenAttendForm({
  eventId,
  redirectTo,
  list,
  festival,
  parentAttending,
}: {
  eventId: string;
  redirectTo: string;
  list: ChildRow[];
  festival: boolean;
  parentAttending: boolean;
}) {
  const [checked, setChecked] = useState<Record<string, boolean>>(Object.fromEntries(list.map((c) => [c.id, c.attending])));
  const [roles, setRoles] = useState<Record<string, string>>(Object.fromEntries(list.map((c) => [c.id, c.role ?? ""])));
  const [others, setOthers] = useState<Record<string, string>>(Object.fromEntries(list.map((c) => [c.id, c.roleOther ?? ""])));
  const missingRole = festival
    ? list.filter((c) => checked[c.id] && (!roles[c.id] || (roles[c.id] === "OTHER" && !others[c.id]?.trim()))).length
    : 0;

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-bold text-neutral-800">👪 一緒に参加するお子さん</h2>
      {!parentAttending ? (
        <p className="mt-1.5 text-xs text-neutral-400">あなたの回答を「参加」にすると、一緒に参加するお子さんを選べます。</p>
      ) : (
        <form action={`/api/events/${eventId}/children`} method="POST" className="mt-3 space-y-2.5">
          <input type="hidden" name="redirectTo" value={redirectTo} />
          {list.map((c) => {
            const disabled = !festival && !c.hasEmail;
            return (
              <div key={c.id} className={`rounded-xl border px-3 py-2.5 ${checked[c.id] ? "border-emerald-300 bg-emerald-50/50" : "border-neutral-200"}`}>
                <label className={`flex items-center gap-2.5 text-sm font-semibold ${disabled ? "text-neutral-400" : "text-neutral-800"}`}>
                  <input
                    type="checkbox"
                    name="childIds"
                    value={c.id}
                    checked={!!checked[c.id] && !disabled}
                    disabled={disabled}
                    onChange={(e) => setChecked({ ...checked, [c.id]: e.target.checked })}
                    className="h-5 w-5 accent-emerald-600"
                  />
                  {c.displayName}
                </label>
                {disabled && (
                  <p className="mt-1 pl-7 text-[11px] text-amber-700">
                    メールアドレスが未登録です（入館証に必要）。
                    <Link href="/me" className="font-semibold underline underline-offset-2">
                      プロフィールで登録
                    </Link>
                  </p>
                )}
                {festival && checked[c.id] && (
                  <div className="mt-2 space-y-1.5 pl-7">
                    <select
                      name={`role_${c.id}`}
                      value={roles[c.id]}
                      onChange={(e) => setRoles({ ...roles, [c.id]: e.target.value })}
                      aria-label={`${c.displayName}さんの役割`}
                      className={`w-full rounded-lg border px-2.5 py-2 text-sm focus:border-orange-500 focus:outline-none ${
                        roles[c.id] ? "border-neutral-300 bg-white" : "border-amber-300 bg-amber-50 text-neutral-500"
                      }`}
                    >
                      <option value="">役割を選んでください</option>
                      {FESTIVAL_ROLES.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    {roles[c.id] === "OTHER" && (
                      <input
                        name={`roleOther_${c.id}`}
                        value={others[c.id]}
                        onChange={(e) => setOthers({ ...others, [c.id]: e.target.value })}
                        maxLength={MAX_ROLE_OTHER_LENGTH}
                        placeholder="役割を入力"
                        className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm"
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <button
            type="submit"
            disabled={missingRole > 0}
            className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white disabled:opacity-40"
          >
            {missingRole > 0 ? `お子さんの役割を選んでください（${missingRole}人）` : "お子さんの参加を保存する"}
          </button>
          <p className="text-[11px] leading-relaxed text-neutral-400">
            お子さんの参加日はあなたと同じになります。あなたが「参加」以外に変えると、お子さんの参加も取り消されます。
          </p>
        </form>
      )}
    </section>
  );
}
