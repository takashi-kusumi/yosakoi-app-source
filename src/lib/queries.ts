import "server-only";
import { db } from "@/db";
import {
  members,
  events,
  responses,
  notices,
  noticeAttachments,
  noticeReads,
  surveys,
  surveyQuestions,
  surveyOptions,
  surveyResponses,
  surveyAnswers,
  surveyAnswerOptions,
  responseChanges,
} from "@/db/schema";
import { eq, and, or, asc, desc, inArray, gt, gte, isNull, sql } from "drizzle-orm";
import { memberColumns, shownNameSql } from "@/lib/memberName";
import { jstTodayKey } from "@/lib/calendar";
import { isEventOpen, isSurveyOpen } from "@/lib/labels";
import { lastMinuteSince } from "@/lib/responses";
import { eventLastDayKey, MAX_EVENT_DAYS } from "@/lib/multiday";

/** 今後（今日以降・日時未定を含む）の募集中イベントと、本人の回答。日付の近い順 */
export async function getUpcomingOpenEventsForMember(memberId: string) {
  const rows = await db
    .select({ event: events, response: responses })
    .from(events)
    .leftJoin(responses, and(eq(responses.eventId, events.id), eq(responses.memberId, memberId)))
    // 何年分も溜まった過去の予定まで毎回読まないよう、複数日の予定の最長日数ぶんだけさかのぼる（細かい判定はこの下で行う）
    .where(or(isNull(events.eventDate), gte(events.eventDate, new Date(Date.now() - (MAX_EVENT_DAYS + 1) * 86400000))))
    .orderBy(asc(events.eventDate));
  const todayKey = jstTodayKey();
  return rows.filter(
    (r) => isEventOpen(r.event) && (!r.event.eventDate || eventLastDayKey(r.event)! >= todayKey)
  );
}

export async function getAllEventsForMember(memberId: string) {
  return db
    .select({ event: events, response: responses })
    .from(events)
    .leftJoin(responses, and(eq(responses.eventId, events.id), eq(responses.memberId, memberId)))
    .orderBy(desc(events.createdAt));
}

export async function getEventWithResponses(eventId: string) {
  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!event) return null;

  // 「対象者」の母集団は体験参加者（ゲスト）を含めない。ゲストはイベントごとに
  // 任意で追加されるものであり、全イベント共通の回答対象ではないため。
  const activeMembers = await db
    .select(memberColumns)
    .from(members)
    .where(and(eq(members.isActive, true), eq(members.isGuest, false), eq(members.isApproved, true)))
    .orderBy(asc(members.createdAt));

  const eventResponses = await db.select().from(responses).where(eq(responses.eventId, eventId));
  const responseByMember = new Map(eventResponses.map((r) => [r.memberId, r]));

  type MemberRow = (typeof activeMembers)[number];
  type ResponseRow = (typeof eventResponses)[number];
  const answered: { member: MemberRow; response: ResponseRow }[] = [];
  const unanswered: MemberRow[] = [];

  for (const m of activeMembers) {
    const r = responseByMember.get(m.id);
    if (r) answered.push({ member: m, response: r });
    else unanswered.push(m);
  }

  // このイベントに追加された体験参加者を、回答済み一覧に合流させる
  const respondedMemberIds = eventResponses.map((r) => r.memberId);
  const guestMembers = respondedMemberIds.length
    ? await db
        .select(memberColumns)
        .from(members)
        .where(and(inArray(members.id, respondedMemberIds), eq(members.isGuest, true)))
        .orderBy(asc(members.createdAt))
    : [];
  for (const gm of guestMembers) {
    const r = responseByMember.get(gm.id);
    if (r) answered.push({ member: gm, response: r });
  }

  // 体験参加者を追加した人の名前（「〇〇さんが追加」の表示用）
  const nameById = new Map(activeMembers.map((m) => [m.id, m.shownName]));
  // CSVに出す本名（「子ども（○○さんの家族）」用）
  const realNameById = new Map(activeMembers.map((m) => [m.id, m.displayName]));

  return { event, answered, unanswered, nameById, realNameById };
}

