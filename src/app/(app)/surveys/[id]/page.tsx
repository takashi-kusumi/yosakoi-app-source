import { notFound } from "next/navigation";
import Link from "next/link";
import { getCurrentMember } from "@/lib/auth";
import { getSurveyWithQuestions, getMemberSurveyResponse, isSurveyTarget } from "@/lib/queries";
import { db } from "@/db";
import { events } from "@/db/schema";
import { eq } from "drizzle-orm";
import { FlashMessage } from "@/components/FlashMessage";
import { deadlineLabel, formatDateTime, isSurveyOpen } from "@/lib/labels";
import { BackLink, Card } from "@/components/ui";
import { SurveyAnswerFields } from "@/components/SurveyAnswerFields";
import { SurveyChildFields } from "@/components/SurveyChildFields";
import { getSurveyChildren } from "@/lib/surveys";
import { visibleQuestions } from "@/lib/surveyCondition";

type Detail = NonNullable<Awaited<ReturnType<typeof getSurveyWithQuestions>>>;
type Response = NonNullable<Awaited<ReturnType<typeof getMemberSurveyResponse>>>;

/** 1人分の回答の内容（受付終了のあとに見る用） */
function AnswerList({ questions, response }: { questions: Detail["questions"]; response: Response }) {
  return visibleQuestions(questions, (qid) => response.byQuestionId.get(qid)?.optionIds ?? []).map((q, index) => {
    const answer = response.byQuestionId.get(q.id);
    return (
      <Card key={q.id}>
        <p className="mb-2 text-sm font-bold text-neutral-800">
          Q{index + 1}. {q.questionText}
        </p>
        <p className="whitespace-pre-wrap text-sm text-neutral-600">
          {q.type === "TEXT"
            ? answer?.textAnswer || "（未回答）"
            : q.options
                .filter((o) => answer?.optionIds.includes(o.id))
                .map((o) => o.label)
                .join("、") || "（未回答）"}
        </p>
      </Card>
    );
  });
}

export default async function SurveyAnswerPage({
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

  const detail = await getSurveyWithQuestions(id);
  if (!detail) notFound();
  const myResponse = await getMemberSurveyResponse(id, member.id);
  // 予定に紐づくアンケートは、その予定に「参加」「調整中」と回答した人だけが答えられる
  const target = await isSurveyTarget(detail.survey, member.id);
  const [linkedEvent] = detail.survey.eventId
    ? await db.select({ id: events.id, title: events.title }).from(events).where(eq(events.id, detail.survey.eventId)).limit(1)
    : [];
  // 登録しているお子さんの分も、親がまとめて回答できる
  const children = await getSurveyChildren(detail.survey, member.id);
  const accepting = isSurveyOpen(detail.survey);
  const open = accepting && (target || !!myResponse);
  const deadline = accepting ? deadlineLabel(detail.survey.closesAt) : null;

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <div className="flex items-center justify-between">
        <BackLink href="/surveys" label="アンケート" />
        {member.role === "ADMIN" && (
          <Link
            href={`/admin/surveys/${id}`}
            className="rounded-full bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white"
          >
            集計を見る
          </Link>
        )}
      </div>

      <Card>
        <h1 className="text-xl font-bold leading-snug tracking-tight text-neutral-900">{detail.survey.title}</h1>
        {detail.survey.description && (
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-neutral-600">
            {detail.survey.description}
          </p>
        )}
        {linkedEvent && (
          <p className="mt-2 text-xs font-semibold text-orange-700">
            🎯 <Link href={`/events/${linkedEvent.id}`} className="underline underline-offset-2">{linkedEvent.title}</Link>
            に「参加」「調整中」と回答した方へのアンケートです
          </p>
        )}
        <p className={`mt-2 ${deadline && !myResponse ? "text-sm font-bold text-red-600" : "text-xs font-semibold text-neutral-400"}`}>
          {accepting ? (deadline ? `⏰ ${deadline}` : "締切なし") : `受付終了${detail.survey.closesAt ? `（${formatDateTime(detail.survey.closesAt)}）` : ""}`}
        </p>
      </Card>

      {!open ? (
        <div className="space-y-3">
          {myResponse ? (
            <>
              <AnswerList questions={detail.questions} response={myResponse} />
              {children.map(
                (c) =>
                  c.response && (
                    <section key={c.id} className="space-y-3 border-l-4 border-sky-200 pl-3">
                      <h2 className="text-sm font-bold text-sky-900">👪 {c.displayName}さんの回答</h2>
                      <AnswerList questions={detail.questions} response={c.response} />
                    </section>
                  )
              )}
            </>
          ) : (
            <p className="rounded-xl bg-neutral-100 px-4 py-3 text-sm text-neutral-500">
              {accepting && !target
                ? `${linkedEvent?.title ?? "予定"}に「参加」か「調整中」と回答すると、このアンケートに答えられます。`
                : "このアンケートは回答の受付を終了しました。"}
            </p>
          )}
        </div>
      ) : (
        <form action={`/api/surveys/${id}/respond`} method="POST" className="space-y-3">
          {myResponse && (
            <p className="rounded-xl bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              回答済みです。内容を変えて送信すると、回答が上書きされます。
            </p>
          )}
          <SurveyAnswerFields
            questions={detail.questions.map((q) => ({ ...q, answer: myResponse?.byQuestionId.get(q.id) ?? null }))}
          />
          {children.map((c) => (
            <SurveyChildFields
              key={c.id}
              child={{ id: c.id, displayName: c.displayName }}
              answered={!!c.response}
              questions={detail.questions.map((q) => ({ ...q, answer: c.response?.byQuestionId.get(q.id) ?? null }))}
            />
          ))}
          <button type="submit" className="w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white">
            {myResponse ? "回答を更新する" : "回答する"}
          </button>
        </form>
      )}
    </div>
  );
}
