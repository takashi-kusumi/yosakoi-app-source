import { NextRequest } from "next/server";
import { db } from "@/db";
import { surveyResponses, surveyAnswers, surveyAnswerOptions } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { getCurrentMember } from "@/lib/auth";
import { getSurveyWithQuestions, isSurveyTarget } from "@/lib/queries";
import { newId } from "@/lib/id";
import { redirectWithMessage } from "@/lib/formRedirect";
import { isSurveyOpen } from "@/lib/labels";
import { childFieldPrefix } from "@/lib/surveyCondition";
import { getSurveyChildren, parseSurveyAnswers, type ParsedSurveyAnswer } from "@/lib/surveys";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: surveyId } = await context.params;
  const member = await getCurrentMember();
  if (!member) {
    return redirectWithMessage(request, "/login");
  }

  const detail = await getSurveyWithQuestions(surveyId);
  if (!detail) {
    return redirectWithMessage(request, "/surveys", { error: "アンケートが見つかりません" });
  }
  if (!isSurveyOpen(detail.survey)) {
    return redirectWithMessage(request, `/surveys/${surveyId}`, {
      error: "このアンケートは回答受付を終了しています",
    });
  }
  // 予定に紐づくアンケートは、その予定に「参加」「調整中」と回答した人だけ（回答済みの人は更新できる）
  if (!(await isSurveyTarget(detail.survey, member.id))) {
    const [existing] = await db
      .select({ id: surveyResponses.id })
      .from(surveyResponses)
      .where(and(eq(surveyResponses.surveyId, surveyId), eq(surveyResponses.memberId, member.id)))
      .limit(1);
    if (!existing) {
      return redirectWithMessage(request, `/surveys/${surveyId}`, {
        error: "このアンケートは、関連する予定に「参加」「調整中」と回答した方が対象です",
      });
    }
  }

  const formData = await request.formData();

  const mine = parseSurveyAnswers(detail.questions, formData);
  if (mine.error !== undefined) {
    return redirectWithMessage(request, `/surveys/${surveyId}`, { error: mine.error });
  }
  const toSave: { memberId: string; answers: ParsedSurveyAnswer[] }[] = [{ memberId: member.id, answers: mine.answers }];
  const toClear: string[] = [member.id];

  // お子さんの分。自分のお子さん（予定に紐づくアンケートは、一緒に参加する子）だけを受け付ける
  const shown = new Set(formData.getAll("shownChildren").map(String));
  const picked = new Set(formData.getAll("answerChildren").map(String));
  if (shown.size > 0) {
    for (const child of await getSurveyChildren(detail.survey, member.id)) {
      if (!shown.has(child.id)) continue;
      // チェックを外して送ったお子さんは、前の回答を取り消す
      toClear.push(child.id);
      if (!picked.has(child.id)) continue;
      const parsed = parseSurveyAnswers(detail.questions, formData, childFieldPrefix(child.id));
      if (parsed.error !== undefined) {
        return redirectWithMessage(request, `/surveys/${surveyId}`, {
          error: `${child.displayName}さんの分: ${parsed.error}`,
        });
      }
      toSave.push({ memberId: child.id, answers: parsed.answers });
    }
  }

  // 既存の回答があれば作り直す（再回答を許可）。途中で失敗しても回答が消えないよう、まとめて保存する
  await db.transaction(async (tx) => {
    await tx
      .delete(surveyResponses)
      .where(and(eq(surveyResponses.surveyId, surveyId), inArray(surveyResponses.memberId, toClear)));

    for (const { memberId, answers } of toSave) {
      const responseId = newId();
      await tx.insert(surveyResponses).values({ id: responseId, surveyId, memberId });

      for (const a of answers) {
        const answerId = newId();
        await tx.insert(surveyAnswers).values({
          id: answerId,
          responseId,
          questionId: a.questionId,
          textAnswer: a.textAnswer,
        });
        if (a.optionIds.length > 0) {
          await tx.insert(surveyAnswerOptions).values(a.optionIds.map((optionId) => ({ id: newId(), answerId, optionId })));
        }
      }
    }
  });

  return redirectWithMessage(request, `/surveys/${surveyId}`, { ok: "回答を送信しました" });
}