export async function getEventsWithCounts() {
  const allEvents = await db.select().from(events).orderBy(desc(events.eventDate));
  const activeMemberCount = (
    await db
      .select({ id: members.id })
      .from(members)
      .where(and(eq(members.isActive, true), eq(members.isGuest, false), eq(members.isApproved, true)))
  ).length;
  const allResponses = await db.select().from(responses);
  const guestIds = new Set(
    (await db.select({ id: members.id }).from(members).where(eq(members.isGuest, true))).map(
      (m) => m.id
    )
  );

  type Counts = {
    attending: number;
    notAttending: number;
    undecided: number;
    total: number;
    guestAttending: number;
  };
  const empty = (): Counts => ({ attending: 0, notAttending: 0, undecided: 0, total: 0, guestAttending: 0 });
  const countMap = new Map<string, Counts>();
  for (const r of allResponses) {
    const c = countMap.get(r.eventId) ?? empty();
    if (guestIds.has(r.memberId)) {
      if (r.status === "ATTENDING") c.guestAttending++;
    } else {
      if (r.status === "ATTENDING") c.attending++;
      else if (r.status === "UNDECIDED") c.undecided++;
      else c.notAttending++;
      c.total++;
    }
    countMap.set(r.eventId, c);
  }

  return allEvents.map((e) => ({
    event: e,
    counts: countMap.get(e.id) ?? empty(),
    activeMemberCount,
  }));
}

/** 本人向け：今後の募集中イベントのうち、まだ回答していない件数（ナビのバッジ用） */
export async function getPendingEventCountForMember(memberId: string): Promise<number> {
  const rows = await getUpcomingOpenEventsForMember(memberId);
  return rows.filter((row) => !row.response).length;
}

export async function getAllMembers() {
  return db
    .select(memberColumns)
    .from(members)
    .where(eq(members.isGuest, false))
    .orderBy(asc(members.createdAt));
}

// ==================== お知らせ ====================

export async function getEventOptionsForNotice() {
  return db
    .select({ id: events.id, title: events.title, eventDate: events.eventDate })
    .from(events)
    .orderBy(desc(events.eventDate));
}

export async function getNoticesList() {
  const rows = await db
    .select({ notice: notices, eventTitle: events.title, eventType: events.type })
    .from(notices)
    .leftJoin(events, eq(notices.eventId, events.id))
    .orderBy(desc(notices.createdAt));

  const attachmentRows = await db.select({ noticeId: noticeAttachments.noticeId }).from(noticeAttachments);
  const countMap = new Map<string, number>();
  for (const a of attachmentRows) {
    countMap.set(a.noticeId, (countMap.get(a.noticeId) ?? 0) + 1);
  }
  return rows.map((r) => ({ ...r, attachmentCount: countMap.get(r.notice.id) ?? 0 }));
}

/** 未読の条件: lastSeenAt（お知らせ一覧を最後に開いた日時）より後に作られ、まだ個別に開いていない */
function unreadWhere(memberId: string, lastSeenAt: Date | null) {
  return and(lastSeenAt ? gt(notices.createdAt, lastSeenAt) : undefined, isNull(noticeReads.memberId));
}

/** 未読のお知らせ（新しい順） */
export async function getUnreadNotices(memberId: string, lastSeenAt: Date | null, limit = 3) {
  return db
    .select({ notice: notices, eventTitle: events.title })
    .from(notices)
    .leftJoin(events, eq(notices.eventId, events.id))
    .leftJoin(noticeReads, and(eq(noticeReads.noticeId, notices.id), eq(noticeReads.memberId, memberId)))
    .where(unreadWhere(memberId, lastSeenAt))
    .orderBy(desc(notices.createdAt))
    .limit(limit);
}

export async function getUnreadNoticeCount(memberId: string, lastSeenAt: Date | null): Promise<number> {
  const rows = await db
    .select({ id: notices.id })
    .from(notices)
    .leftJoin(noticeReads, and(eq(noticeReads.noticeId, notices.id), eq(noticeReads.memberId, memberId)))
    .where(unreadWhere(memberId, lastSeenAt));
  return rows.length;
}

/** お知らせを個別に開いたときに既読にする */
export async function markNoticeRead(noticeId: string, memberId: string) {
  await db.insert(noticeReads).values({ noticeId, memberId }).onConflictDoNothing();
}

/** 個別に開いたお知らせのID（一覧で「NEW」を外すため） */
export async function getReadNoticeIds(memberId: string, noticeIds: string[]): Promise<Set<string>> {
  if (noticeIds.length === 0) return new Set();
  const rows = await db
    .select({ id: noticeReads.noticeId })
    .from(noticeReads)
    .where(and(eq(noticeReads.memberId, memberId), inArray(noticeReads.noticeId, noticeIds)));
  return new Set(rows.map((r) => r.id));
}

