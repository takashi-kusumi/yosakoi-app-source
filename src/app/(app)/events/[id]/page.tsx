import Link from "next/link";
import { features } from "@/orgs";
import { notFound } from "next/navigation";
import { getCurrentMember } from "@/lib/auth";
import { getEventWithResponses, getEventPhotos } from "@/lib/queries";
import { formatEventDate, isEventOpen, deadlineLabel, formatDateTime } from "@/lib/labels";
import { RespondForm } from "@/components/RespondForm";
import { FlashMessage } from "@/components/FlashMessage";
import { EventPhotoUpload } from "@/components/EventPhotoUpload";
import { ConfirmSubmitButton } from "@/components/ConfirmSubmitButton";
import { TypeChip, StatusBadge } from "@/components/EventCard";
import { AttendanceList } from "@/components/AttendanceList";
import { attendDaysLabel, eventDayKeys, formatDayKey } from "@/lib/multiday";
import { hasRoles, roleShortLabel } from "@/lib/roles";
import { ChildrenAttendForm } from "@/components/ChildrenAttendForm";
import { getChildren, getChildResponses } from "@/lib/children";
import { getOwnFlowsByDay, getScheduleByDay } from "@/lib/eventSchedule";

export default async function EventDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const { ok, error } = await searchParams;
  const member = await getCurrentMember();
  if (!member) return null;

  const detail = await getEventWithResponses(id);
  if (!detail) notFound();
  const photos = await getEventPhotos(id);
  // 自分のお子さん（登録している人だけ「一緒に参加するお子さん」を出す）
  const myChildren = await getChildren(member.id);
  const childAnswers = await getChildResponses(id, myChildren.map((c) => c.id));

  const { event } = detail;
  const scheduleDays = features.daySchedule
    ? [
        ...new Set([
          ...(await getScheduleByDay(id)).keys(),
          ...[...(await getOwnFlowsByDay(id))].filter(([, f]) => f.length > 0).map(([k]) => k),
        ]),
      ].sort()
    : [];
  const open = isEventOpen(event);
  const deadline = open ? deadlineLabel(event.responseDeadline) : null;
  const isAdmin = member.role === "ADMIN";
  const myAnswer = detail.answered.find((a) => a.member.id === member.id);
  // 複数日の予定（2日間のお祭りなど）の各日と、自分が片日参加ならその表示
  const dayKeys = eventDayKeys(event);
  // よさこい祭りでは、参加するときの役割を選ぶ
  const showRoles = hasRoles(event);
  const myRole =
    showRoles && (myAnswer?.response.status === "ATTENDING" || myAnswer?.response.status === "UNDECIDED")
      ? roleShortLabel(myAnswer.response.role, myAnswer.response.roleOther)
      : null;
  const myPartial =
    myAnswer?.response.status === "ATTENDING" ? attendDaysLabel(myAnswer.response.attendDays, dayKeys) : null;
  const selfPath = `/events/${event.id}`;
  const attendingList = detail.answered.filter((a) => a.response.status === "ATTENDING");
  const attendingCount = attendingList.length;
  const attendingChildren = attendingList.filter((a) => !!a.member.parentId).length;
  const mapUrl = event.location
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}`
    : null;

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />

      <div className="flex items-center justify-between">
        <Link href="/events" className="text-sm font-semibold text-neutral-500">
          ‹ 予定
        </Link>
        {isAdmin && (
          <Link
            href={`/admin/events/${event.id}`}
            className="rounded-full bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white"
          >
            管理する
          </Link>
        )}
      </div>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          <TypeChip type={event.type} />
          {!open && (
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-500">
              受付終了
            </span>
          )}
        </div>
        <h1 className="mt-2 text-xl font-bold leading-snug tracking-tight text-neutral-900">{event.title}</h1>

        <dl className="mt-3 space-y-1.5 text-sm">
          <div className="flex gap-2">
            <dt className="w-5 shrink-0 text-center" aria-label="日時">🗓</dt>
            <dd className="font-semibold text-neutral-800">{formatEventDate(event.eventDate, event.endDate, event.hasStartTime, event.endDay)}</dd>
          </div>
          {event.location && (
            <div className="flex gap-2">
              <dt className="w-5 shrink-0 text-center" aria-label="場所">📍</dt>
              <dd className="text-neutral-700">
                {event.location}
                {mapUrl && (
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-2 text-xs font-semibold text-orange-600"
                  >
                    地図 ↗
                  </a>
                )}
              </dd>
            </div>
          )}
          {event.feeAmount != null && (
            <div className="flex gap-2">
              <dt className="w-5 shrink-0 text-center" aria-label="参加費">💴</dt>
              <dd className="text-neutral-700">
                参加費 {event.feeAmount.toLocaleString()}円
                {myAnswer?.response.status === "ATTENDING" && (
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      myAnswer.response.feePaid ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"
                    }`}
                  >
                    {myAnswer.response.feePaid ? "支払済み" : "未払い"}
                  </span>
                )}
              </dd>
            </div>
          )}
        </dl>

        {event.description && (
          <p className="mt-4 whitespace-pre-wrap rounded-xl bg-neutral-50 px-3.5 py-3 text-sm leading-relaxed text-neutral-700">
            {event.description}
          </p>
        )}
      </section>

      {scheduleDays.length > 0 && (
        <Link
          href={`/events/${event.id}/schedule`}
          className="flex items-center gap-3 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3.5 active:scale-[0.99]"
        >
          <span className="text-2xl" aria-hidden>
            🗒
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-neutral-900">当日スケジュール（しおり）</span>
            <span className="block text-[11px] text-neutral-600">
              集合・移動・待機・演舞の時間と場所を、{scheduleDays.map(formatDayKey).join("・")}の分、見られます
            </span>
          </span>
          <span className="shrink-0 text-lg text-neutral-300">›</span>
        </Link>
      )}

      {features.passIssuer && member.canIssuePass && (
        <section className="rounded-2xl border border-sky-200 bg-sky-50/60 px-4 py-3.5">
          <p className="text-sm font-bold text-neutral-800">🎫 入館証発行担当</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">
            この予定の参加・調整中の人のリスト（メールアドレス付き）を画面で見られます。画面からCSVもダウンロードできます。取り扱いに注意してください。
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <Link
              href={`/events/${event.id}/pass`}
              className="rounded-lg bg-neutral-900 py-2 text-center text-xs font-bold text-white"
            >
              入館証用リストを見る
            </Link>
            <a
              href={`/api/admin/events/${event.id}/export`}
              className="rounded-lg border border-neutral-300 bg-white py-2 text-center text-xs font-bold text-neutral-800"
            >
              出欠CSV
            </a>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-neutral-800">あなたの回答</h2>
          <span className="flex items-center gap-1.5">
            {myRole && <span className="text-[11px] font-semibold text-orange-700">{myRole}</span>}
            {myPartial && <span className="text-[11px] font-semibold text-emerald-700">{myPartial}</span>}
            <StatusBadge status={myAnswer?.response.status} />
          </span>
        </div>
        {deadline && (
          <p className="-mt-1 mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">⏰ 回答{deadline}</p>
        )}
        {open ? (
          <>
          <RespondForm
            eventId={event.id}
            currentStatus={myAnswer?.response.status}
            currentNote={myAnswer?.response.note}
            redirectTo={selfPath}
            variant="full"
            dayKeys={dayKeys}
            currentAttendDays={myAnswer?.response.attendDays}
            showRoles={showRoles}
            currentRole={myAnswer?.response.role}
            currentRoleOther={myAnswer?.response.roleOther}
          />
          {myAnswer && (
            <form action={`/api/events/${event.id}/respond`} method="POST" className="mt-2 text-right">
              <input type="hidden" name="action" value="reset" />
              <input type="hidden" name="redirectTo" value={selfPath} />
              <button type="submit" className="text-xs font-semibold text-neutral-400 underline underline-offset-2">
                回答を取り消す（未回答に戻す）
              </button>
            </form>
          )}
          </>
        ) : (
          <p className="text-sm text-neutral-500">
            回答の受付は終了しました
            {event.responseDeadline && `（締切 ${formatDateTime(event.responseDeadline)}）`}。
            {myAnswer?.response.note && <span className="mt-1 block">💬 {myAnswer.response.note}</span>}
          </p>
        )}
      </section>

      {open && myChildren.length > 0 && (
        <ChildrenAttendForm
          eventId={event.id}
          redirectTo={selfPath}
          festival={showRoles}
          parentStatus={myAnswer?.response.status ?? null}
          list={myChildren.map((c) => ({
            id: c.id,
            displayName: c.displayName,
            hasEmail: !features.passIssuer || !!c.email,
            attending: childAnswers.has(c.id),
            role: childAnswers.get(c.id)?.role ?? null,
            roleOther: childAnswers.get(c.id)?.roleOther ?? null,
          }))}
        />
      )}

      <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-neutral-800">
          参加状況
          <span className="ml-2 text-xs font-semibold text-emerald-600">参加 {attendingCount}人（大人 {attendingCount - attendingChildren}・お子さん {attendingChildren}）</span>
        </h2>
        <AttendanceList
          eventId={event.id}
          answered={detail.answered}
          unanswered={detail.unanswered}
          nameById={detail.nameById}
          viewer={{ id: member.id, isAdmin }}
          redirectTo={selfPath}
          dayKeys={dayKeys}
          showRoles={showRoles}
        />
      </section>

      {/* よさこい祭りには体験者を追加しない */}
      {features.guests && open && !showRoles && (
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-neutral-800">体験者を追加</h2>
          <p className="mt-1 text-xs text-neutral-400">
            体験に来る人を、名前だけで参加者に追加できます（体験者本人のログインは不要です）。{features.passIssuer && "会場の入館証が必要な場合は、メールアドレスも入れてください（見られるのは追加した人と管理者だけです）。"}
          </p>
          <form action={`/api/events/${event.id}/guests`} method="POST" className="mt-3 space-y-2">
            <input type="hidden" name="action" value="add" />
            <input type="hidden" name="redirectTo" value={selfPath} />
            <input
              type="text"
              name="displayName"
              required
              maxLength={50}
              placeholder="体験者の名前"
              className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm placeholder:text-neutral-300 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
            />
            {features.passIssuer && (
              <input
                type="email"
                name="email"
                maxLength={254}
                autoComplete="off"
                placeholder="メールアドレス（任意）入館証の発行に使います"
                className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm placeholder:text-neutral-300 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
              />
            )}
            <input
              type="text"
              name="note"
              maxLength={100}
              placeholder="メモ（任意）例: ○○さんの友人"
              className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm placeholder:text-neutral-300 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
            />
            <button type="submit" className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-bold text-white">
              追加する
            </button>
          </form>
        </section>
      )}

      {(photos.length > 0 || isAdmin) && (
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-neutral-800">
            写真{photos.length > 0 ? `（${photos.length}枚）` : ""}
          </h2>
          {isAdmin && (
            <div className="mb-3">
              <EventPhotoUpload eventId={event.id} />
            </div>
          )}
          {photos.length > 0 && (
            <div className="grid grid-cols-3 gap-1.5">
              {photos.map((photo) => (
                <div key={photo.id} className="relative aspect-square overflow-hidden rounded-xl bg-neutral-100">
                  <a href={`/api/events/${event.id}/photos/${photo.id}`} target="_blank" rel="noopener noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/events/${event.id}/photos/${photo.id}`}
                      alt={photo.fileName ?? "写真"}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  </a>
                  {isAdmin && (
                    <form
                      action={`/api/events/${event.id}/photos/${photo.id}`}
                      method="POST"
                      className="absolute right-1 top-1"
                    >
                      <input type="hidden" name="action" value="delete" />
                      <ConfirmSubmitButton
                        message="この写真を削除しますか？"
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-xs text-white"
                      >
                        ✕
                      </ConfirmSubmitButton>
                    </form>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
