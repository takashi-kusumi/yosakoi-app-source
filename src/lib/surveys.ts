import "server-only";
import { db } from "@/db";
import { events, surveyQuestions, surveyOptions } from "@/db/schema";
import { asc, eq, inArray } from "drizzle-orm";
import { newId } from "@/lib/id";
import { visibleQuestions, type ShowIf } from "@/lib/surveyCondition";
import { getChildren, getChildResponses } from "@/lib/children";
import { getMemberSurveyResponse, type getSurveyWithQuestions } from "@/lib/queries";
import { VALID_SURVEY_QUESTION_TYPES, type SurveyQuestionType } from "@/lib/labels";

export type ParsedSurveyQuestion = {
  type: SurveyQuestionType;
  questionText: string;
  required: boolean;
  options: string[];
  /** この質問を出す条件（全員に出すなら null） */
  showIf: ShowIf | null;
};

/** 保存されている条件（選択肢のID）を、質問と選択肢の番号に直す */
export function showIfFromOptionId(
  optionId: string | null,
  questions: { options: { id: string }[] }[]
): ShowIf | null {
  if (!optionId) return null;
  for (let question = 0; question < questions.length; question++) {
    const option = questions[question].options.findIndex((o) => o.id === optionId);
    if (option >= 0) return { question, option };
  }
  return null;
}

type ParseResult =
  | { ok: true; questions: ParsedSurveyQuestion[] }
  | { ok: false; error: string };

/**
 * SurveyQuestionBuilder（クライアント側）が hidden input に詰めたJSON文字列を検証・整形する。
 */
export function parseQuestionsJson(raw: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: "質問の形式が不正です" };
  }

  if (!Array.isArray(data) || data.length === 0) {
    return { ok: false, error: "質問を1つ以上追加してください" };
  }

  const questions: ParsedSurveyQuestion[] = [];

  for (const raw of data) {
    if (typeof raw !== "object" || raw === null) {
      return { ok: false, error: "質問の形式が不正です" };
    }
    const item = raw as Record<string, unknown>;
    const type = String(item.type ?? "");
    const questionText = String(item.questionText ?? "").trim();
    const required = Boolean(item.required);
    const rawOptions = Array.isArray(item.options) ? item.options : [];

    if (!VALID_SURVEY_QUESTION_TYPES.includes(type as SurveyQuestionType)) {
      return { ok: false, error: "回答形式が不正な質問があります" };
    }
    if (!questionText) {
      return { ok: false, error: "すべての質問に質問内容を入力してください" };
    }

    // 条件は、前にある「1つ選ぶ」質問の選択肢だけ。空の選択肢は保存しないので、詰めたあとの番号に直す
    let showIf: ShowIf | null = null;
    if (item.showIf) {
      const { question, option } = item.showIf as Record<string, unknown>;
      const source = typeof question === "number" ? questions[question] : undefined;
      const sourceItem = source ? (data[question as number] as Record<string, unknown>) : null;
      const labels = Array.isArray(sourceItem?.options) ? sourceItem.options.map((o) => String(o).trim()) : [];
      if (source?.type !== "SINGLE" || typeof option !== "number" || !labels[option]) {
        return { ok: false, error: `「${questionText}」を出す条件を選び直してください` };
      }
      showIf = { question: question as number, option: labels.slice(0, option).filter(Boolean).length };
    }

    if (type === "TEXT") {
      questions.push({ type: "TEXT", questionText, required, options: [], showIf });
      continue;
    }

    const options = rawOptions
      .map((o) => String(o).trim())
      .filter((o) => o.length > 0);

    if (options.length < 2) {
      return { ok: false, error: `「${questionText}」の選択肢は2つ以上入力してください` };
    }

    questions.push({ type: type as SurveyQuestionType, questionText, required, options, showIf });
  }

  return { ok: true, questions };
}

/**
 * 保存済みの質問一式と、フォームから送られてきた質問一式が「実質的に同じ」かどうかを判定する。
 * 質問数・種類・質問文・必須有無・選択肢（内容と順序）・出す条件が完全に一致する場合のみ true。
 * タイトル・説明・対象者だけを変更した保存では、質問ビルダーが既存の質問をそのまま
 * 送り返してくるため、ここで一致と判定して replaceSurveyQuestions を呼ばず、
 * 既存の回答（surveyAnswers等）を消さずに残す。
 */
export async function haveQuestionsChanged(
  surveyId: string,
  next: ParsedSurveyQuestion[]
): Promise<boolean> {
  const existingQuestions = await db
    .select()
    .from(surveyQuestions)
    .where(eq(surveyQuestions.surveyId, surveyId))
    .orderBy(asc(surveyQuestions.order));

  if (existingQuestions.length !== next.length) return true;

  const existingOptions = existingQuestions.length
    ? await db
        .select()
        .from(surveyOptions)
        .where(
          inArray(
            surveyOptions.questionId,
            existingQuestions.map((q) => q.id)
          )
        )
        .orderBy(asc(surveyOptions.order))
    : [];
  const questionsWithOptions = existingQuestions.map((q) => ({ options: existingOptions.filter((o) => o.questionId === q.id) }));
  const optionLabelsByQuestion = new Map<string, string[]>();
  for (const o of existingOptions) {
    const list = optionLabelsByQuestion.get(o.questionId) ?? [];
    list.push(o.label);
    optionLabelsByQuestion.set(o.questionId, list);
  }

  for (let i = 0; i < existingQuestions.length; i++) {
    const existing = existingQuestions[i];
    const incoming = next[i];
    const existingOptionLabels = optionLabelsByQuestion.get(existing.id) ?? [];
    const existingShowIf = showIfFromOptionId(existing.showIfOptionId, questionsWithOptions);

    if (
      existing.type !== incoming.type ||
      existing.questionText !== incoming.questionText ||
      existing.required !== incoming.required ||
      existingShowIf?.question !== incoming.showIf?.question ||
      existingShowIf?.option !== incoming.showIf?.option ||
      existingOptionLabels.length !== incoming.options.length ||
      existingOptionLabels.some((label, idx) => label !== incoming.options[idx])
    ) {
      return true;
    }
  }

  return false;
}

