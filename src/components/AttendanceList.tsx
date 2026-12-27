import { Avatar } from "@/components/Avatar";
import { GuestActions } from "@/components/GuestActions";
import { attendDaysLabel, attendsOn, formatDayKey } from "@/lib/multiday";
import { FESTIVAL_ROLES, roleShortLabel } from "@/lib/roles";

type Member = {
  id: string;
  displayName: string;
  /** アプリの中で出す名前（「ニックネーム（姓 名）」） */
  shownName: string;
  pictureUrl: string | null;
  isGuest: boolean;
  guestAddedBy: string | null;
  guestEmail?: string | null;
  /** メンバーのお子さんなら親のID */
  parentId?: string | null;
};
type Response = {
  status: "ATTENDING" | "NOT_ATTENDING" | "UNDECIDED";
  note: string | null;
  proxyBy?: string | null;
  attendDays?: string | null;
  role?: string | null;
  roleOther?: string | null;
};

const GROUPS = [
  { key: "ATTENDING", label: "参加", dot: "bg-emerald-500", text: "text-emerald-700" },
  { key: "UNDECIDED", label: "調整中", dot: "bg-sky-400", text: "text-sky-700" },
  { key: "NOT_ATTENDING", label: "不参加", dot: "bg-neutral-400", text: "text-neutral-500" },
] as const;

