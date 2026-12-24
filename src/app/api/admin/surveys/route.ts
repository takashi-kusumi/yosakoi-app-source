import { NextRequest, after } from "next/server";
import { db } from "@/db";
import { surveys } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { newId } from "@/lib/id";
import { pushNewSurvey } from "@/lib/pushMessages";
import { redirectWithMessage } from "@/lib/formRedirect";
import { eventIdFromForm, parseQuestionsJson, replaceSurveyQuestions } from "@/lib/surveys";
import { parseJstDatetimeLocal } from "@/lib/labels";

export async function POST(request: NextRequest) {
  let member;
  try {
    member = await requireAdmin();
  } catch {
    return redirectWithMessage(request, "/dashboard", { error: "管理者のみ操作できます" });
  }

  const formData = await request.formData();
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const questionsJson = String(formData.get("questionsJson") || "[]");
  const closesAt = parseJstDatetimeLocal(String(formData.get("closesAt") || ""));
  const eventId = await eventIdFromForm(formData);

  if (!title) {
    return redirectWithMessage(request, "/admin/surveys/new", { error: "タイトルは必須です" });
  }

  const parsed = parseQuestionsJson(questionsJson);
  if (!parsed.ok) {
    return redirectWithMessage(request, "/admin/surveys/new", { error: parsed.error });
  }

  const surveyId = newId();
  await db.insert(surveys).values({
    id: surveyId,
    title,
    description: description || null,
    createdBy: member.id,
    closesAt,
    eventId,
  });

  await replaceSurveyQuestions(surveyId, parsed.questions);

  // 対象のメンバーのスマホに通知する（画面の表示は待たせない）
  if (formData.get("notify") === "yes") {
    after(() =>
      pushNewSurvey({ id: surveyId, title, eventId, isOpen: true, closesAt }, member.id).catch((err) =>
        console.error("アンケートの通知を送れませんでした", (err as Error)?.name)
      )
    );
  }

  return redirectWithMessage(request, `/admin/surveys/${surveyId}`, {
    ok: "アンケートを作成しました",
  });
}

