import { NextRequest } from "next/server";
import { features } from "@/orgs";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { getCurrentMember } from "@/lib/auth";
import { redirectWithMessage } from "@/lib/formRedirect";
import { newId } from "@/lib/id";
import { savePrivateInfo } from "@/lib/personalInfo";
import { childFromForm, getChildren, MAX_CHILDREN } from "@/lib/children";

/**
 * 自分のお子さんの登録・変更・削除（プロフィールから）。
 * お子さんはログインしないので、親だけが登録・変更できる。
 */
export async function POST(request: NextRequest) {
  const member = await getCurrentMember();
  if (!member) return redirectWithMessage(request, "/login");
  if (member.isGuest || !features.children) return redirectWithMessage(request, "/me", { error: "この操作はできません" });

  const formData = await request.formData();
  const action = formData.get("action");

  if (action === "add") {
    const parsed = childFromForm(formData, member.googleEmail);
    if (!parsed.value) return redirectWithMessage(request, "/me", { error: parsed.error ?? "入力が正しくありません" });
    if ((await getChildren(member.id)).length >= MAX_CHILDREN) {
      return redirectWithMessage(request, "/me", { error: `お子さんは${MAX_CHILDREN}人まで登録できます` });
    }
    const { displayName, birthDate, gender, email } = parsed.value;
    await db.transaction(async (tx) => {
      const id = newId();
      await tx.insert(members).values({
        id,
        displayName,
        role: "MEMBER",
        isActive: true,
        isGuest: true,
        guestEmail: email,
        guestAddedBy: member.id,
        parentId: member.id,
        onboardedAt: new Date(),
      });
      await savePrivateInfo(id, { birthDate, ...(gender ? { gender } : {}) }, tx);
    });
    return redirectWithMessage(request, "/me", { ok: `${displayName}さんを登録しました` });
  }

  // 変更・削除は、自分のお子さんだけ
  const childId = String(formData.get("childId") || "");
  const [child] = await db
    .select()
    .from(members)
    .where(and(eq(members.id, childId), eq(members.parentId, member.id)))
    .limit(1);
  if (!child) return redirectWithMessage(request, "/me", { error: "お子さんが見つかりません" });

  if (action === "update") {
    const parsed = childFromForm(formData, member.googleEmail);
    if (!parsed.value) return redirectWithMessage(request, "/me", { error: parsed.error ?? "入力が正しくありません" });
    const { displayName, birthDate, gender, email } = parsed.value;
    await db.transaction(async (tx) => {
      await tx
        .update(members)
        .set({ displayName, guestEmail: email, updatedAt: new Date() })
        .where(eq(members.id, child.id));
      await savePrivateInfo(child.id, { birthDate, ...(gender ? { gender } : {}) }, tx);
    });
    return redirectWithMessage(request, "/me", { ok: `${displayName}さんの情報を変更しました` });
  }

  if (action === "delete") {
    // 出欠の記録や生年月日も一緒に消える
    await db.delete(members).where(eq(members.id, child.id));
    return redirectWithMessage(request, "/me", { ok: `${child.displayName}さんの登録を削除しました` });
  }

  return redirectWithMessage(request, "/me", { error: "操作が不正です" });
}
