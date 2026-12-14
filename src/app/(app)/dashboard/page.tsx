import Link from "next/link";
import { getCurrentMember } from "@/lib/auth";
import {
  getAllEventsForMember,
  getUpcomingOpenEventsForMember,
  getUnreadNotices,
  getUnreadNoticeCount,
  getSurveysForMember,
} from "@/lib/queries";
import { FlashMessage } from "@/components/FlashMessage";
import { EventCard } from "@/components/EventCard";
import { MonthCalendar } from "@/components/CalendarView";
import { NoticeListItem } from "@/components/NoticeListItem";
import { ListLinkCard } from "@/components/ui";
import { jstDateKey, jstTodayKey, parseMonthParam } from "@/lib/calendar";
import { deadlineLabel, formatEventDate, isSurveyOpen } from "@/lib/labels";
import { eventLastDayKey } from "@/lib/multiday";
import { getIntro } from "@/lib/intro";
import { features } from "@/orgs";
import { getHomeSchedules, latestUpdate } from "@/lib/eventSchedule";
import { GatherCard, TomorrowList } from "@/components/ScheduleGather";
import { ScheduleNextUp } from "@/components/ScheduleNextUp";
import { AutoRefresh } from "@/components/AutoRefresh";
import { isRecentFuri } from "@/lib/furiVideo";
import { getLatestFuriVideo } from "@/lib/furiVideoQueries";
import { isTreasurer, myFeeItems, treasurerCounts } from "@/lib/fees";
import { yen } from "@/lib/feeRules";
import { countPendingMembers } from "@/lib/approval";

function daysUntilLabel(date: Date): string {
  const diff = Math.round(
    (new Date(`${jstDateKey(date)}T00:00:00Z`).getTime() -
      new Date(`${jstTodayKey()}T00:00:00Z`).getTime()) /
      (24 * 60 * 60 * 1000),
  );
  if (diff <= 0) return "今日";
  if (diff === 1) return "明日";
  return `あと${diff}日`;
}