/** お知らせ一覧を開いたタイミングで呼び、未読件数の基準日時を更新する */
export async function markNoticesSeen(memberId: string) {
  await db.update(members).set({ lastSeenNoticesAt: new Date() }).where(eq(members.id, memberId));
}

export async function getNoticeWithAttachments(noticeId: string) {
  const [row] = await db
    .select({ notice: notices, eventTitle: events.title, authorName: sql<string | null>`${shownNameSql}` })
    .from(notices)
    .leftJoin(events, eq(notices.eventId, events.id))
    .leftJoin(members, eq(notices.createdBy, members.id))
    .where(eq(notices.id, noticeId))
    .limit(1);
  if (!row) return null;

  const attachments = await db
    .select({
      id: noticeAttachments.id,
      fileName: noticeAttachments.fileName,
      mimeType: noticeAttachments.mimeType,
      fileSize: noticeAttachments.fileSize,
    })
    .from(noticeAttachments)
    .where(eq(noticeAttachments.noticeId, noticeId))
    .orderBy(asc(noticeAttachments.createdAt));

  return { ...row, attachments };
}

// ==================== アンケート ====================
// ふつうのアンケートはメンバー全員が対象。予定に紐づけたアンケートは、その予定に
// 「参加」「調整中」と回答しているメンバー（お子さん・体験参加の人は除く）だけが対象。

async function getActiveMembers() {
  return db
    .select(memberColumns)
    .from(members)
    .where(and(eq(members.isActive, true), eq(members.isGuest, false), eq(members.isApproved, true)))
    .orderBy(asc(members.createdAt));
}

/** 予定ごとの、紐づくアンケートの対象者（その予定に「参加」「調整中」と回答している、利用中のメンバー） */
export async function getSurveyTargetIdsByEvent(eventIds: string[]): Promise<Map<string, Set<string>>> {
  const map = new Map<string, Set<string>>();
  const ids = [...new Set(eventIds)];
  if (ids.length === 0) return map;
  const rows = await db
    .select({ eventId: responses.eventId, memberId: responses.memberId })
    .from(responses)
    .innerJoin(members, eq(members.id, responses.memberId))
    .where(
      and(
        inArray(responses.eventId, ids),
        inArray(responses.status, ["ATTENDING", "UNDECIDED"]),
        eq(members.isGuest, false),
        eq(members.isActive, true),
        eq(members.isApproved, true)
      )
    );
  for (const r of rows) {
    const set = map.get(r.eventId) ?? new Set<string>();
    set.add(r.memberId);
    map.set(r.eventId, set);
  }
  return map;
}

async function getEventTitles(eventIds: (string | null)[]): Promise<Map<string, string>> {
  const ids = [...new Set(eventIds.filter((v): v is string => !!v))];
  if (ids.length === 0) return new Map();
  const rows = await db.select({ id: events.id, title: events.title }).from(events).where(inArray(events.id, ids));
  return new Map(rows.map((r) => [r.id, r.title]));
}

/** そのメンバーがアンケートの対象かどうか（予定に紐づくアンケートは、その予定に参加・調整中の人だけ） */
export async function isSurveyTarget(survey: { eventId: string | null }, memberId: string): Promise<boolean> {
  if (!survey.eventId) return true;
  const targets = await getSurveyTargetIdsByEvent([survey.eventId]);
  return targets.get(survey.eventId)?.has(memberId) ?? false;
}

/** メンバー向け：アンケートの一覧（回答済みかどうか付き）。対象外のアンケートは出さない（回答済みなら出す） */
export async function getSurveysForMember(memberId: string) {
  const allSurveys = await db.select().from(surveys).orderBy(desc(surveys.createdAt));
  if (allSurveys.length === 0) return [];
  const myResponses = await db
    .select({ surveyId: surveyResponses.surveyId })
    .from(surveyResponses)
    .where(eq(surveyResponses.memberId, memberId));
  const answered = new Set(myResponses.map((r) => r.surveyId));
  const eventIds = allSurveys.map((s) => s.eventId).filter((v): v is string => !!v);
  const [targets, titles] = await Promise.all([getSurveyTargetIdsByEvent(eventIds), getEventTitles(eventIds)]);
  return allSurveys
    .filter((s) => !s.eventId || answered.has(s.id) || targets.get(s.eventId)?.has(memberId))
    .map((s) => ({ survey: s, answered: answered.has(s.id), eventTitle: s.eventId ? titles.get(s.eventId) ?? null : null }));
}

