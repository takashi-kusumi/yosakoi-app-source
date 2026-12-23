import { NextRequest } from "next/server";
import { db } from "@/db";
import { surveyResponses, surveyAnswers, surveyAnswerOptions } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getCurrentMember } from "@/lib/auth";
import { getSurveyWithQuestions, isSurveyTarget } from "@/lib/queries";
import { newId } from "@/lib/id";
import { redirectWithMessage } from "@/lib/formRedirect";
import { isSurveyOpen } from "@/lib/labels";
import { visibleQuestions } from "@/lib/surveyCondition";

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
    const [mine] = await db
      .select({ id: surveyResponses.id })
      .from(surveyResponses)
      .where(and(eq(surveyResponses.surveyId, surveyId), eq(surveyResponses.memberId, member.id)))
      .limit(1);
    if (!mine) {
      return redirectWithMessage(request, `/surveys/${surveyId}`, {
        error: "このアンケートは、関連する予定に「参加」「調整中」と回答した方が対象です",
      });
    }
  }


  const formData = await request.formData();

  const answersToInsert: { questionId: string; textAnswer: string | null; optionIds: string[] }[] = [];

  const visibleIds = new Set(
    visibleQuestions(detail.questions, (qid) => formData.getAll(`q_${qid}`).map(String)).map((q) => q.id)
  );

  for (const q of detail.questions) {
    const fieldName = `q_${q.id}`;
    // 条件に合わず出なかった質問は、必須でも空の回答として保存する（任意の質問を空で送ったときと同じ形）
    if (!visibleIds.has(q.id)) {
      answersToInsert.push({ questionId: q.id, textAnswer: null, optionIds: [] });
      continue;
    }
    if (q.type === "TEXT") {
      const value = String(formData.get(fieldName) || "").trim();
      if (q.required && !value) {
        return redirectWithMessage(request, `/surveys/${surveyId}`, {
          error: `「${q.questionText}」は必須です`,
        });
      }
      answersToInsert.push({ questionId: q.id, textAnswer: value || null, optionIds: [] });
    } else if (q.type === "SINGLE") {
      const value = String(formData.get(fieldName) || "").trim();
      if (q.required && !value) {
        return redirectWithMessage(request, `/surveys/${surveyId}`, {
          error: `「${q.questionText}」は必須です`,
        });
      }
      // この質問の選択肢以外のIDが送られてきたら無視する
      const valid = q.options.some((o) => o.id === value);
      if (q.required && !valid) {
        return redirectWithMessage(request, `/surveys/${surveyId}`, {
          error: `「${q.questionText}」は必須です`,
        });
      }
      answersToInsert.push({
        questionId: q.id,
        textAnswer: null,
        optionIds: valid ? [value] : [],
      });
    } else {
      const optionIds = new Set(q.options.map((o) => o.id));
      const values = [...new Set(formData.getAll(fieldName).map((v) => String(v)))].filter((v) => optionIds.has(v));
      if (q.required && values.length === 0) {
        return redirectWithMessage(request, `/surveys/${surveyId}`, {
          error: `「${q.questionText}」は必須です`,
        });
      }
      answersToInsert.push({ questionId: q.id, textAnswer: null, optionIds: values });
    }
  }

  // 既存の回答があれば作り直す（再回答を許可）。途中で失敗しても回答が消えないよう、まとめて保存する
  await db.transaction(async (tx) => {
    await tx
      .delete(surveyResponses)
      .where(and(eq(surveyResponses.surveyId, surveyId), eq(surveyResponses.memberId, member.id)));

    const responseId = newId();
    await tx.insert(surveyResponses).values({ id: responseId, surveyId, memberId: member.id });

    for (const a of answersToInsert) {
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
  });

  return redirectWithMessage(request, `/surveys/${surveyId}`, { ok: "回答を送信しました" });
}
