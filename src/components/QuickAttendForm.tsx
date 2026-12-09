"use client";

import { PARTIAL_APPROVAL_LABEL } from "@/lib/labels";
import { features } from "@/orgs";
import { useState } from "react";
import { FESTIVAL_ROLES, MAX_ROLE_OTHER_LENGTH } from "@/lib/roles";

type Status = "ATTENDING" | "NOT_ATTENDING" | "UNDECIDED" | null | undefined;

const idle = "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300 active:bg-neutral-50";

/**
 * ホームのカード用の回答ボタン（よさこい祭り・複数日の予定向け）。
 * 「調整中」「不参加」は押すとすぐ回答。「参加」を押すと、その場で参加する日と役割を選ぶ欄が開き、「この内容で参加」で保存する。
 */
export function QuickAttendForm({
  eventId,
  redirectTo,
  currentStatus,
  days,
  showRoles,
}: {
  eventId: string;
  redirectTo: string;
  currentStatus: Status;
  /** 複数日の予定の各日（2日以上のときだけ日を選ぶ） */
  days: { key: string; label: string }[];
  showRoles: boolean;
}) {
  const [open, setOpen] = useState(false);
  // 片日参加はイレギュラーなので、小さなリンクを押したときだけ日の選択を出す
  const [showDays, setShowDays] = useState(false);
  // 片日参加は、団体の設定でオンのときだけ選べる
  const multiDay = days.length > 1 && features.partialDays;
  // 2日間なら「全日／○日だけ」から1つ、3日以上なら参加する日にチェック
  const [dayChoice, setDayChoice] = useState<string>("all");
  const [checkedDays, setCheckedDays] = useState<string[]>(days.map((d) => d.key));
  const [role, setRole] = useState("");
  // 片日参加は、運営陣に許可をとっている人だけ
  const [approved, setApproved] = useState(false);
  const [roleOther, setRoleOther] = useState("");

  // お祭りで「参加」するときは役割が必須
  const roleMissing = showRoles && (!role || (role === "OTHER" && !roleOther.trim()));
  const daysMissing = multiDay && days.length > 2 && checkedDays.length === 0;
  const allDays = !multiDay || (days.length === 2 ? dayChoice === "all" : checkedDays.length === days.length);
  const selectedDays = days.length === 2 ? (dayChoice === "all" ? [] : [dayChoice]) : checkedDays;
  const approvalMissing = multiDay && !allDays && !daysMissing && !approved;

  return (
    <form action={`/api/events/${eventId}/respond`} method="POST" className="space-y-2.5">
      <input type="hidden" name="redirectTo" value={redirectTo} />
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className={`rounded-xl border py-2.5 text-sm font-bold transition ${
            open || currentStatus === "ATTENDING" ? "border-emerald-600 bg-emerald-600 text-white shadow-sm" : idle
          }`}
        >
          参加 {open ? "▴" : "▾"}
        </button>
        <button
          type="submit"
          name="status"
          value="UNDECIDED"
          formNoValidate
          className={`rounded-xl border py-2.5 text-sm font-bold transition ${
            currentStatus === "UNDECIDED" ? "border-sky-600 bg-sky-600 text-white shadow-sm" : idle
          }`}
        >
          調整中
        </button>
        <button
          type="submit"
          name="status"
          value="NOT_ATTENDING"
          formNoValidate
          className={`rounded-xl border py-2.5 text-sm font-bold transition ${
            currentStatus === "NOT_ATTENDING" ? "border-neutral-600 bg-neutral-600 text-white shadow-sm" : idle
          }`}
        >
          不参加
        </button>
      </div>

      {open && (
        <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
          {multiDay && !showDays && (
            <p className="flex items-center justify-between gap-2 text-xs font-bold text-neutral-600">
              <span>全日参加（{days.length}日間）</span>
              <button
                type="button"
                onClick={() => setShowDays(true)}
                className="text-[11px] font-semibold text-neutral-400 underline underline-offset-2"
              >
                片日のみの場合
              </button>
            </p>
          )}
          {multiDay && showDays && (
            <div>
              <p className="mb-1.5 flex items-center justify-between text-xs font-bold text-neutral-600">
                <span>参加できる日</span>
                <button
                  type="button"
                  onClick={() => {
                    setShowDays(false);
                    setDayChoice("all");
                    setCheckedDays(days.map((d) => d.key));
                  }}
                  className="text-[11px] font-semibold text-neutral-400 underline underline-offset-2"
                >
                  全日参加に戻す
                </button>
              </p>
              {days.length === 2 ? (
                <div className="grid grid-cols-3 gap-1.5">
                  {[{ key: "all", label: "全日" }, ...days.map((d) => ({ key: d.key, label: `${d.label}のみ` }))].map((o) => (
                    <button
                      key={o.key}
                      type="button"
                      onClick={() => setDayChoice(o.key)}
                      aria-pressed={dayChoice === o.key}
                      className={`rounded-lg border px-1 py-2 text-xs font-bold ${
                        dayChoice === o.key ? "border-emerald-600 bg-emerald-600 text-white" : idle
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {days.map((d) => (
                    <label
                      key={d.key}
                      className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-neutral-700 has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50"
                    >
                      <input
                        type="checkbox"
                        checked={checkedDays.includes(d.key)}
                        onChange={(e) =>
                          setCheckedDays(e.target.checked ? [...checkedDays, d.key] : checkedDays.filter((k) => k !== d.key))
                        }
                        className="h-4 w-4 accent-emerald-600"
                      />
                      {d.label}
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {multiDay && showDays && !allDays && (
            <label className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs font-bold text-neutral-700">
              <input
                type="checkbox"
                checked={approved}
                onChange={(e) => setApproved(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              {PARTIAL_APPROVAL_LABEL}
            </label>
          )}

          {showRoles && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-neutral-600">役割（必須）</p>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                aria-label="役割"
                className={`w-full rounded-lg border px-2.5 py-2 text-sm focus:border-orange-500 focus:outline-none ${
                  role ? "border-neutral-300 bg-white text-neutral-800" : "border-amber-300 bg-amber-50 text-neutral-500"
                }`}
              >
                <option value="">役割を選んでください</option>
                {FESTIVAL_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
              {role === "OTHER" && (
                <input
                  type="text"
                  value={roleOther}
                  onChange={(e) => setRoleOther(e.target.value)}
                  maxLength={MAX_ROLE_OTHER_LENGTH}
                  placeholder="役割を入力（例: 衣装係）"
                  className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm placeholder:text-neutral-300 focus:border-orange-500 focus:outline-none"
                />
              )}
            </div>
          )}

          {/* 「この内容で参加」を押したときだけ送る値（調整中・不参加では送らない） */}
          <SubmitAttend
            disabled={roleMissing || daysMissing || approvalMissing}
            disabledLabel={
              daysMissing ? "参加する日を選んでください" : approvalMissing ? "許可のチェックを入れてください" : "役割を選んでください"
            }
            allDays={allDays}
            selectedDays={selectedDays}
            role={showRoles ? role : null}
            roleOther={roleOther}
          />
        </div>
      )}
    </form>
  );
}

/**
 * 「この内容で参加」ボタン。押したときに、参加する日と役割の値をフォームに足して送信する
 * （「調整中」「不参加」を押したときに、日や役割の値まで送られないようにするため）。
 */
function SubmitAttend({
  disabled,
  disabledLabel,
  allDays,
  selectedDays,
  role,
  roleOther,
}: {
  disabled: boolean;
  disabledLabel: string;
  allDays: boolean;
  selectedDays: string[];
  role: string | null;
  roleOther: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(e) => {
        const form = e.currentTarget.form;
        if (!form) return;
        const add = (name: string, value: string) => {
          const input = document.createElement("input");
          input.type = "hidden";
          input.name = name;
          input.value = value;
          form.appendChild(input);
        };
        if (allDays) {
          add("status", "ATTENDING");
          add("resetDays", "1");
        } else {
          add("partial", "1");
          add("partialApproved", "1");
          selectedDays.forEach((d) => add("days", d));
        }
        // 役割を選んだときだけ送る（空のときは、すでに選んである役割を残す）
        if (role) {
          add("role", role);
          if (role === "OTHER") add("roleOther", roleOther.trim());
        }
        form.submit();
      }}
      className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow-sm disabled:bg-neutral-300"
    >
      {disabled ? disabledLabel : "この内容で参加"}
    </button>
  );
}
