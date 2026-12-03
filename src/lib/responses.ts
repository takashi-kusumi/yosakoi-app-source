import "server-only";
import { db } from "@/db";
import { members, responses, responseChanges } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { newId } from "@/lib/id";
import { jstDateKey } from "@/lib/calendar";
import { addDaysKey } from "@/lib/recurrence";

type Status = "ATTENDING" | "NOT_ATTENDING" | "UNDECIDED";

/**
 * 出欠の回答を保存し、回答が変わった場合は変更履歴に残す。
 * - note: undefined ならメモは変更しない（ホームのクイック回答など）
 * - proxyBy: 管理者が代理入力した場合はその管理者のID。本人の回答ならnull
 * - attendDays: 複数日の予定の参加日（null は全日参加）。undefined なら、参加のままのときは今の参加日を残す
 * - role: よさこい祭りでの役割（{ role, roleOther }）。undefined なら、参加のままのときは今の役割を残す
 *   （ホームのクイック回答などで、片日参加の人が「参加」を押し直しても全日参加に変わらないように）
 */
export async function saveResponse(params: {
  eventId: string;
  memberId: string;
  status: Status;
  note?: string | null;
  changedBy: string;
  proxyBy: string | null;
  attendDays?: string | null;
  role?: { role: string | null; roleOther: string | null };
}) {
  const { eventId, memberId, status, note, changedBy, proxyBy, attendDays, role } = params;
  const [existing] = await db
    .select()
    .from(responses)
    .where(and(eq(responses.eventId, eventId), eq(responses.memberId, memberId)))
    .limit(1);

  // 参加以外の回答では参加日を消す
  const nextDays =
    status !== "ATTENDING"
      ? null
      : attendDays !== undefined
        ? attendDays
        : existing?.status === "ATTENDING"
          ? existing.attendDays
          : null;

  const keepRole = existing?.status === "ATTENDING";
  const nextRole =
    status !== "ATTENDING"
      ? { role: null, roleOther: null }
      : role !== undefined
        ? role
        : keepRole
          ? { role: existing!.role, roleOther: existing!.roleOther }
          : { role: null, roleOther: null };

  if (existing) {
    await db
      .update(responses)
      .set({ status, attendDays: nextDays, ...nextRole, respondedAt: new Date(), proxyBy, ...(note !== undefined ? { note } : {}) })
      .where(eq(responses.id, existing.id));
  } else {
    await db.insert(responses).values({
      id: newId(),
      eventId,
      memberId,
      status,
      attendDays: nextDays,
      ...nextRole,
      note: note ?? null,
      proxyBy,
    });
  }

  if (!existing || existing.status !== status) {
    await db.insert(responseChanges).values({
      id: newId(),
      eventId,
      memberId,
      fromStatus: existing?.status ?? null,
      toStatus: status,
      changedBy,
    });
  }

  await syncChildrenWithParent(eventId, memberId, status === "ATTENDING" ? nextDays : undefined);
}

/**
 * 親の回答に、一緒に参加するお子さんの回答を合わせる。
 * - 親が参加でなくなったら（attendDays が undefined）、お子さんの参加も取り消す
 * - 親が参加なら、お子さんの参加日を親と同じにする
 */
async function syncChildrenWithParent(eventId: string, parentId: string, attendDays: string | null | undefined) {
  const children = await db.select({ id: members.id }).from(members).where(eq(members.parentId, parentId));
  if (children.length === 0) return;
  const ids = children.map((c) => c.id);
  const where = and(eq(responses.eventId, eventId), inArray(responses.memberId, ids));
  if (attendDays === undefined) {
    await db.delete(responses).where(where);
  } else {
    await db.update(responses).set({ attendDays }).where(where);
  }
}

/** 参加と回答していて役割を選んである場合、その役割（なければ null） */
export async function currentRoleOf(eventId: string, memberId: string): Promise<string | null> {
  const [row] = await db
    .select({ status: responses.status, role: responses.role })
    .from(responses)
    .where(and(eq(responses.eventId, eventId), eq(responses.memberId, memberId)))
    .limit(1);
  return row?.status === "ATTENDING" ? row.role : null;
}

/** 回答を取り消して「未回答」に戻す（メモ・参加日・役割・参加費の支払い記録もまとめて消える） */
export async function clearResponse(eventId: string, memberId: string) {
  await db.delete(responses).where(and(eq(responses.eventId, eventId), eq(responses.memberId, memberId)));
  // 親の回答を取り消したら、一緒に参加するお子さんの回答も取り消す
  await syncChildrenWithParent(eventId, memberId, undefined);
}

/**
 * 「直前の変更」の判定: 予定の前日0時（日本時間）以降、または回答締切の後に行われた変更。
 * 日時未定の予定では、締切後の変更だけを対象にする。
 */
export function lastMinuteSince(event: { eventDate: Date | null; responseDeadline: Date | null }): Date | null {
  const candidates: Date[] = [];
  if (event.eventDate) {
    candidates.push(new Date(`${addDaysKey(jstDateKey(event.eventDate), -1)}T00:00:00+09:00`));
  }
  if (event.responseDeadline) candidates.push(event.responseDeadline);
  if (candidates.length === 0) return null;
  return new Date(Math.min(...candidates.map((d) => d.getTime())));
}
