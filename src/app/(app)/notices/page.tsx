import Link from "next/link";
import { getReadNoticeIds, getNoticesList, getPendingSurveyCountForMember, markNoticesSeen } from "@/lib/queries";
import { PushSettingsCard } from "@/components/PushSettingsCard";
import { pushPublicKey } from "@/lib/pushMessages";
import { InfoTabs } from "@/components/InfoTabs";
import { getCurrentMember } from "@/lib/auth";
import { FlashMessage } from "@/components/FlashMessage";
import { EmptyState, PageTitle, primaryButton } from "@/components/ui";
import { NoticeListItem } from "@/components/NoticeListItem";

export default async function NoticesPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { ok, error } = await searchParams;
  const member = await getCurrentMember();
  if (!member) return null;
  const pushKey = pushPublicKey();
  const rows = await getNoticesList();
  const lastSeen = member.lastSeenNoticesAt;
  const [readIds, pendingSurveys] = await Promise.all([
    getReadNoticeIds(member.id, rows.map((r) => r.notice.id)),
    getPendingSurveyCountForMember(member.id),
  ]);
  // この一覧を開いたタイミングで既読にする（ナビの未読バッジをクリアするため）
  await markNoticesSeen(member.id);

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <PageTitle
        action={
          member.role === "ADMIN" ? (
            <Link href="/admin/notices/new" className={primaryButton}>
              ＋ 作成
            </Link>
          ) : undefined
        }
      >
        お知らせ
      </PageTitle>
      <InfoTabs current="notices" notices={0} surveys={pendingSurveys} />
      {pushKey && <PushSettingsCard publicKey={pushKey} variant="banner" />}
      {rows.length === 0 && <EmptyState>まだお知らせはありません</EmptyState>}
      <div className="space-y-2.5">
        {rows.map(({ notice, eventTitle, attachmentCount }) => (
          <NoticeListItem
            key={notice.id}
            notice={notice}
            eventTitle={eventTitle}
            attachmentCount={attachmentCount}
            unread={(!lastSeen || notice.createdAt > lastSeen) && !readIds.has(notice.id)}
          />
        ))}
      </div>
    </div>
  );
}
