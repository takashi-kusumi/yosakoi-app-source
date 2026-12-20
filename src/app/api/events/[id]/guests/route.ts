import { NextRequest } from "next/server";
import { features, org } from "@/orgs";
import { db } from "@/db";
import { events, members } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentMember } from "@/lib/auth";
import { newId } from "@/lib/id";
import { redirectWithMessage, safeRedirectTarget } from "@/lib/formRedirect";
import { MAX_RESPONSE_NOTE_LENGTH, isEventOpen } from "@/lib/labels";
import { saveResponse } from "@/lib/responses";
import { fullNameFromParts, normalizeEmail } from "@/lib/profile";

/** 体験者の名前（姓と名の2つの欄から作る。古い画面から1つの欄で送られたときは、そのまま受け付ける） */
function guestNameFromForm(formData: FormData): string {
  if (formData.has("lastName")) return fullNameFromParts(formData.get("lastName"), formData.get("firstName"), 25) ?? "";
  return String(formData.get("displayName") || "").trim().slice(0, 50);
}
import { hasRoles } from "@/lib/roles";

/**
 * 体験参加者（ゲスト）の追加・訂正・削除。
 * - 追加: ログインしているメンバーなら誰でもできる（姓と名だけで追加。体験者本人はログインしない）
 * - 訂正・削除: 追加した本人と管理者だけ
 */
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
  const action = String(formData.get("action") || "add");
  const back = safeRedirectTarget(formData.get("redirectTo"), `/events/${eventId}`);

  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!event) {
    return redirectWithMessage(request, "/events", { error: "予定が見つかりません" });
  }

  if (action === "add") {
    if (!features.guests) {
      return redirectWithMessage(request, back, { error: "この団体では、体験者を追加できません" });
    }
    if (hasRoles(event)) {
      return redirectWithMessage(request, back, { error: `${org.eventTypeLabels.FESTIVAL}には体験者を追加できません` });
    }
    if (!isEventOpen(event)) {
      return redirectWithMessage(request, back, { error: "この予定は回答受付を締め切っています" });
    }
    const displayName = guestNameFromForm(formData);
    const note = String(formData.get("note") || "").trim().slice(0, MAX_RESPONSE_NOTE_LENGTH);
    const guestEmail = features.passIssuer ? normalizeEmail(formData.get("email")) : null;
    if (!displayName) {
      return redirectWithMessage(request, back, { error: "体験者の姓と名を、それぞれ入力してください" });
    }
    if (guestEmail === undefined) {
      return redirectWithMessage(request, back, { error: "メールアドレスの形式が正しくありません" });
    }

    const [guest] = await db
      .insert(members)
      .values({
        id: newId(),
        displayName,
        role: "MEMBER",
        isActive: true,
        isGuest: true,
        guestEmail,
        guestAddedBy: member.id,
      })
      .returning();

    await saveResponse({
      eventId,
      memberId: guest.id,
      status: "ATTENDING",
      note: note || null,
      changedBy: member.id,
      proxyBy: null,
    });

    return redirectWithMessage(request, back, { ok: `${displayName}さんを体験者として追加しました` });
  }

  // 訂正・削除は対象のゲストを確認してから
  const guestId = String(formData.get("memberId") || "");
  const [guest] = await db.select().from(members).where(eq(members.id, guestId)).limit(1);
  if (!guest || !guest.isGuest) {
    return redirectWithMessage(request, back, { error: "対象の体験者が見つかりません" });
  }
  const canEdit = member.role === "ADMIN" || guest.guestAddedBy === member.id;
  if (!canEdit) {
    return redirectWithMessage(request, back, {
      error: "体験者の訂正・削除は、追加した人と管理者だけができます",
    });
  }

  if (action === "update") {
    const displayName = guestNameFromForm(formData);
    const note = String(formData.get("note") || "").trim().slice(0, MAX_RESPONSE_NOTE_LENGTH);
    const status = formData.get("status");
    const guestEmail = features.passIssuer ? normalizeEmail(formData.get("email")) : null;
    if (!displayName) {
      return redirectWithMessage(request, back, { error: "姓と名を、それぞれ入力してください" });
    }
    if (guestEmail === undefined) {
      return redirectWithMessage(request, back, { error: "メールアドレスの形式が正しくありません" });
    }
    if (status !== "ATTENDING" && status !== "NOT_ATTENDING") {
      return redirectWithMessage(request, back, { error: "参加状況が不正です" });
    }
    await db
      .update(members)
      .set({ displayName, guestEmail, updatedAt: new Date() })
      .where(eq(members.id, guest.id));
    await saveResponse({
      eventId,
      memberId: guest.id,
      status,
      note: note || null,
      changedBy: member.id,
      proxyBy: null,
    });
    return redirectWithMessage(request, back, { ok: "体験者の情報を更新しました" });
  }

  if (action === "delete") {
    // members行を削除すると、このイベントの参加記録（responses）もカスケード削除される
    await db.delete(members).where(eq(members.id, guest.id));
    return redirectWithMessage(request, back, { ok: `${guest.displayName}さんを削除しました` });
  }

  return redirectWithMessage(request, back, { error: "操作が不正です" });
}
