import { isPushConfigured } from "@/lib/push";
import { FlashMessage } from "@/components/FlashMessage";
import { SurveyForm } from "@/components/SurveyForm";
import { BackLink, PageTitle } from "@/components/ui";
import { getSurveyEventOptions } from "@/lib/queries";

function eventOptionLabel(e: { title: string; eventDate: Date | null }) {
  if (!e.eventDate) return `${e.title}（日時未定）`;
  const d = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", weekday: "short" }).format(e.eventDate);
  return `${e.title}（${d}）`;
}


export default async function NewSurveyPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; event?: string }>;
}) {
  const { ok, error, event } = await searchParams;
  const eventRows = await getSurveyEventOptions();
  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <BackLink href="/admin/surveys" label="アンケート管理" />
      <PageTitle>アンケートを作成</PageTitle>
      <p className="text-xs text-neutral-400">メンバー全員が回答の対象になります（「関連する予定」を選ぶと、その予定に参加・調整中の人だけ）。</p>
      <SurveyForm
        action="/api/admin/surveys"
        submitLabel="作成する"
        canNotify={isPushConfigured()}
        defaultValues={{ eventId: eventRows.some((e) => e.id === event) ? event : "" }}
        eventOptions={eventRows.map((e) => ({ value: e.id, label: eventOptionLabel(e) }))}
      />
    </div>
  );
}
