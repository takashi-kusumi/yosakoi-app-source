import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { getSurveyTargetIdsByEvent } from "@/lib/queries";
import { isSurveyOpen } from "@/lib/labels";
import { getVapidPublicKey, isPushConfigured, sendPushToMembers } from "@/lib/push";

// お知らせ・アンケートを作ったときに、メンバーのスマホへ送る通知。
// 画面のロック中にも見えるので、通知に出すのはタイトルまで（本文・名前・メールアドレスは入れない）。

const clip = (s: string) => (s.length > 100 ? `${s.slice(0, 99)}…` : s);

/** 通知の設定の画面に渡す公開鍵（鍵が未設定なら null） */
export const pushPublicKey = () => (isPushConfigured() ? getVapidPublicKey() : null);

/** 利用中・承認済みのメンバー（お子さん・体験者は除く） */
async function activeMemberIds(): Promise<string[]> {
  const rows = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.isActive, true), eq(members.isApproved, true), eq(members.isGuest, false)));
  return rows.map((r) => r.id);
}

/** 新しいお知らせ。作った本人には送らない */
export async function pushNewNotice(notice: { id: string; title: string }, createdBy: string): Promise<number> {
  if (!isPushConfigured()) return 0;
  const ids = (await activeMemberIds()).filter((id) => id !== createdBy);
  return sendPushToMembers(ids, { title: "新しいお知らせ", body: clip(notice.title), url: `/notices/${notice.id}` });
}

/** 新しいアンケート。対象の人（予定に紐づくものは、その予定に参加・調整中の人）だけに送る。作った本人には送らない */
export async function pushNewSurvey(
  survey: { id: string; title: string; eventId: string | null; isOpen: boolean; closesAt: Date | null },
  createdBy: string
): Promise<number> {
  if (!isPushConfigured() || !isSurveyOpen(survey)) return 0;
  const targets = survey.eventId
    ? [...((await getSurveyTargetIdsByEvent([survey.eventId])).get(survey.eventId) ?? [])]
    : await activeMemberIds();
  return sendPushToMembers(
    targets.filter((id) => id !== createdBy),
    { title: "アンケートのお願い", body: clip(survey.title), url: `/surveys/${survey.id}` }
  );
}