/** 参加状況を「参加・調整中・不参加・未回答」のグループに分けて表示する。メモも名前の下に出す */
export function AttendanceList({
  eventId,
  answered,
  unanswered,
  nameById,
  viewer,
  redirectTo,
  lastMinuteIds,
  dayKeys,
  showRoles = false,
}: {
  eventId: string;
  answered: { member: Member; response: Response }[];
  unanswered: Member[];
  nameById: Map<string, string>;
  viewer: { id: string; isAdmin: boolean };
  redirectTo: string;
  /** 「直前の変更」があったメンバー（管理画面で目立たせる） */
  lastMinuteIds?: Set<string>;
  /** 複数日の予定の各日（"YYYY-MM-DD"）。2日以上なら、日ごとの参加人数と片日参加の表示を出す */
  dayKeys?: string[];
  /** よさこい祭りなら、参加者の役割と役割ごとの人数を出す */
  showRoles?: boolean;
}) {
  const multiDay = (dayKeys?.length ?? 0) > 1;
  return (
    <div className="space-y-4">
      {GROUPS.map((g) => {
        const list = answered.filter((a) => a.response.status === g.key);
        if (list.length === 0) return null;
        return (
          <div key={g.key}>
            <p className={`mb-1.5 flex items-center gap-1.5 text-xs font-bold ${g.text}`}>
              <span className={`h-2 w-2 rounded-full ${g.dot}`} />
              {g.label} {list.length}人
              <span className="font-semibold opacity-80">
                （大人 {list.filter((a) => !a.member.parentId).length}・お子さん {list.filter((a) => !!a.member.parentId).length}）
              </span>
            </p>
            {showRoles && g.key === "ATTENDING" && (
              <p className="-mt-0.5 mb-1.5 flex flex-wrap gap-1.5 text-[11px] font-semibold text-orange-800">
                {[...FESTIVAL_ROLES.filter((r) => r.value !== "OTHER"), { value: "OTHER", short: "その他" }, { value: "", short: "役割未選択" }]
                  .map((r) => ({ ...r, n: list.filter((a) => (a.response.role ?? "") === r.value).length }))
                  .filter((r) => r.n > 0)
                  .map((r) => (
                    <span key={r.value || "none"} className={`rounded-full px-2 py-0.5 ${r.value ? "bg-orange-50" : "bg-amber-100 text-amber-800"}`}>
                      {r.short} {r.n}人
                    </span>
                  ))}
              </p>
            )}
            {multiDay && g.key === "ATTENDING" && (
              <p className="-mt-0.5 mb-1.5 flex flex-wrap gap-1.5 text-[11px] font-semibold text-emerald-800">
                {dayKeys!.map((k) => (
                  <span key={k} className="rounded-full bg-emerald-50 px-2 py-0.5">
                    {formatDayKey(k)} {list.filter((a) => attendsOn(a.response.attendDays, k)).length}人
                  </span>
                ))}
              </p>
            )}
            <ul className="divide-y divide-neutral-100">
              {list.map(({ member: m, response }) => {
                // お子さんは親のプロフィールで編集するので、ここでは編集ボタンを出さない
                const isChild = !!m.parentId;
                const canEditGuest = m.isGuest && !isChild && (viewer.isAdmin || m.guestAddedBy === viewer.id);
                const canSeeEmail = isChild ? viewer.isAdmin || m.parentId === viewer.id : canEditGuest;
                return (
                  <li key={m.id} className="flex flex-wrap items-center gap-2.5 py-2">
                    <Avatar name={m.displayName} pictureUrl={m.pictureUrl} size={30} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-neutral-800">
                        {m.shownName}
                        {m.id === viewer.id && <span className="text-[11px] font-normal text-neutral-400">（あなた）</span>}
                        {m.isGuest && (
                          <span className="rounded-full bg-violet-50 px-1.5 py-0.5 text-[10px] font-bold text-violet-700">
                            {isChild ? "子ども" : "体験"}
                          </span>
                        )}
                        {/* 役割: 「参加」は必須（未選択なら目立たせる）、「調整中」は選んである人だけ表示 */}
                        {showRoles &&
                          (!m.isGuest || isChild) &&
                          (response.status === "ATTENDING" || (response.status === "UNDECIDED" && response.role)) && (
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                response.role ? "bg-orange-50 text-orange-700" : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {roleShortLabel(response.role, response.roleOther) ?? "役割未選択"}
                            </span>
                          )}
                        {multiDay && response.status === "ATTENDING" && attendDaysLabel(response.attendDays, dayKeys!) && (
                          <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                            {attendDaysLabel(response.attendDays, dayKeys!)}
                          </span>
                        )}
                        {response.proxyBy && (
                          <span className="rounded-full bg-neutral-100 px-1.5 py-0.5 text-[10px] font-bold text-neutral-500">
                            管理者が代理入力
                          </span>
                        )}
                        {lastMinuteIds?.has(m.id) && (
                          <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            ⚠ 直前に変更
                          </span>
                        )}
                      </p>
                      {response.note && (
                        <p className="mt-0.5 break-words text-xs text-neutral-500">💬 {response.note}</p>
                      )}
                      {canSeeEmail && m.guestEmail && (
                        <p className="truncate text-[11px] text-neutral-400">✉ {m.guestEmail}</p>
                      )}
                      {isChild && nameById.get(m.parentId!) && (
                        <p className="text-[11px] text-neutral-400">{nameById.get(m.parentId!)}さんの家族</p>
                      )}
                      {m.isGuest && !isChild && m.guestAddedBy && nameById.get(m.guestAddedBy) && (
                        <p className="text-[11px] text-neutral-400">{nameById.get(m.guestAddedBy)}さんが追加</p>
                      )}
                    </div>
                    {canEditGuest && (
                      <GuestActions
                        eventId={eventId}
                        memberId={m.id}
                        displayName={m.displayName}
                        status={response.status}
                        note={response.note}
                        email={m.guestEmail}
                        redirectTo={redirectTo}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}

      {unanswered.length > 0 && (
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-amber-700">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            未回答 {unanswered.length}人
          </p>
          <div className="flex flex-wrap gap-1.5">
            {unanswered.map((m) => (
              <span key={m.id} className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs text-neutral-500">
                {m.shownName}
              </span>
            ))}
          </div>
        </div>
      )}

      {answered.length === 0 && unanswered.length === 0 && (
        <p className="text-sm text-neutral-400">まだメンバーがいません</p>
      )}
    </div>
  );
}