/** 本人向け：回答受付中で未回答のアンケートの件数（ナビのバッジ用） */
export async function getPendingSurveyCountForMember(memberId: string): Promise<number> {
  const rows = await getSurveysForMember(memberId);
  return rows.filter(({ survey, answered }) => !answered && isSurveyOpen(survey)).length;
}

export async function getSurveysWithCounts() {
  const allSurveys = await db.select().from(surveys).orderBy(desc(surveys.createdAt));
  // 回答の人数はメンバーだけを数える（お子さんの分は、対象の人数に入らないので混ぜない）
  const allResponses = await db
    .select({ surveyId: surveyResponses.surveyId })
    .from(surveyResponses)
    .innerJoin(members, and(eq(members.id, surveyResponses.memberId), eq(members.isGuest, false)));
  const countBySurvey = new Map<string, number>();
  for (const r of allResponses) countBySurvey.set(r.surveyId, (countBySurvey.get(r.surveyId) ?? 0) + 1);
  const allCount = (await getActiveMembers()).length;
  const eventIds = allSurveys.map((s) => s.eventId).filter((v): v is string => !!v);
  const [targets, titles] = await Promise.all([getSurveyTargetIdsByEvent(eventIds), getEventTitles(eventIds)]);
  return allSurveys.map((survey) => ({
    survey,
    responseCount: countBySurvey.get(survey.id) ?? 0,
    targetCount: survey.eventId ? targets.get(survey.eventId)?.size ?? 0 : allCount,
    eventTitle: survey.eventId ? titles.get(survey.eventId) ?? null : null,
  }));
}

/** アンケートに紐づけられる予定（今日以降・日時未定の予定と、今紐づいている予定）。日付の近い順 */
export async function getSurveyEventOptions(currentEventId?: string | null) {
  const todayKey = jstTodayKey();
  const rows = await db.select().from(events).orderBy(asc(events.eventDate));
  return rows.filter(
    (e) => e.id === currentEventId || !e.eventDate || eventLastDayKey(e)! >= todayKey
  );
}

export async function getSurveyWithQuestions(surveyId: string) {
  const [survey] = await db.select().from(surveys).where(eq(surveys.id, surveyId)).limit(1);
  if (!survey) return null;

  const questions = await db
    .select()
    .from(surveyQuestions)
    .where(eq(surveyQuestions.surveyId, surveyId))
    .orderBy(asc(surveyQuestions.order));
  const questionIds = questions.map((q) => q.id);
  const options = questionIds.length
    ? await db
        .select()
        .from(surveyOptions)
        .where(inArray(surveyOptions.questionId, questionIds))
        .orderBy(asc(surveyOptions.order))
    : [];
  const optionsByQuestion = new Map<string, typeof options>();
  for (const o of options) {
    const list = optionsByQuestion.get(o.questionId) ?? [];
    list.push(o);
    optionsByQuestion.set(o.questionId, list);
  }

  return {
    survey,
    questions: questions.map((q) => ({ ...q, options: optionsByQuestion.get(q.id) ?? [] })),
  };
}

/**
 * 予定に紐づくアンケートの回答（予定の出欠CSVに列として出す用）。
 * アンケートごとに、質問の一覧と「メンバー → 質問 → 回答の文字列」を返す（複数選択は「、」でつなぐ）。
 */
export async function getEventSurveyAnswers(eventId: string) {
  const linked = await db.select().from(surveys).where(eq(surveys.eventId, eventId)).orderBy(asc(surveys.createdAt));
  const result: {
    survey: typeof surveys.$inferSelect;
    questions: { id: string; questionText: string }[];
    answers: Map<string, Map<string, string>>;
    respondedIds: Set<string>;
  }[] = [];
  for (const survey of linked) {
    const detail = await getSurveyWithQuestions(survey.id);
    if (!detail) continue;
    const optionLabel = new Map<string, string>();
    for (const q of detail.questions) for (const o of q.options) optionLabel.set(o.id, o.label);
    const resps = await db.select().from(surveyResponses).where(eq(surveyResponses.surveyId, survey.id));
    const respIds = resps.map((r) => r.id);
    const ans = respIds.length ? await db.select().from(surveyAnswers).where(inArray(surveyAnswers.responseId, respIds)) : [];
    const ansIds = ans.map((a) => a.id);
    const sel = ansIds.length
      ? await db.select().from(surveyAnswerOptions).where(inArray(surveyAnswerOptions.answerId, ansIds))
      : [];
    const optsByAnswer = new Map<string, string[]>();
    for (const so of sel) optsByAnswer.set(so.answerId, [...(optsByAnswer.get(so.answerId) ?? []), so.optionId]);
    const memberByResp = new Map(resps.map((r) => [r.id, r.memberId]));
    const answers = new Map<string, Map<string, string>>();
    for (const a of ans) {
      const memberId = memberByResp.get(a.responseId);
      if (!memberId) continue;
      const q = detail.questions.find((x) => x.id === a.questionId);
      if (!q) continue;
      const text =
        q.type === "TEXT"
          ? a.textAnswer ?? ""
          : q.options
              .filter((o) => (optsByAnswer.get(a.id) ?? []).includes(o.id))
              .map((o) => o.label)
              .join("、");
      const byQ = answers.get(memberId) ?? new Map<string, string>();
      byQ.set(a.questionId, text);
      answers.set(memberId, byQ);
    }
    result.push({
      survey,
      questions: detail.questions.map((q) => ({ id: q.id, questionText: q.questionText })),
      answers,
      respondedIds: new Set(resps.map((r) => r.memberId)),
    });
  }
  return result;
}

