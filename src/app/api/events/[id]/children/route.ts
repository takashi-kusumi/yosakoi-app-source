import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { events, responses } from "@/db/schema";
import { getCurrentMember } from "@/lib/auth";
import { redirectWithMessage, safeRedirectTarget } from "@/lib/formRedirect";
import { isEventOpen } from "@/lib/labels";
import { hasRoles } from "@/lib/roles";
import { applyChildPlans, getChildren, planChildren } from "@/lib/children";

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

  const { plans, error } = planChildren({
    festival: hasRoles(event),
    children: await getChildren(member.id),
    selectedIds: new Set(formData.getAll("childIds").map(String)),
    roleValues: (id) => ({ role: formData.get(`role_${id}`), roleOther: formData.get(`roleOther_${id}`) }),
  });
  if (!plans) return redirectWithMessage(request, back, { error: error ?? "入力が正しくありません" });

  await applyChildPlans({ eventId, plans, attendDays: mine.attendDays, changedBy: member.id });
  const n = plans.filter((p) => p.attend).length;
  return redirectWithMessage(request, back, {
    ok: n > 0 ? `一緒に参加するお子さん（${n}人）を保存しました` : "お子さんの参加を取り消しました",
  });
}
