import { NextRequest } from "next/server";
import { db } from "@/db";
import { events, responses } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { getCurrentMember } from "@/lib/auth";
import { redirectWithMessage } from "@/lib/formRedirect";
import { isEventOpen, MAX_RESPONSE_NOTE_LENGTH } from "@/lib/labels";
import { saveResponse } from "@/lib/responses";
import { hasRoles, parseRoleValues } from "@/lib/roles";
import { applyChildPlans, getChildren, planChildren, type ChildPlan } from "@/lib/children";

type Status = "ATTENDING" | "NOT_ATTENDING" | "UNDECIDED";
const VALID: Status[] = ["ATTENDING", "NOT_ATTENDING", "UNDECIDED"];

/**
 * 複数の予定への回答をまとめて保存する（変わったものだけ保存し、締切済みの予定は飛ばす）。
 * お子さんを登録している人は、「参加」にした予定ごとに一緒に参加するお子さんも選べる
 * （children_{予定ID}=1 が送られた予定だけ、お子さんの選択を保存する）。
 */
export async function POST(request: NextRequest) {
  const member = await getCurrentMember();
  if (!member) {
    return redirectWithMessage(request, "/login");
  }

  const formData = await request.formData();
  const answers = new Map<string, { status: Status; note: string }>();
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("status_") || typeof value !== "string" || !VALID.includes(value as Status)) continue;
    const eventId = key.slice("status_".length);
    const note = String(formData.get(`note_${eventId}`) ?? "").trim().slice(0, MAX_RESPONSE_NOTE_LENGTH);
    answers.set(eventId, { status: value as Status, note });
  }
  if (answers.size === 0) {
    return redirectWithMessage(request, "/events/answer", { error: "回答が選ばれていません" });
  }

  const ids = [...answers.keys()];
  const targetEvents = await db.select().from(events).where(inArray(events.id, ids));
  const existing = await db
    .select()
    .from(responses)
    .where(and(eq(responses.memberId, member.id), inArray(responses.eventId, ids)));
  const existingByEvent = new Map(existing.map((r) => [r.eventId, r]));

  // よさこい祭りの役割: 「参加」は必須、「調整中」は任意、「不参加」は不要（先にすべて確認してから保存する）
  const roleByEvent = new Map<string, { role: string | null; roleOther: string | null }>();
  for (const event of targetEvents) {
    const answer = answers.get(event.id)!;
    if (!hasRoles(event) || answer.status === "NOT_ATTENDING" || !isEventOpen(event)) continue;
    const parsed = parseRoleValues(formData.get(`role_${event.id}`), formData.get(`roleOther_${event.id}`));
    if (parsed.error || (answer.status === "ATTENDING" && !parsed.role?.role)) {
      return redirectWithMessage(request, "/events/answer", {
        error: parsed.error ? `「${event.title}」: ${parsed.error}` : `「${event.title}」の役割を選んでください`,
      });
    }
    if (parsed.role) roleByEvent.set(event.id, parsed.role);
  }

  // 一緒に参加するお子さん（これも先にすべて確認する）
  const children = await getChildren(member.id);
  const childPlansByEvent = new Map<string, ChildPlan[]>();
  if (children.length > 0) {
    for (const event of targetEvents) {
      const answer = answers.get(event.id)!;
      if (answer.status === "NOT_ATTENDING" || !isEventOpen(event) || formData.get(`children_${event.id}`) !== "1") continue;
      const { plans, error } = planChildren({
        festival: hasRoles(event),
        parentStatus: answer.status,
        children,
        selectedIds: new Set(formData.getAll(`child_${event.id}`).map(String)),
        roleValues: (id) => ({
          role: formData.get(`childRole_${event.id}_${id}`),
          roleOther: formData.get(`childRoleOther_${event.id}_${id}`),
        }),
        eventTitle: event.title,
      });
      if (!plans) return redirectWithMessage(request, "/events/answer", { error: error ?? "入力が正しくありません" });
      childPlansByEvent.set(event.id, plans);
    }
  }

  let saved = 0;
  let closed = 0;
  for (const event of targetEvents) {
    const answer = answers.get(event.id)!;
    if (!isEventOpen(event)) {
      closed++;
      continue;
    }
    const prev = existingByEvent.get(event.id);
    const role = roleByEvent.get(event.id);
    const roleSame = !role || (prev?.role === role.role && (prev?.roleOther ?? null) === role.roleOther);
    const unchanged = prev && prev.status === answer.status && (prev.note ?? "") === answer.note && roleSame;
    if (!unchanged) {
      await saveResponse({
        role,
        eventId: event.id,
        memberId: member.id,
        status: answer.status,
        note: answer.note || null,
        changedBy: member.id,
        proxyBy: null,
      });
    }
    // お子さんの参加日は親と同じ（まとめて回答では参加日は変えないので、今の参加日のまま）
    const plans = childPlansByEvent.get(event.id);
    const childChanged = plans
      ? await applyChildPlans({
          eventId: event.id,
          plans,
          status: answer.status as "ATTENDING" | "UNDECIDED",
          attendDays: answer.status === "ATTENDING" && prev?.status === "ATTENDING" ? prev.attendDays : null,
          changedBy: member.id,
        })
      : 0;
    if (!unchanged || childChanged > 0) saved++;
  }

  if (saved === 0 && closed > 0) {
    return redirectWithMessage(request, "/events/answer", { error: "選んだ予定は回答の受付が終了していました" });
  }
  if (saved === 0 && closed === 0) {
    return redirectWithMessage(request, "/dashboard", { ok: "回答に変更はありませんでした" });
  }
  return redirectWithMessage(request, "/dashboard", {
    ok: `${saved}件の回答を保存しました${closed > 0 ? `（${closed}件は受付終了のため保存できませんでした）` : ""}`,
  });
}