/** メンバー向け：自分の既存回答（再編集用のプリフィル） */
export async function getMemberSurveyResponse(surveyId: string, memberId: string) {
  const [response] = await db
    .select()
    .from(surveyResponses)
    .where(and(eq(surveyResponses.surveyId, surveyId), eq(surveyResponses.memberId, memberId)))
    .limit(1);
  if (!response) return null;

  const answers = await db.select().from(surveyAnswers).where(eq(surveyAnswers.responseId, response.id));
  const answerIds = answers.map((a) => a.id);
  const selected = answerIds.length
    ? await db.select().from(surveyAnswerOptions).where(inArray(surveyAnswerOptions.answerId, answerIds))
    : [];
  const optionIdsByAnswer = new Map<string, string[]>();
  for (const so of selected) {
    const list = optionIdsByAnswer.get(so.answerId) ?? [];
    list.push(so.optionId);
    optionIdsByAnswer.set(so.answerId, list);
  }
  const byQuestionId = new Map<string, { textAnswer: string | null; optionIds: string[] }>();
  for (const a of answers) {
    byQuestionId.set(a.questionId, { textAnswer: a.textAnswer, optionIds: optionIdsByAnswer.get(a.id) ?? [] });
  }
  return { response, byQuestionId };
}

export async function getSurveyResponseCount(surveyId: string): Promise<number> {
  const rows = await db
    .select({ id: surveyResponses.id })
    .from(surveyResponses)
    .where(eq(surveyResponses.surveyId, surveyId));
  return rows.length;
}

