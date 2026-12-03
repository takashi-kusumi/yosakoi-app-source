import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { events, responses } from "@/db/schema";
import { getCurrentMember } from "@/lib/auth";
import { redirectWithMessage, safeRedirectTarget } from "@/lib/formRedirect";
import { isEventOpen } from "@/lib/labels";
import { clearResponse, saveResponse } from "@/lib/responses";
import { hasRoles, parseRoleValues } from "@/lib/roles";
import { getChildren } from "@/lib/children";

/**
 * 予定ごとに「一緒に参加するお子さん」を保存する（親が「参加」と回答しているときだけ）。
 * - よさこい祭り: お子さんごとに役割が必須
 * - 練習・イベント: 入館証の発行のため、メールアドレスを登録したお子さんだけ選べる
 * お子さんの参加日は親と同じにする。
 */
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await context.params;
  const member = await getCurrentMember();
  if (!member) return redirectWithMessage(request, "/login");

  const formData = await request.formData();
  const back = safeRedirectTarget(formData.get("redirectTo"), `/events/${eventId}`);
  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!event) return redirectWithMessage(request, "/events", { error: "予定が見つかりません" });
  if (!isEventOpen(event)) {
    return redirectWithMessage(request, back, { error: "この予定は回答受付を締め切っています" });
  }

  const [mine] = await db
    .select()
    .from(responses)
    .where(and(eq(responses.eventId, eventId), eq(responses.memberId, member.id)))
    .limit(1);
  if (mine?.status !== "ATTENDING") {
    return redirectWithMessage(request, back, { error: "お子さんを選ぶ前に、あなたの回答を「参加」にしてください" });
  }

  const children = await getChildren(member.id);
  const selected = new Set(formData.getAll("childIds").map(String));
  const festival = hasRoles(event);

  // 先にすべて検証してから保存する
  const plans: { id: string; attend: boolean; role?: { role: string | null; roleOther: string | null } }[] = [];
  for (const c of children) {
    if (!selected.has(c.id)) {
      plans.push({ id: c.id, attend: false });
      continue;
    }
    if (!festival && !c.email) {
      return redirectWithMessage(request, back, {
        error: `${c.displayName}さんのメールアドレスが未登録です。プロフィールで登録してください（入館証の発行に使います）`,
      });
    }
    let role: { role: string | null; roleOther: string | null } | undefined;
    if (festival) {
      const parsed = parseRoleValues(formData.get(`role_${c.id}`), formData.get(`roleOther_${c.id}`));
      if (parsed.error) return redirectWithMessage(request, back, { error: `${c.displayName}さん: ${parsed.error}` });
      if (!parsed.role?.role) {
        return redirectWithMessage(request, back, { error: `${c.displayName}さんの役割を選んでください` });
      }
      role = parsed.role;
    }
    plans.push({ id: c.id, attend: true, role });
  }

  for (const p of plans) {
    if (p.attend) {
      await saveResponse({
        eventId,
        memberId: p.id,
        status: "ATTENDING",
        changedBy: member.id,
        proxyBy: null,
        attendDays: mine.attendDays,
        ...(p.role ? { role: p.role } : {}),
      });
    } else {
      await clearResponse(eventId, p.id);
    }
  }

  const n = plans.filter((p) => p.attend).length;
  return redirectWithMessage(request, back, {
    ok: n > 0 ? `一緒に参加するお子さん（${n}人）を保存しました` : "お子さんの参加を取り消しました",
  });
}
