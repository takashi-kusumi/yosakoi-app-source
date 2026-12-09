import { NextRequest } from "next/server";
import { features } from "@/orgs";
import { db } from "@/db";
import { events, responses } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getCurrentMember } from "@/lib/auth";
import { eventDayKeys, normalizeAttendDays } from "@/lib/multiday";
import { redirectWithMessage, safeRedirectTarget } from "@/lib/formRedirect";
import { MAX_RESPONSE_NOTE_LENGTH, PARTIAL_APPROVERS, isEventOpen } from "@/lib/labels";
import { clearResponse, currentRoleOf, saveResponse } from "@/lib/responses";
import { hasRoles, parseRoleForm } from "@/lib/roles";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: eventId } = await context.params;
  const member = await getCurrentMember();
  if (!member) {
    return redirectWithMessage(request, "/login");
  }

  const formData = await request.formData();

  // 回答の取り消し（未回答に戻す）。締切前だけできる
  if (formData.get("action") === "reset") {
    const back = safeRedirectTarget(formData.get("redirectTo"), `/events/${eventId}`);
    const [ev] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
    if (!ev) return redirectWithMessage(request, "/events", { error: "予定が見つかりません" });
    if (!isEventOpen(ev)) {
      return redirectWithMessage(request, back, { error: "この予定は回答受付を締め切っています" });
    }
    await clearResponse(eventId, member.id);
    return redirectWithMessage(request, back, { ok: "回答を取り消しました（未回答に戻しました）" });
  }

  // 片日参加: 「○/○(土)だけ参加」ボタン（days だけ送られる）か、日を選んで「選んだ日に参加」（partial=1）
  const selectedDays = formData.getAll("days").map(String);
  const partial = formData.get("partial") === "1" || (!formData.get("status") && selectedDays.length > 0);
  const status = partial ? "ATTENDING" : formData.get("status");
  const redirectTo = safeRedirectTarget(formData.get("redirectTo"), `/events/${eventId}`);
  // メモ欄の無いフォーム（ホームのクイック回答）から送られた場合は、既存のメモを消さずに残す
  const hasNote = formData.has("note");
  const note = String(formData.get("note") ?? "").trim().slice(0, MAX_RESPONSE_NOTE_LENGTH);

  if (status !== "ATTENDING" && status !== "NOT_ATTENDING" && status !== "UNDECIDED") {
    return redirectWithMessage(request, redirectTo, { error: "回答が不正です" });
  }

  // 画面上は締切後にフォームを隠しているだけなので、サーバー側でも締切を確認する
  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!event) {
    return redirectWithMessage(request, "/events", { error: "予定が見つかりません" });
  }
  if (!isEventOpen(event)) {
    return redirectWithMessage(request, redirectTo, { error: "この予定は回答受付を締め切っています" });
  }

  let attendDays: string | null | undefined = undefined;
  if (partial && !features.partialDays) {
    return redirectWithMessage(request, redirectTo, { error: "この団体では、片日だけの参加は選べません" });
  }
  if (partial) {
    attendDays = normalizeAttendDays(selectedDays, eventDayKeys(event));
    if (attendDays === undefined) {
      return redirectWithMessage(request, redirectTo, { error: "参加する日を選んでください" });
    }
    // 片日参加は、運営陣に許可をとっている人だけ（同じ参加日のまま保存し直すとき＝メモの保存などは確認しない）
    if (attendDays && formData.get("partialApproved") !== "1") {
      const [mine] = await db
        .select({ status: responses.status, attendDays: responses.attendDays })
        .from(responses)
        .where(and(eq(responses.eventId, eventId), eq(responses.memberId, member.id)))
        .limit(1);
      if (!(mine?.status === "ATTENDING" && mine.attendDays === attendDays)) {
        return redirectWithMessage(request, redirectTo, {
          error: `片日だけ参加するときは、${PARTIAL_APPROVERS.join("or")}の許可をとってから、チェックを入れてください`,
        });
      }
    }
  } else if (status === "ATTENDING" && formData.get("resetDays") === "1") {
    // 予定の詳細の「参加」ボタンは全日参加
    attendDays = null;
  }

  // よさこい祭りでは、参加するときの役割も一緒に保存する
  // お祭りの役割: 「参加」は必須（フォームで選ぶか、すでに選んである役割を引き継ぐ）、「調整中」は任意、「不参加」は不要
  const roleForm = hasRoles(event) && status !== "NOT_ATTENDING" ? parseRoleForm(formData) : {};
  if (roleForm.error) return redirectWithMessage(request, redirectTo, { error: roleForm.error });
  if (hasRoles(event) && status === "ATTENDING") {
    const keepsRole = roleForm.role === undefined && (await currentRoleOf(eventId, member.id));
    if (!roleForm.role?.role && !keepsRole) {
      return redirectWithMessage(request, redirectTo, { error: "お祭りに参加する場合は、役割を選んでください" });
    }
  }

  await saveResponse({
    eventId,
    memberId: member.id,
    status,
    attendDays,
    role: roleForm.role,
    note: hasNote ? note || null : undefined,
    changedBy: member.id,
    proxyBy: null,
  });

  return redirectWithMessage(request, redirectTo, { ok: "回答しました" });
}
