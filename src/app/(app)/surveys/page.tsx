import { getCurrentMember } from "@/lib/auth";
import { getSurveysForMember, getUnreadNoticeCount } from "@/lib/queries";
import { PushSettingsCard } from "@/components/PushSettingsCard";
import { pushPublicKey } from "@/lib/pushMessages";
import { InfoTabs } from "@/components/InfoTabs";
import { deadlineLabel, formatDateTime, isSurveyOpen } from "@/lib/labels";
import { FlashMessage } from "@/components/FlashMessage";
import { EmptyState, ListLinkCard, PageTitle } from "@/components/ui";

export default async function SurveysPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { ok, error } = await searchParams;
  const member = await getCurrentMember();
  if (!member) return null;
  const pushKey = pushPublicKey();

  const [rows, unreadNotices] = await Promise.all([
    getSurveysForMember(member.id),
    getUnreadNoticeCount(member.id, member.lastSeenNoticesAt),
  ]);
  const pending = rows.filter((r) => !r.answered && isSurveyOpen(r.survey));
  const others = rows.filter((r) => !(!r.answered && isSurveyOpen(r.survey)));

  const item = ({ survey, answered, eventTitle }: (typeof rows)[number]) => {
    const open = isSurveyOpen(survey);
    const deadline = open ? deadlineLabel(survey.closesAt) : null;
    return (
      <ListLinkCard key={survey.id} href={`/surveys/${survey.id}`} highlight={open && !answered}>
        <div className="flex items-start justify-between gap-2">
          <p className="text-[15px] font-bold text-neutral-900">{survey.title}</p>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
              !open
                ? "bg-neutral-100 text-neutral-500"
                : answered
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-700"
            }`}
          >
            {!open ? "受付終了" : answered ? "回答済み" : "未回答"}
          </span>
        </div>
        {eventTitle && <p className="mt-1 text-[11px] font-semibold text-orange-700">🎯 {eventTitle}に参加・調整中の方へ</p>}
        {/* まだ答えていないアンケートの締切は、赤字で目立たせる */}
        <p className={`mt-1 ${deadline && !answered ? "text-sm font-bold text-red-600" : "text-xs text-neutral-400"}`}>
          {deadline ? `⏰ ${deadline}` : formatDateTime(survey.createdAt)}
        </p>
      </ListLinkCard>
    );
  };

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <PageTitle>お知らせ</PageTitle>
      <InfoTabs current="surveys" notices={unreadNotices} surveys={pending.length} />
      {pushKey && <PushSettingsCard publicKey={pushKey} variant="banner" />}

      {rows.length === 0 && <EmptyState>まだアンケートはありません</EmptyState>}

      {pending.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-neutral-700">回答をお願いします（{pending.length}件）</h2>
          {pending.map(item)}
        </section>
      )}
      {others.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-neutral-700">回答済み・終了</h2>
          {others.map(item)}
        </section>
      )}
    </div>
  );
}
