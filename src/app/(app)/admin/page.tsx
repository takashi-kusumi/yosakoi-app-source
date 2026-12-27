import Link from "next/link";
import { getEventsWithCounts, getLastMinuteChangeCounts } from "@/lib/queries";
import { jstTodayKey } from "@/lib/calendar";
import { isCalendarSyncConfigured } from "@/lib/googleCalendar";
import { FlashMessage } from "@/components/FlashMessage";
import { EventCard } from "@/components/EventCard";
import { PageTitle } from "@/components/ui";
import { ShareTextCard } from "@/components/ShareTextCard";
import { scheduleShareTemplate } from "@/lib/shareText";
import { getAppUrl } from "@/lib/serverAppUrl";
import { eventLastDayKey } from "@/lib/multiday";
import { features } from "@/orgs";
import { countPendingMembers } from "@/lib/approval";
import { getVapidPublicKey, isPushConfigured } from "@/lib/push";
import { PushSettingsCard } from "@/components/PushSettingsCard";

// 管理画面の「これからの予定」は、近い順にこの件数だけ出して、残りはたたむ
const UPCOMING_SHOWN = 5;

const tile = "flex flex-col gap-1 rounded-2xl border border-neutral-200 bg-white px-4 py-3.5 shadow-sm active:scale-[0.99]";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; past?: string }>;
}) {
  const { ok, error, past } = await searchParams;
  const rows = await getEventsWithCounts();
  const todayKey = jstTodayKey();
  const showPast = past === "1";
  const calendarOn = isCalendarSyncConfigured();
  const pendingApprovals = await countPendingMembers();
  const pushKey = isPushConfigured() ? getVapidPublicKey() : null;

  const upcoming = rows
    .filter((r) => !r.event.eventDate || eventLastDayKey(r.event)! >= todayKey)
    .sort((a, b) => (a.event.eventDate?.getTime() ?? Infinity) - (b.event.eventDate?.getTime() ?? Infinity));
  const scheduleTemplates = scheduleShareTemplate(
    upcoming.filter((r) => r.event.eventDate).slice(0, 15).map((r) => r.event),
    { appUrl: await getAppUrl() }
  );
  const lastMinuteCounts = await getLastMinuteChangeCounts(upcoming.map((r) => r.event));
  const pastRows = rows.filter((r) => r.event.eventDate && eventLastDayKey(r.event)! < todayKey);

  const renderRow = ({ event, counts, activeMemberCount }: (typeof rows)[number], muted = false) => (
    <EventCard
      key={event.id}
      event={event}
      href={`/admin/events/${event.id}`}
      muted={muted}
      rightSlot={
        <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
          参加 {counts.attending + counts.guestAttending}
        </span>
      }
      footer={
        <p className="mt-1.5 text-[11px] text-neutral-400">
          調整中 {counts.undecided} ・ 不参加 {counts.notAttending} ・ 未回答 {Math.max(0, activeMemberCount - counts.total)}
          {counts.guestAttending > 0 && ` ・ うち体験・子ども ${counts.guestAttending}`}
          {!muted && (lastMinuteCounts.get(event.id) ?? 0) > 0 && (
            <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
              ⚠ 直前の変更 {lastMinuteCounts.get(event.id)}件
            </span>
          )}
        </p>
      }
    />
  );

  return (
    <div className="space-y-5">
      <FlashMessage ok={ok} error={error} />
      <PageTitle>管理</PageTitle>

      <div className="grid grid-cols-2 gap-2.5">
        <Link href="/admin/events/new" className={`${tile} border-orange-200 bg-orange-50`}>
          <span className="text-lg">➕</span>
          <span className="text-sm font-bold text-orange-800">予定を作成</span>
        </Link>
        <Link href="/admin/events/import" className={tile}>
          <span className="text-lg">📄</span>
          <span className="text-sm font-bold text-neutral-800">CSVで予定を一括登録</span>
        </Link>
        <Link href="/admin/notices" className={tile}>
          <span className="text-lg">📢</span>
          <span className="text-sm font-bold text-neutral-800">お知らせ</span>
        </Link>
        <Link href="/admin/surveys" className={tile}>
          <span className="text-lg">📋</span>
          <span className="text-sm font-bold text-neutral-800">アンケート</span>
        </Link>
        {features.furiVideo && (
          <Link href="/admin/furi" className={`${tile} col-span-2`}>
            <span className="text-sm font-bold text-neutral-800">🎬 フリ動画</span>
            <span className="text-[11px] text-neutral-400">動画の追加・削除</span>
          </Link>
        )}
        <Link
          href={pendingApprovals > 0 ? "/admin/members#pending" : "/admin/members"}
          className={`${tile} col-span-2 ${pendingApprovals > 0 ? "border-amber-300 bg-amber-50" : ""}`}
        >
          <span className="flex items-center gap-2 text-sm font-bold text-neutral-800">
            👥 メンバー管理
            {pendingApprovals > 0 && (
              <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white">承認待ち {pendingApprovals}人</span>
            )}
          </span>
          <span className="text-[11px] text-neutral-400">新しく登録した人の承認・管理者の設定・利用停止</span>
        </Link>
      </div>

      <section className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-sm">
        <div className="min-w-0">
          <p className="text-sm font-bold text-neutral-800">Googleカレンダー連携</p>
          <p className="text-[11px] text-neutral-400">
            {calendarOn
              ? "有効：予定の作成・変更・削除が自動で反映されます"
              : "未設定（GOOGLE_CALENDAR_ID と GOOGLE_SERVICE_ACCOUNT_JSON を設定すると有効になります）"}
          </p>
        </div>
        {calendarOn && (
          <form action="/api/admin/calendar-sync" method="POST">
            <button
              type="submit"
              className="shrink-0 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-[11px] font-semibold text-neutral-600"
            >
              カレンダーに再反映
            </button>
          </form>
        )}
      </section>

      <section className="rounded-2xl border border-neutral-200 bg-white px-4 py-3.5 shadow-sm">
        <p className="text-sm font-bold text-neutral-800">これからの予定をまとめて見る</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-400">
          今日以降の予定を横に並べ、メンバーごとの回答を一覧にします（〇参加・×不参加・△調整中・-未回答。よさこい祭りは参加(踊り子)のように役割つき）。メールアドレス付き。
        </p>
        <Link
          href="/admin/events/upcoming"
          className="mt-2.5 block rounded-lg bg-neutral-900 py-2.5 text-center text-sm font-bold text-white"
        >
          一覧を見る（CSVも保存できます）
        </Link>
      </section>

      <ShareTextCard
        title="これからの予定をLINEに貼る"
        description="日時が決まっている今後の予定（最大15件）を一覧にします。"
        templates={scheduleTemplates}
      />

      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-neutral-700">これからの予定（{upcoming.length}件）</h2>
        {upcoming.length === 0 && (
          <p className="rounded-2xl border border-dashed border-neutral-300 bg-white px-4 py-8 text-center text-sm text-neutral-400">
            これからの予定はありません
          </p>
        )}
        {upcoming.slice(0, UPCOMING_SHOWN).map((r) => renderRow(r))}
        {upcoming.length > UPCOMING_SHOWN && (
          <details className="group space-y-2.5 [&_summary::-webkit-details-marker]:hidden">
            <summary className="block w-full cursor-pointer list-none rounded-xl border border-dashed border-neutral-300 py-2.5 text-center text-xs font-semibold text-neutral-500">
              <span className="group-open:hidden">残りの予定を表示 ▾（{upcoming.length - UPCOMING_SHOWN}件）</span>
              <span className="hidden group-open:inline">残りの予定を隠す ▲</span>
            </summary>
            {upcoming.slice(UPCOMING_SHOWN).map((r) => renderRow(r))}
          </details>
        )}
      </section>

      <Link
        href={showPast ? "/admin" : "/admin?past=1"}
        className="block w-full rounded-xl border border-dashed border-neutral-300 py-2.5 text-center text-xs font-semibold text-neutral-500"
      >
        {showPast ? "過去の予定を隠す ▲" : `過去の予定を表示 ▾（${pastRows.length}件）`}
      </Link>
      {showPast && <div className="space-y-2.5">{pastRows.map((r) => renderRow(r, true))}</div>}

      {/* この端末への通知。一度設定すれば触らないので、いちばん下に目立たない形で置く */}
      {pushKey ? (
        <PushSettingsCard publicKey={pushKey} />
      ) : (
        <p className="px-1 text-[11px] text-neutral-400">
          🔔 通知は未設定です（VAPID_PUBLIC_KEY と VAPID_PRIVATE_KEY を設定すると、承認待ちの人・お知らせ・アンケートをスマホへ通知できます）
        </p>
      )}
    </div>
  );
}