/**
 * アンケートの質問一式を丸ごと置き換える。
 * 既存の質問を削除すると、紐づく選択肢・回答も連鎖削除される（DBのonDelete cascadeによる）。
 * 質問の追加・削除・文言変更をした場合に既存回答が失われるのはこの実装上の割り切りで、
 * UI側で警告を表示する。呼び出し側は haveQuestionsChanged() で実質的な変更がある場合のみ
 * これを呼び出すこと（変更が無ければ既存回答を保持するため呼ばない）。
 */
export async function replaceSurveyQuestions(
  surveyId: string,
  questions: ParsedSurveyQuestion[]
) {
  await db.delete(surveyQuestions).where(eq(surveyQuestions.surveyId, surveyId));

  // 条件は選択肢のIDで持つので、先に全部の選択肢のIDを決めておく
  const optionIds = questions.map((q) => q.options.map(() => newId()));
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const questionId = newId();
    await db.insert(surveyQuestions).values({
      id: questionId,
      surveyId,
      type: q.type,
      questionText: q.questionText,
      required: q.required,
      order: i,
      showIfOptionId: q.showIf ? optionIds[q.showIf.question][q.showIf.option] : null,
    });

    if (q.type !== "TEXT") {
      for (let j = 0; j < q.options.length; j++) {
        await db.insert(surveyOptions).values({
          id: optionIds[i][j],
          questionId,
          order: j,
          label: q.options[j],
        });
      }
    }
  }
}

/** フォームの「関連する予定」。存在する予定のIDだけ受け付ける（空なら紐づけない） */
export async function eventIdFromForm(formData: FormData): Promise<string | null> {
  const raw = String(formData.get("eventId") || "").trim();
  if (!raw) return null;
  const [row] = await db.select({ id: events.id }).from(events).where(eq(events.id, raw)).limit(1);
  return row?.id ?? null;
}

// ==================== 回答 ====================

type SurveyQuestionWithOptions = NonNullable<Awaited<ReturnType<typeof getSurveyWithQuestions>>>["questions"][number];

export type ParsedSurveyAnswer = { questionId: string; textAnswer: string | null; optionIds: string[] };

/** 1人分の回答を読み取って検証する。prefix はお子さんの分の欄（childFieldPrefix）。本人の分は空 */
export function parseSurveyAnswers(
  questions: SurveyQuestionWithOptions[],
  formData: FormData,
  prefix = ""
): { answers: ParsedSurveyAnswer[]; error?: undefined } | { error: string } {
  const values = (questionId: string) => formData.getAll(`${prefix}q_${questionId}`).map((v) => String(v).trim());
  const visibleIds = new Set(visibleQuestions(questions, values).map((q) => q.id));

  const answers: ParsedSurveyAnswer[] = [];
  for (const q of questions) {
    // 条件に合わず出なかった質問は、必須でも空の回答として保存する（任意の質問を空で送ったときと同じ形）
    if (!visibleIds.has(q.id)) {
      answers.push({ questionId: q.id, textAnswer: null, optionIds: [] });
      continue;
    }
    const sent = values(q.id);
    const answer: ParsedSurveyAnswer = { questionId: q.id, textAnswer: null, optionIds: [] };
    if (q.type === "TEXT") {
      answer.textAnswer = sent[0] || null;
    } else {
      // この質問の選択肢以外のIDが送られてきたら無視する。「1つ選ぶ」は最初の1つだけ
      const picked = q.type === "SINGLE" ? sent.slice(0, 1) : [...new Set(sent)];
      answer.optionIds = picked.filter((v) => q.options.some((o) => o.id === v));
    }
    if (q.required && !answer.textAnswer && answer.optionIds.length === 0) {
      return { error: `「${q.questionText}」は必須です` };
    }
    answers.push(answer);
  }
  return { answers };
}

/**
 * 親がアンケートで一緒に回答できるお子さんと、その回答。
 * 予定に紐づくアンケートは、その予定に一緒に参加（参加・調整中）するお子さんだけ（回答済みの子は残す）
 */
export async function getSurveyChildren(survey: { id: string; eventId: string | null }, parentId: string) {
  const children = await getChildren(parentId);
  if (children.length === 0) return [];
  const [going, responses] = await Promise.all([
    survey.eventId ? getChildResponses(survey.eventId, children.map((c) => c.id)) : null,
    Promise.all(children.map((c) => getMemberSurveyResponse(survey.id, c.id))),
  ]);
  return children
    .map((c, i) => ({ id: c.id, displayName: c.displayName, response: responses[i] }))
    .filter((c) => !going || going.has(c.id) || c.response);
}
