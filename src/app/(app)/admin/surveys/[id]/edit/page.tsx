import { notFound } from "next/navigation";
import { getSurveyWithQuestions, getSurveyResponseCount, getSurveyEventOptions } from "@/lib/queries";
import { toDatetimeLocalValue } from "@/lib/labels";
import { FlashMessage } from "@/components/FlashMessage";
import { SurveyForm } from "@/components/SurveyForm";
import { BackLink, PageTitle } from "@/components/ui";
import { showIfFromOptionId } from "@/lib/surveys";

function eventOptionLabel(e: { title: string; eventDate: Date | null }) {
  if (!e.eventDate) return `${e.title}（日時未定）`;
  const d = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", weekday: "short" }).format(e.eventDate);
  return `${e.title}（${d}）`;
}


export default async function EditSurveyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const { ok, error } = await searchParams;

  const detail = await getSurveyWithQuestions(id);
  if (!detail) notFound();
  const [responseCount, eventRows] = await Promise.all([
    getSurveyResponseCount(id),
    getSurveyEventOptions(detail.survey.eventId),
  ]);

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <BackLink href={`/admin/surveys/${id}`} label="集計" />
      <PageTitle>アンケートを編集</PageTitle>
      <SurveyForm
        action={`/api/admin/surveys/${id}`}
        submitLabel="更新する"
        hasExistingResponses={responseCount > 0}
        defaultValues={{
          title: detail.survey.title,
          description: detail.survey.description ?? "",
          closesAtLocal: toDatetimeLocalValue(detail.survey.closesAt),
          eventId: detail.survey.eventId ?? "",
        }}
        eventOptions={eventRows.map((e) => ({ value: e.id, label: eventOptionLabel(e) }))}
        initialQuestions={detail.questions.map((q) => ({
          type: q.type,
          questionText: q.questionText,
          required: q.required,
          options: q.options.map((o) => o.label),
          showIf: showIfFromOptionId(q.showIfOptionId, detail.questions),
        }))}
      />
    </div>
  );
}
