import { attendDaysLabel, formatDayKey, parseAttendDays } from "@/lib/multiday";
import { features } from "@/orgs";
import { RoleSelect } from "@/components/RoleSelect";
import { PARTIAL_APPROVAL_LABEL } from "@/lib/labels";
import { MemoInput } from "@/components/MemoInput";

type Status = "ATTENDING" | "NOT_ATTENDING" | "UNDECIDED" | null | undefined;

const OPTIONS = [
  {
    value: "ATTENDING",
    label: "参加",
    active: "border-emerald-600 bg-emerald-600 text-white shadow-sm",
  },
  {
    value: "UNDECIDED",
    label: "調整中",
    active: "border-sky-600 bg-sky-600 text-white shadow-sm",
  },
  {
    value: "NOT_ATTENDING",
    label: "不参加",
    active: "border-neutral-600 bg-neutral-600 text-white shadow-sm",
  },
] as const;

const idle = "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300 active:bg-neutral-50";

/**
 * 出欠の回答ボタン。
 * - compact（ホームのカード用）: ボタンだけ。押すとすぐ回答（既存のメモはそのまま残る）
 * - full（予定の詳細用）: メモ欄つき。ボタンを押すと回答とメモを一緒に保存する
 */
export function RespondForm({
  eventId,
  currentStatus,
  currentNote,
  redirectTo,
  variant = "compact",
  dayKeys = [],
  currentAttendDays,
  showRoles = false,
  currentRole,
  currentRoleOther,
}: {
  eventId: string;
  currentStatus: Status;
  currentNote?: string | null;
  redirectTo: string;
  variant?: "compact" | "full";
  /** 複数日の予定の各日。2日以上なら、詳細画面で片日参加を選べる */
  dayKeys?: string[];
  currentAttendDays?: string | null;
  /** よさこい祭りなら、詳細画面で参加するときの役割を選べる */
  showRoles?: boolean;
  currentRole?: string | null;
  currentRoleOther?: string | null;
}) {
  // 片日参加は、団体の設定でオンのときだけ選べる
  const multiDay = variant === "full" && dayKeys.length > 1 && features.partialDays;
  const partialLabel = currentStatus === "ATTENDING" ? attendDaysLabel(currentAttendDays, dayKeys) : null;
  const chosen = parseAttendDays(currentAttendDays);
  // メモ欄で Enter（完了）を押したときに、今の回答のまま保存するためのボタン
  const saveSelector = !currentStatus
    ? null
    : partialLabel
      ? dayKeys.length === 2 && chosen?.length === 1
        ? `button[name="days"][value="${chosen[0]}"]`
        : 'button[name="partial"]'
      : `button[name="status"][value="${currentStatus}"]`;
  return (
    <form action={`/api/events/${eventId}/respond`} method="POST" className="space-y-3">
      <input type="hidden" name="redirectTo" value={redirectTo} />
      {/* 詳細画面の「参加」は全日参加（片日参加は下の「片日だけ参加する」から） */}
      {multiDay && <input type="hidden" name="resetDays" value="1" />}
      {variant === "full" && showRoles && (
        <RoleSelect
          defaultRole={currentStatus === "ATTENDING" || currentStatus === "UNDECIDED" ? currentRole : null}
          defaultOther={currentRoleOther}
          required
        />
      )}
      <div className="grid grid-cols-3 gap-2">
        {OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="submit"
            name="status"
            value={opt.value}
            // お祭りでは役割を選ばないと「参加」を押せない（調整中は任意で一緒に保存、不参加は役割なし）
            formNoValidate={opt.value !== "ATTENDING"}
            aria-pressed={currentStatus === opt.value && !(opt.value === "ATTENDING" && partialLabel)}
            className={`rounded-xl border py-2.5 text-sm font-bold transition ${
              currentStatus === opt.value && !(opt.value === "ATTENDING" && partialLabel) ? opt.active : idle
            }`}
          >
            {multiDay && opt.value === "ATTENDING" ? "全日参加" : opt.label}
          </button>
        ))}
      </div>
      {multiDay && (
        // 片日参加はイレギュラーなので、目立たない小さな文字リンクにしておく（片日で回答中のときだけ開いた状態）
        <details open={!!partialLabel} className="group [&_summary::-webkit-details-marker]:hidden">
          <summary className="cursor-pointer list-none text-right text-[11px] font-semibold text-neutral-400 underline-offset-2 hover:underline">
            {partialLabel ? (
              <span className="text-emerald-700">{partialLabel}で回答中</span>
            ) : (
              <>
                どうしても片日しか参加できない場合 <span className="group-open:hidden">▾</span>
                <span className="hidden group-open:inline">▴</span>
              </>
            )}
          </summary>
          <p className="mt-1.5 text-[11px] text-neutral-500">参加できる日を選んでください（基本は全日参加です）。</p>
          {/* 片日参加は、運営陣に許可をとってから。チェックを入れると日のボタンが押せるようになる */}
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-2">
          <input
            id={`partial-ok-${eventId}`}
            type="checkbox"
            name="partialApproved"
            value="1"
            defaultChecked={!!partialLabel}
            className="peer h-4 w-4 accent-emerald-600"
          />
          <label htmlFor={`partial-ok-${eventId}`} className="min-w-0 flex-1 text-xs font-bold text-neutral-700">
            {PARTIAL_APPROVAL_LABEL}
          </label>
          <div className="pointer-events-none w-full opacity-40 peer-checked:pointer-events-auto peer-checked:opacity-100">
          {dayKeys.length === 2 ? (
            <div className="grid grid-cols-2 gap-2">
              {dayKeys.map((k) => {
                const active = partialLabel && chosen?.length === 1 && chosen[0] === k;
                return (
                  <button
                    key={k}
                    type="submit"
                    name="days"
                    value={k}
                    aria-pressed={!!active}
                    className={`rounded-xl border py-2.5 text-sm font-bold transition ${
                      active ? "border-emerald-600 bg-emerald-600 text-white shadow-sm" : idle
                    }`}
                  >
                    {formatDayKey(k)}だけ参加
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                {dayKeys.map((k) => (
                  <label
                    key={k}
                    className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-neutral-700 has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50"
                  >
                    <input
                      type="checkbox"
                      name="days"
                      value={k}
                      defaultChecked={!!partialLabel && !!chosen?.includes(k)}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    {formatDayKey(k)}
                  </label>
                ))}
              </div>
              <button
                type="submit"
                name="partial"
                value="1"
                className="w-full rounded-xl border border-emerald-600 bg-white py-2.5 text-sm font-bold text-emerald-700"
              >
                選んだ日に参加する
              </button>
            </div>
          )}
          </div>
          </div>
        </details>
      )}
      {/* メモは回答ボタンの下に置く（入力してから回答ボタンを押すと一緒に保存される） */}
      {variant === "full" && (
        <div>
          <label htmlFor={`note-${eventId}`} className="mb-1 block text-xs font-semibold text-neutral-500">
            メモ（任意）
          </label>
          <MemoInput id={`note-${eventId}`} defaultValue={currentNote ?? ""} saveSelector={saveSelector} />
        </div>
      )}
      {variant === "full" && (
        <p className="text-[11px] text-neutral-400">
          {currentStatus
            ? "メモを書いたら、キーボードの「完了」か、今の回答のボタンをもう一度押すと保存されます。"
            : "メモを付けるときは、先にメモを書いてから回答のボタンを押してください。"}
        </p>
      )}
    </form>
  );
}