function UpdatedAt({ rows }: { rows: { updatedAt: Date }[] }) {
  const last = latestUpdate(rows as never);
  if (!last) return null;
  const t = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", hour: "numeric", minute: "2-digit", hour12: false }).format(last);
  return <span className="ml-auto text-[11px] font-normal text-neutral-400">{t} 更新</span>;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; month?: string }>;
}) {
  const { ok, error, month } = await searchParams;
  const member = await getCurrentMember();
  if (!member) return null;

  const [upcoming, allRows, unreadNotices, unreadNoticeCount, surveyRows] =
    await Promise.all([
      getUpcomingOpenEventsForMember(member.id),
      getAllEventsForMember(member.id),
      getUnreadNotices(member.id, member.lastSeenNoticesAt, 3),
      getUnreadNoticeCount(member.id, member.lastSeenNoticesAt),
      getSurveysForMember(member.id),
    ]);
  const myIntro = await getIntro(member.id);
  // 会費: 自分の未払い（お子さんの分は親にまとまっている）と、会計担当向けの未払い件数
  const myUnpaidFees = features.fees
    ? (await myFeeItems(member.id)).filter((r) => r.item.status === "UNPAID" && !r.item.reportedAt) // 「払いました」を押した分は、確認が済むまでホームに出さない
    : [];
  const treasurer = await isTreasurer(member);
  // 管理者には、承認待ちの人がいるときだけ、ホームの上のほうに知らせる
  const pendingApprovals = member.role === "ADMIN" ? await countPendingMembers() : 0;
  const treasurerCount = treasurer ? await treasurerCounts() : { unpaid: 0, waiting: 0 };

  // 回答が必要な予定（締切が近い順 → 日付順）
  const unanswered = upcoming
    .filter((r) => !r.response)
    .sort(
      (a, b) =>
        (a.event.responseDeadline?.getTime() ??
          a.event.eventDate?.getTime() ??
          Infinity) -
        (b.event.responseDeadline?.getTime() ??
          b.event.eventDate?.getTime() ??
          Infinity),
    );
  // 次に参加する予定（今日以降で「参加」と回答しているもののうち一番近いもの）
  const todayKey = jstTodayKey();
  // お祭りの当日: 当日スケジュール（しおり）がある予定を、ホームの一番上に出す
  const todaySchedules = features.daySchedule
    ? await getHomeSchedules(todayKey)
    : [];
  const latestFuri = features.furiVideo ? await getLatestFuriVideo().catch(() => null) : null;
  const nextAttending = allRows
    .filter(
      (r) =>
        r.response?.status === "ATTENDING" &&
        r.event.eventDate &&
        eventLastDayKey(r.event)! >= todayKey,
    )
    .sort(
      (a, b) => a.event.eventDate!.getTime() - b.event.eventDate!.getTime(),
    )[0];
  const pendingSurveys = surveyRows.filter(
    (r) => !r.answered && isSurveyOpen(r.survey),
  );

  const todoCount = unanswered.length + pendingSurveys.length;
  const { y, m } = parseMonthParam(month);
  const redirectTo = month ? `/dashboard?month=${month}` : "/dashboard";

  return (
    <div className="space-y-6">
      <FlashMessage ok={ok} error={error} />

      <section>
        <p className="text-xs font-medium text-neutral-400">こんにちは</p>
        <h1 className="text-xl font-bold tracking-tight text-neutral-900">
          {member.displayName}さん
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          {todoCount > 0 ? (
            <>
              回答が必要なものが{" "}
              <span className="font-bold text-amber-700">{todoCount}件</span>{" "}
              あります
            </>
          ) : (
            "回答が必要なものはありません 🎉"
          )}
        </p>
        {unreadNoticeCount > 0 && (
          <p className="text-sm text-neutral-500">
            未読のお知らせが{" "}
            <span className="font-bold text-red-600">
              {unreadNoticeCount}件
            </span>{" "}
            あります
          </p>
        )}
      </section>

      {pendingApprovals > 0 && (
        <Link
          href="/admin/members#pending"
          className="flex items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 shadow-sm active:scale-[0.99]"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-amber-800">管理者の方へ</p>
            <p className="text-[15px] font-bold text-neutral-900">承認待ち {pendingApprovals}人</p>
            <p className="text-[11px] text-neutral-500">新しくログインした人を確認して、承認してください</p>
          </div>
          <span className="shrink-0 text-xs font-bold text-amber-800">確認する ›</span>
        </Link>
      )}

      {/* お祭りの当日: いまと次の演舞（メンバー全員に表示） */}
      {todaySchedules.length > 0 && <AutoRefresh />}
      {todaySchedules.map(({ event, dayKey, isTomorrow, rows, flows }) =>
        isTomorrow ? (
          <section key={`${event.id}-${dayKey}`} className="space-y-2.5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-neutral-800">
              <span className="h-2 w-2 rounded-full bg-orange-500" />
              明日はお祭り　{event.title}
            </h2>
            <GatherCard rows={rows} tomorrow />
            <TomorrowList rows={rows} />
            <Link
              href={`/events/${event.id}/schedule`}
              className="block rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-center text-sm font-bold text-neutral-700 shadow-sm"
            >
              1日の流れをすべて見る
            </Link>
          </section>
        ) : (
        <section key={`${event.id}-${dayKey}`} className="space-y-2.5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-neutral-800">
            <span className="h-2 w-2 rounded-full bg-orange-500" />
            お祭り当日　{event.title}
            <UpdatedAt rows={rows} />
          </h2>
          <ScheduleNextUp rows={rows} flows={flows} />
          <Link
            href={`/events/${event.id}/schedule`}
            className="block rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-center text-sm font-bold text-neutral-700 shadow-sm"
          >
            1日の流れをすべて見る
          </Link>
        </section>
        )
      )}

      {/* 自己紹介をまだ書いていない人への案内（書くまで出す。一番上） */}
      {!myIntro && (
        <Link
          href="/me/intro"
          className="flex items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 active:scale-[0.99]"
        >
          <span className="text-2xl" aria-hidden>
            📝
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-sky-900">
              自己紹介を書きませんか？
            </span>
            <span className="block text-[11px] text-sky-800/80">
              写真とひとことで、メンバー紹介に載ります
            </span>
          </span>
          <span className="text-lg text-sky-300">›</span>
        </Link>
      )}

      {/* 未読のお知らせ（開いたお知らせは既読になって消える） */}
      {unreadNotices.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-neutral-800">
              <span className="h-2 w-2 rounded-full bg-red-500" />
              未読のお知らせ
              <span className="text-xs font-semibold text-red-600">
                {unreadNoticeCount}件
              </span>
            </h2>
            <Link
              href="/notices"
              className="text-xs font-semibold text-orange-600"
            >
              {unreadNoticeCount > unreadNotices.length
                ? `ほか${unreadNoticeCount - unreadNotices.length}件・`
                : ""}
              すべて見る ›
            </Link>
          </div>
          {unreadNotices.map(({ notice, eventTitle }) => (
            <NoticeListItem
              key={notice.id}
              notice={notice}
              eventTitle={eventTitle}
              unread
            />
          ))}
        </section>
      )}

      {/* 3. 回答待ちのアンケート */}
      {pendingSurveys.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-neutral-800">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            アンケートに回答してください
          </h2>
          {pendingSurveys.map(({ survey }) => (
            <ListLinkCard
              key={survey.id}
              href={`/surveys/${survey.id}`}
              highlight
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-[15px] font-bold text-neutral-900">
                  📋 {survey.title}
                </p>
                <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
                  未回答
                </span>
              </div>
              {deadlineLabel(survey.closesAt) && (
                <p className="mt-1 text-[11px] font-semibold text-amber-700">
                  ⏰ {deadlineLabel(survey.closesAt)}
                </p>
              )}
            </ListLinkCard>
          ))}
        </section>
      )}

      {myUnpaidFees.length > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-neutral-800">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            お支払いがあります
          </h2>
          {myUnpaidFees.map(({ item, charge }) => (
            <Link
              key={item.id}
              href="/my-fees"
              className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 shadow-sm active:scale-[0.99]"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold text-neutral-900">{charge.title}</p>
                <p className="text-[11px] text-neutral-500">
                  {charge.dueDate
                    ? `期限 ${Number(charge.dueDate.slice(5, 7))}/${Number(charge.dueDate.slice(8, 10))}`
                    : "期限なし"}
                </p>
              </div>
              <span className="shrink-0 text-base font-bold text-neutral-900">{yen(item.amount)}</span>
            </Link>
          ))}
        </section>
      )}

      {/* 次に参加する予定（一番上） */}
      {nextAttending && (
        <section className="space-y-2.5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-neutral-800">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            次に参加する予定
          </h2>
          {/* 目立ちすぎないよう、白いカードに小さな「あと○日」を添えるだけにしている */}
          <Link
            href={`/events/${nextAttending.event.id}`}
            className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-3.5 py-3 shadow-sm active:scale-[0.99]"
          >
            <span className="flex w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-emerald-50 py-1.5 text-emerald-700">
              {(() => {
                const label = daysUntilLabel(nextAttending.event.eventDate!);
                const m = label.match(/^あと(\d+)日$/);
                return m ? (
                  <>
                    <span className="text-[10px] font-semibold leading-none">
                      あと
                    </span>
                    <span className="mt-0.5 text-lg font-bold leading-none">
                      {m[1]}
                    </span>
                    <span className="mt-0.5 text-[10px] font-semibold leading-none">
                      日
                    </span>
                  </>
                ) : (
                  <span className="py-1.5 text-sm font-bold">{label}</span>
                );
              })()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-semibold text-neutral-500">
                {formatEventDate(
                  nextAttending.event.eventDate,
                  nextAttending.event.endDate,
                  nextAttending.event.hasStartTime,
                  nextAttending.event.endDay,
                )}
              </p>
              <p className="truncate text-[15px] font-bold text-neutral-900">
                {nextAttending.event.title}
              </p>
              {(nextAttending.event.location ||
                nextAttending.response?.note) && (
                <p className="truncate text-[11px] text-neutral-400">
                  {nextAttending.event.location && (
                    <>📍 {nextAttending.event.location}</>
                  )}
                  {nextAttending.event.location &&
                    nextAttending.response?.note &&
                    "　"}
                  {nextAttending.response?.note && (
                    <>💬 {nextAttending.response.note}</>
                  )}
                </p>
              )}
            </div>
            <span className="shrink-0 text-lg text-neutral-300">›</span>
          </Link>
        </section>
      )}

      {latestFuri && (
        <Link
          href="/furi"
          className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-3.5 py-3 shadow-sm active:scale-[0.99]"
        >
          <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-xl">
            ▶
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-neutral-500">
              フリ動画
              {isRecentFuri(latestFuri.createdAt) && (
                <span className="ml-1.5 rounded-md bg-orange-500 px-1.5 py-0.5 text-[10px] font-bold text-white">新着</span>
              )}
            </p>
            <p className="truncate text-[15px] font-bold text-neutral-900">{latestFuri.title}</p>
          </div>
          <span className="shrink-0 text-xs font-bold text-orange-700">見る ›</span>
        </Link>
      )}

      {/* 1. 回答が必要な予定 */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-neutral-800">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            回答してください
            {unanswered.length > 0 && (
              <span className="text-xs font-semibold text-amber-700">
                {unanswered.length}件
              </span>
            )}
          </h2>
          {upcoming.length > 0 && (
            <Link
              href="/events/answer"
              className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-semibold text-neutral-600"
            >
              まとめて回答
            </Link>
          )}
        </div>
        {unanswered.length === 0 ? (
          <p className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-4 text-center text-sm font-medium text-emerald-700">
            募集中の予定は、すべて回答済みです
          </p>
        ) : (
          unanswered.map(({ event, response }) => (
            <EventCard
              key={event.id}
              event={event}
              status={response?.status}
              note={response?.note}
              quickRespond={{ redirectTo }}
            />
          ))
        )}
      </section>

      {/* 4. カレンダー（全体の予定は「予定」タブで） */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-neutral-800">カレンダー</h2>
          <Link
            href="/events?view=list"
            className="text-xs font-semibold text-orange-600"
          >
            予定の一覧 ›
          </Link>
        </div>
        <MonthCalendar
          year={y}
          month={m}
          rows={allRows}
          monthHref={(mm) => `/dashboard?month=${mm}`}
          dayHref={(key) =>
            `/events?view=calendar&month=${key.slice(0, 7)}${key < todayKey ? "&past=1" : ""}#day-${key}`
          }
        />
      </section>

      {/* 会計担当だけに出す入口は、ほかの表示の邪魔にならないよう、ホームの一番下に置く */}
      {treasurer && (
        <Link
          href="/fees"
          className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-sm active:scale-[0.99]"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-neutral-500">会計担当</p>
            <p className="text-[15px] font-bold text-neutral-900">会費の管理</p>
          </div>
          <span className="shrink-0 text-xs font-bold text-neutral-600">
            {treasurerCount.waiting > 0
            ? `確認待ち ${treasurerCount.waiting}件 ›`
            : treasurerCount.unpaid > 0
              ? `未払い ${treasurerCount.unpaid}件 ›`
              : "見る ›"}
          </span>
        </Link>
      )}
    </div>
  );
}
