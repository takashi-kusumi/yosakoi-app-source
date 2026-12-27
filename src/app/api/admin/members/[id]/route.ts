import { NextRequest } from "next/server";
import { features } from "@/orgs";
import { db } from "@/db";
import { members, memberPrivateInfo } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { memberColumns } from "@/lib/memberName";
import { requireAdmin } from "@/lib/auth";
import { redirectWithMessage } from "@/lib/formRedirect";
import { canViewPersonalInfo } from "@/lib/personalInfo";
import { isMasterAdmin } from "@/lib/master";
import { memberCategoryFromForm, memberCategoryLabel } from "@/lib/memberCategory";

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

  if (action === "approve" || action === "decline") {
    // 承認待ちの人を承認する／お断りする（管理者ならだれでもできる）。お断りは「利用停止」と同じ扱いで、
    // メンバー管理の「利用再開」を押すと、承認待ちに戻る
    const [target] = await db.select(memberColumns).from(members).where(eq(members.id, memberId)).limit(1);
    if (!target || target.isGuest || target.isApproved || !target.isActive) {
      return redirectWithMessage(request, "/admin/members", { error: "承認待ちの人が見つかりません（ほかの管理者が対応済みかもしれません）" });
    }
    if (action === "approve") {
      if (!target.onboardedAt) {
        return redirectWithMessage(request, "/admin/members", { error: "この人はまだ初回登録の途中です。登録が終わると承認できます" });
      }
      await db.update(members).set({ isApproved: true, updatedAt: new Date() }).where(eq(members.id, memberId));
      return redirectWithMessage(request, "/admin/members", {
        ok: `${target.shownName}さんを承認しました（次に開いたときから使えます）`,
      });
    }
    await db.update(members).set({ isActive: false, updatedAt: new Date() }).where(eq(members.id, memberId));
    return redirectWithMessage(request, "/admin/members", {
      ok: `${target.shownName}さんをお断りしました（利用停止にしました）`,
    });
  }

  if (action === "setCategory") {
    // メンバー区分を管理者が設定する（区分を選ぶ前に登録した人の分を入れるため。自分の分も設定できる）
    const category = memberCategoryFromForm(formData);
    const [target] = await db.select(memberColumns).from(members).where(eq(members.id, memberId)).limit(1);
    if (!target || target.isGuest) {
      return redirectWithMessage(request, "/admin/members", { error: "メンバーが見つかりません" });
    }
    if (!category) {
      return redirectWithMessage(request, "/admin/members", { error: "区分を選んでください" });
    }
    await db.update(members).set({ memberCategory: category, updatedAt: new Date() }).where(eq(members.id, memberId));
    return redirectWithMessage(request, `/admin/members#m-${memberId}`, {
      ok: `${target.shownName}さんの区分を「${memberCategoryLabel(category)}」にしました`,
    });
  }

  if (action === "toggleRole") {
    const [target] = await db.select(memberColumns).from(members).where(eq(members.id, memberId)).limit(1);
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
    const [target] = await db.select(memberColumns).from(members).where(eq(members.id, memberId)).limit(1);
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
          ...(target.isActive ? { canViewPersonalInfo: false, canIssuePass: false, isTreasurer: false } : {}),
          updatedAt: new Date(),
        })
        .where(eq(members.id, memberId));
    }
  } else if (action === "togglePersonalInfo") {
    // 生年月日の閲覧権限の付け外しは、権限を持っている管理者だけができる
    if (!(await canViewPersonalInfo(admin))) {
      return redirectWithMessage(request, "/admin/members", { error: "この操作はできません" });
    }
    const [target] = await db.select(memberColumns).from(members).where(eq(members.id, memberId)).limit(1);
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
        ? `${target.shownName}さんの生年月日の閲覧権限を外しました`
        : `${target.shownName}さんが生年月日を閲覧できるようにしました`,
    });
  } else if (action === "togglePassIssuer") {
    // 入館証発行担当（メールアドレスを見られる）の付け外しは、マスター管理者だけができる（この機能がオンの団体だけ）
    if (!features.passIssuer || !(await isMasterAdmin(admin))) {
      return redirectWithMessage(request, "/admin/members", { error: "この操作はできません" });
    }
    const [target] = await db.select(memberColumns).from(members).where(eq(members.id, memberId)).limit(1);
    if (!target || target.isGuest) {
      return redirectWithMessage(request, "/admin/members", { error: "メンバーが見つかりません" });
    }
    if (!target.canIssuePass && !target.isActive) {
      return redirectWithMessage(request, "/admin/members", { error: "利用停止中の人は入館証発行担当にできません" });
    }
    await db
      .update(members)
      .set({ canIssuePass: !target.canIssuePass, updatedAt: new Date() })
      .where(eq(members.id, memberId));
    return redirectWithMessage(request, `/admin/members#m-${memberId}`, {
      ok: target.canIssuePass
        ? `${target.shownName}さんの入館証発行担当を外しました`
        : `${target.shownName}さんを入館証発行担当にしました（出欠CSVでメールアドレスが見られます）`,
    });
  } else if (action === "toggleTreasurer") {
    // 会計担当（会費の請求・入金チェックを使える人）の付け外しは、マスター管理者だけができる（この機能がオンの団体だけ）
    if (!features.fees || !(await isMasterAdmin(admin))) {
      return redirectWithMessage(request, "/admin/members", { error: "この操作はできません" });
    }
    const [target] = await db.select(memberColumns).from(members).where(eq(members.id, memberId)).limit(1);
    if (!target || target.isGuest) {
      return redirectWithMessage(request, "/admin/members", { error: "メンバーが見つかりません" });
    }
    if (!target.isTreasurer && !target.isActive) {
      return redirectWithMessage(request, "/admin/members", { error: "利用停止中の人は会計担当にできません" });
    }
    await db
      .update(members)
      .set({ isTreasurer: !target.isTreasurer, updatedAt: new Date() })
      .where(eq(members.id, memberId));
    return redirectWithMessage(request, `/admin/members#m-${memberId}`, {
      ok: target.isTreasurer
        ? `${target.shownName}さんの会計担当を外しました`
        : `${target.shownName}さんを会計担当にしました（ホームに「会費の管理」が出ます）`,
    });
  } else if (action === "withdraw" || action === "purge") {
    // 退部処理・完全削除は、マスター管理者だけができる（画面にもマスター管理者にだけ表示する）
    if (!(await isMasterAdmin(admin))) {
      return redirectWithMessage(request, "/admin/members", { error: "この操作はできません" });
    }
    const [target] = await db.select(memberColumns).from(members).where(eq(members.id, memberId)).limit(1);
    if (!target || target.isGuest) {
      return redirectWithMessage(request, "/admin/members", { error: "メンバーが見つかりません" });
    }
    if (target.id === admin.id) {
      return redirectWithMessage(request, "/admin/members", { error: "自分自身は処理できません" });
    }
    if (action === "withdraw") {
      // 退部処理: 個人情報（生年月日・性別・お住まい・勤務地・メールアドレス）を消して、ログインできなくする。
      // 名前と過去の出欠の記録は残す。Googleアカウントの紐づけ（google_sub）は残すので、再ログインしても入れない
      await db.transaction(async (tx) => {
        await tx.delete(memberPrivateInfo).where(eq(memberPrivateInfo.memberId, target.id));
        // お子さんも、生年月日・性別・メールアドレスを消して非表示にする（名前と過去の出欠は残す）
        const kids = await tx.select({ id: members.id }).from(members).where(eq(members.parentId, target.id));
        if (kids.length > 0) {
          const kidIds = kids.map((k) => k.id);
          await tx.delete(memberPrivateInfo).where(inArray(memberPrivateInfo.memberId, kidIds));
          await tx
            .update(members)
            .set({ guestEmail: null, isActive: false, updatedAt: new Date() })
            .where(inArray(members.id, kidIds));
        }
        await tx
          .update(members)
          .set({
            googleEmail: null,
            pictureUrl: null,
            isActive: false,
            role: "MEMBER",
            canViewPersonalInfo: false,
            canIssuePass: false,
            isTreasurer: false,
            updatedAt: new Date(),
          })
          .where(eq(members.id, target.id));
      });
      return redirectWithMessage(request, "/admin/members", {
        ok: `${target.shownName}さんの退部処理をしました（個人情報を削除し、利用停止にしました）`,
      });
    }
    // 完全削除: 出欠の記録なども含めて、すべて消す（関連する記録は自動で削除される）
    await db.delete(members).where(eq(members.id, target.id));
    return redirectWithMessage(request, "/admin/members", { ok: `${target.shownName}さんを完全に削除しました` });
  }

  return redirectWithMessage(request, "/admin/members");
}