/** 管理者向け：アンケートの集計結果 */
export async function getSurveyResults(surveyId: string) {
  const detail = await getSurveyWithQuestions(surveyId);
  if (!detail) return null;

  // 予定に紐づくアンケートは、その予定に「参加」「調整中」と回答しているメンバーだけが対象
  const eventId = detail.survey.eventId;
  const [activeMembers, targetsByEvent, titles] = await Promise.all([
    getActiveMembers(),
    eventId ? getSurveyTargetIdsByEvent([eventId]) : Promise.resolve(new Map<string, Set<string>>()),
    getEventTitles([eventId]),
  ]);
  const targetMembers = eventId
    ? activeMembers.filter((m) => targetsByEvent.get(eventId)?.has(m.id))
    : activeMembers;
  const allResponses = await db
    .select()
    .from(surveyResponses)
    .where(eq(surveyResponses.surveyId, surveyId))
    .orderBy(asc(surveyResponses.submittedAt));
  const allMembers = await db.select(memberColumns).from(members);
  const memberById = new Map(allMembers.map((m) => [m.id, m]));
  const responded = new Set(allResponses.map((r) => r.memberId));
  const unansweredMembers = targetMembers.filter((m) => !responded.has(m.id));

  const responseIds = allResponses.map((r) => r.id);
  const allAnswers = responseIds.length
    ? await db.select().from(surveyAnswers).where(inArray(surveyAnswers.responseId, responseIds))
    : [];
  const answerIds = allAnswers.map((a) => a.id);
  const allSelected = answerIds.length
    ? await db.select().from(surveyAnswerOptions).where(inArray(surveyAnswerOptions.answerId, answerIds))
    : [];
  const optionIdsByAnswerId = new Map<string, string[]>();
  for (const so of allSelected) {
    const list = optionIdsByAnswerId.get(so.answerId) ?? [];
    list.push(so.optionId);
    optionIdsByAnswerId.set(so.answerId, list);
  }
  const responseById = new Map(allResponses.map((r) => [r.id, r]));
  const isChild = (memberId: string) => !!memberById.get(memberId)?.parentId;
  // お子さんの回答は、親が代わりに答えたもの。名前に（子ども）を付けて、同じ集計に入れる
  const nameOf = (r: { memberId: string } | undefined) => {
    const m = r && memberById.get(r.memberId);
    return m ? `${m.shownName}${m.parentId ? "（子ども）" : ""}` : "不明なメンバー";
  };

  const questionResults = detail.questions.map((q) => {
    const answersForQuestion = allAnswers.filter((a) => a.questionId === q.id);
    if (q.type === "TEXT") {
      const items = answersForQuestion
        .filter((a) => a.textAnswer && a.textAnswer.trim())
        .map((a) => {
          const r = responseById.get(a.responseId);
          return { memberName: nameOf(r), text: a.textAnswer ?? "" };
        });
      return { question: q, kind: "TEXT" as const, items };
    }
    const countByOption = new Map<string, number>();
    const namesByOption = new Map<string, string[]>();
    for (const a of answersForQuestion) {
      const r = responseById.get(a.responseId);
      const name = nameOf(r);
      for (const optId of optionIdsByAnswerId.get(a.id) ?? []) {
        countByOption.set(optId, (countByOption.get(optId) ?? 0) + 1);
        namesByOption.set(optId, [...(namesByOption.get(optId) ?? []), name]);
      }
    }
    const options = q.options.map((o) => ({
      option: o,
      count: countByOption.get(o.id) ?? 0,
      names: namesByOption.get(o.id) ?? [],
    }));
    // 条件つきの質問の割合は、その質問が出た人（条件の選択肢を選んだ人）を分母にする
    const answeredCount = q.showIfOptionId
      ? allSelected.filter((so) => so.optionId === q.showIfOptionId).length
      : answersForQuestion.length;
    return { question: q, kind: "CHOICE" as const, options, answeredCount };
  });

  return {
    survey: detail.survey,
    eventTitle: eventId ? titles.get(eventId) ?? null : null,
    targetCount: targetMembers.length,
    responseCount: allResponses.filter((r) => !isChild(r.memberId)).length,
    childResponseCount: allResponses.filter((r) => isChild(r.memberId)).length,
    unansweredMembers,
    questionResults,
  };
}

// ==================== 直前の変更・コメント ====================

/** 予定の「直前の変更」（前日以降・締切後の回答の変更）。新しい順 */
export async function getLastMinuteChanges(event: { id: string; eventDate: Date | null; responseDeadline: Date | null }) {
  const since = lastMinuteSince(event);
  if (!since) return [];
  const rows = await db
    .select({ change: responseChanges, memberName: shownNameSql, isGuest: members.isGuest, parentId: members.parentId })
    .from(responseChanges)
    .innerJoin(members, eq(members.id, responseChanges.memberId))
    .where(and(eq(responseChanges.eventId, event.id), gte(responseChanges.changedAt, since)))
    .orderBy(desc(responseChanges.changedAt));
  const changerIds = [...new Set(rows.map((r) => r.change.changedBy).filter((v): v is string => !!v))];
  const changers = changerIds.length
    ? await db.select({ id: members.id, name: shownNameSql }).from(members).where(inArray(members.id, changerIds))
    : [];
  const nameById = new Map(changers.map((c) => [c.id, c.name]));
  return rows.map((r) => ({
    ...r,
    proxyName:
      r.change.changedBy && r.change.changedBy !== r.change.memberId ? nameById.get(r.change.changedBy) ?? "管理者" : null,
  }));
}

/** 予定ごとの直前の変更の件数（管理画面の一覧のバッジ用）。対象は今後の予定のみ */
export async function getLastMinuteChangeCounts(eventRows: { id: string; eventDate: Date | null; responseDeadline: Date | null }[]) {
  const counts = new Map<string, number>();
  const ids = eventRows.map((e) => e.id);
  if (ids.length === 0) return counts;
  const changes = await db
    .select({ eventId: responseChanges.eventId, changedAt: responseChanges.changedAt })
    .from(responseChanges)
    .where(inArray(responseChanges.eventId, ids));
  const sinceById = new Map(eventRows.map((e) => [e.id, lastMinuteSince(e)]));
  for (const c of changes) {
    const since = sinceById.get(c.eventId);
    if (since && c.changedAt >= since) counts.set(c.eventId, (counts.get(c.eventId) ?? 0) + 1);
  }
  return counts;
}

