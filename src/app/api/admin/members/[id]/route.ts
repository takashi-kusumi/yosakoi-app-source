import { NextRequest } from "next/server";
import { db } from "@/db";
import { members } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { redirectWithMessage } from "@/lib/formRedirect";
import { canViewPersonalInfo } from "@/lib/personalInfo";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: memberId } = await context.params;
  const admin = await (async () => {
    try {
      return await requireAdmin();
    } catch {
      return null;
    }
  })();
  if (!admin) {
    return redirectWithMessage(request, "/dashboard", { error: "管理者のみ操作できます" });
  }

  const formData = await request.formData();
  const action = formData.get("action");

  if (action === "toggleRole") {
    const [target] = await db.select().from(members).where(eq(members.id, memberId)).limit(1);
    if (target) {
      const nextRole = target.role === "ADMIN" ? "MEMBER" : "ADMIN";
      if (target.role === "ADMIN" && target.id === admin.id) {
        return redirectWithMessage(request, "/admin/members", {
          error: "自分自身の管理者権限は解除できません",
        });
      }
      await db
        .update(members)
        // 管理者でなくなったら、生年月日の閲覧権限も外す
        .set({
          role: nextRole,
          ...(nextRole === "MEMBER" ? { canViewPersonalInfo: false } : {}),
          updatedAt: new Date(),
        })
        .where(eq(members.id, memberId));
    }
  } else if (action === "toggleActive") {
    const [target] = await db.select().from(members).where(eq(members.id, memberId)).limit(1);
    if (target) {
      if (target.id === admin.id) {
        return redirectWithMessage(request, "/admin/members", {
          error: "自分自身は無効化できません",
        });
      }
      await db
        .update(members)
        .set({
          isActive: !target.isActive,
          ...(target.isActive ? { canViewPersonalInfo: false } : {}),
          updatedAt: new Date(),
        })
        .where(eq(members.id, memberId));
    }
  } else if (action === "togglePersonalInfo") {
    // 生年月日の閲覧権限の付け外しは、権限を持っている管理者だけができる
    if (!(await canViewPersonalInfo(admin))) {
      return redirectWithMessage(request, "/admin/members", { error: "この操作はできません" });
    }
    const [target] = await db.select().from(members).where(eq(members.id, memberId)).limit(1);
    if (!target || target.id === admin.id) {
      return redirectWithMessage(request, "/admin/members", { error: "自分自身の権限は変更できません" });
    }
    if (!target.canViewPersonalInfo && (target.role !== "ADMIN" || !target.isActive)) {
      return redirectWithMessage(request, "/admin/members", { error: "生年月日の閲覧は管理者にだけ許可できます" });
    }
    await db
      .update(members)
      .set({ canViewPersonalInfo: !target.canViewPersonalInfo, updatedAt: new Date() })
      .where(eq(members.id, memberId));
    return redirectWithMessage(request, "/admin/members", {
      ok: target.canViewPersonalInfo
        ? `${target.displayName}さんの生年月日の閲覧権限を外しました`
        : `${target.displayName}さんが生年月日を閲覧できるようにしました`,
    });
  }

  return redirectWithMessage(request, "/admin/members");
}
