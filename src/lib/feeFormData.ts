import "server-only";
import { and, asc, desc, inArray, isNotNull, isNull, or, eq } from "drizzle-orm";
import { shownNameSql } from "@/lib/memberName";
import { db } from "@/db";
import { events, members, surveyOptions, surveyQuestions, surveys } from "@/db/schema";
import { eventDateBlock } from "@/lib/labels";
import type { FeeEventOption, FeeMemberOption, FeeSurveyOption } from "@/components/FeeChargeForm";

/** 請求のフォームに出す、予定の一覧と、予定に紐づく選択式アンケートの質問 */
export async function loadFeeFormData(): Promise<{ events: FeeEventOption[]; surveys: FeeSurveyOption[]; members: FeeMemberOption[] }> {
  const evs = await db
    .select()
    .from(events)
    .where(or(eq(events.type, "FESTIVAL"), eq(events.type, "PARTY")))
    .orderBy(desc(events.eventDate))
    .limit(60);
  const eventOptions: FeeEventOption[] = evs.map((e) => {
    const p = eventDateBlock(e.eventDate);
    return { id: e.id, title: e.title, type: e.type, dateLabel: p ? `${p.month}/${p.day}` : "日時未定" };
  });

  const linked = await db
    .select({ id: surveys.id, title: surveys.title, eventId: surveys.eventId })
    .from(surveys)
    .where(isNotNull(surveys.eventId));
  const out: FeeSurveyOption[] = [];
  if (linked.length) {
    const qs = await db
      .select()
      .from(surveyQuestions)
      .where(
        inArray(
          surveyQuestions.surveyId,
          linked.map((s) => s.id)
        )
      )
      .orderBy(asc(surveyQuestions.order));
    const choiceQs = qs.filter((q) => q.type === "SINGLE" || q.type === "MULTI");
    const opts = choiceQs.length
      ? await db
          .select()
          .from(surveyOptions)
          .where(
            inArray(
              surveyOptions.questionId,
              choiceQs.map((q) => q.id)
            )
          )
          .orderBy(asc(surveyOptions.order))
      : [];
    for (const q of choiceQs) {
      const s = linked.find((x) => x.id === q.surveyId)!;
      out.push({
        eventId: s.eventId!,
        surveyTitle: s.title,
        question: q.questionText,
        options: opts.filter((o) => o.questionId === q.id).map((o) => ({ id: o.id, label: o.label })),
      });
    }
  }
  // 個別に請求する人の候補（お子さんは親にまとめるので、親だけ）
  const people = await db
    .select({ id: members.id, name: shownNameSql })
    .from(members)
    .where(and(eq(members.isActive, true), eq(members.isGuest, false), eq(members.isApproved, true), isNull(members.parentId)))
    .orderBy(asc(members.displayName));
  return { events: eventOptions, surveys: out, members: people };
}
