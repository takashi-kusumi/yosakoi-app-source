import { getCurrentMember } from "@/lib/auth";
import { getUpcomingOpenEventsForMember } from "@/lib/queries";
import { deadlineLabel, eventDateBlock, EVENT_TYPE_CHIP_CLASS, EVENT_TYPE_LABELS, formatEventDate } from "@/lib/labels";
import { FlashMessage } from "@/components/FlashMessage";
import { BulkAnswerForm, type BulkEventRow } from "@/components/BulkAnswerForm";
import { BackLink, EmptyState, PageTitle } from "@/components/ui";
import { hasRoles } from "@/lib/roles";
import { features } from "@/orgs";
import { getChildren, getChildResponsesForEvents } from "@/lib/children";

export default async function BulkAnswerPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { ok, error } = await searchParams;
  const member = await getCurrentMember();
  if (!member) return null;

  const upcoming = await getUpcomingOpenEventsForMember(member.id);
  // お子さんを登録している人だけ、予定ごとに「一緒に参加するお子さん」を選べる
  const kids = await getChildren(member.id);
  const kidAnswers = await getChildResponsesForEvents(
    upcoming.map((u) => u.event.id),
    kids.map((k) => k.id)
  );
  const rows: BulkEventRow[] = upcoming.map(({ event, response }) => {
    const d = eventDateBlock(event.eventDate);
    return {
      id: event.id,
      title: event.title,
      type: event.type,
      typeLabel: EVENT_TYPE_LABELS[event.type] ?? event.type,
      typeChipClass: EVENT_TYPE_CHIP_CLASS[event.type] ?? "bg-neutral-100 text-neutral-600",
      dateLabel: formatEventDate(event.eventDate, event.endDate, event.hasStartTime, event.endDay),
      weekday: d?.weekday ?? "",
      location: event.location,
      deadline: deadlineLabel(event.responseDeadline),
      status: response?.status ?? null,
      note: response?.note ?? null,
      hasRoles: hasRoles(event),
      role: response?.status !== "NOT_ATTENDING" ? (response?.role ?? null) : null,
      roleOther: response?.status !== "NOT_ATTENDING" ? (response?.roleOther ?? null) : null,
      children: [...(kidAnswers.get(event.id)?.entries() ?? [])].map(([id, a]) => ({ id, role: a.role, roleOther: a.roleOther })),
    };
  });

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <BackLink href="/dashboard" label="ホーム" />
      <PageTitle>まとめて回答</PageTitle>
      <p className="-mt-2 text-xs text-neutral-400">
        回答を受付中の予定を一覧で選んで、最後に一度だけ保存します（{rows.length}件）。
      </p>
      {rows.length === 0 ? <EmptyState>回答を受付中の予定はありません</EmptyState> : <BulkAnswerForm rows={rows} kids={kids.map((k) => ({ id: k.id, displayName: k.displayName, hasEmail: !features.passIssuer || !!k.email }))} />}
    </div>
  );
}
