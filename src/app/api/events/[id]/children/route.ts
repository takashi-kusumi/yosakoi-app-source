import { NextRequest } from "next/server";
import { features } from "@/orgs";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { events, responses } from "@/db/schema";
import { getCurrentMember } from "@/lib/auth";
import { redirectWithMessage, safeRedirectTarget } from "@/lib/formRedirect";
import { isEventOpen } from "@/lib/labels";
import { hasRoles } from "@/lib/roles";
import { applyChildPlans, getChildren, planChildren } from "@/lib/children";

/**
 * 予定ごとに「一緒に参加するお子さん」を保存する（親が「参加」か「調整中」と回答しているときだけ）。
 * お子さんの回答は親と同じ（親が「調整中」なら、お子さんも「調整中」）。
 * - よさこい祭り: 親が「参加」なら、お子さんごとに役割を選べる（任意）
 * - sameAsParent=1: 選べるお子さんを全員、親と同じ内容（回答・役割）にする
 * - 練習・イベント: 入館証の発行のため、メールアドレスを登録したお子さんだけ選べる
 * お子さんの参加日は親と同じにする。
 */
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await context.params;
  const member = await getCurrentMember();
  if (!member) return redirectWithMessage(request, "/login");

  const formData = await request.formData();
  const back = safeRedirectTarget(formData.get("redirectTo"), `/events/${eventId}`);
  if (!features.children) return redirectWithMessage(request, back, { error: "この操作はできません" });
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
  if (mine?.status !== "ATTENDING" && mine?.status !== "UNDECIDED") {
    return redirectWithMessage(request, back, {
      error: "お子さんを選ぶ前に、あなたの回答を「参加」か「調整中」にしてください",
    });
  }
  const parentStatus = mine.status;
  const festival = hasRoles(event);
  const children = await getChildren(member.id);

  // 「全員あなたと同じにする」: 選べるお子さん（練習・イベントはメール登録済み）を全員選び、役割も親と同じにする
  const same = formData.get("sameAsParent") === "1";
  const eligible = children.filter((c) => festival || c.email || !features.passIssuer);
  const { plans, error } = planChildren({
    festival,
    parentStatus,
    children,
    selectedIds: same ? new Set(eligible.map((c) => c.id)) : new Set(formData.getAll("childIds").map(String)),
    roleValues: (id) =>
      same
        ? { role: mine.role ?? "", roleOther: mine.roleOther ?? "" }
        : { role: formData.get(`role_${id}`), roleOther: formData.get(`roleOther_${id}`) },
  });
  if (!plans) return redirectWithMessage(request, back, { error: error ?? "入力が正しくありません" });

  await applyChildPlans({ eventId, plans, status: parentStatus, attendDays: mine.attendDays, changedBy: member.id });
  const n = plans.filter((p) => p.attend).length;
  const skipped = same ? children.length - eligible.length : 0;
  return redirectWithMessage(request, back, {
    ok:
      n > 0
        ? `お子さん（${n}人）をあなたと同じ「${parentStatus === "ATTENDING" ? "参加" : "調整中"}」で保存しました` +
          (skipped > 0 ? `（メールアドレス未登録の${skipped}人は選べませんでした）` : "")
        : "お子さんの参加を取り消しました",
  });
}
