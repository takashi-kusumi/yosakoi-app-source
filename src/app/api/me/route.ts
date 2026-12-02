import { NextRequest } from "next/server";
import { db } from "@/db";
import { members } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentMember } from "@/lib/auth";
import { redirectWithMessage } from "@/lib/formRedirect";
import { normalizeFullName } from "@/lib/profile";
import { birthDateFromForm, getBirthDate, recordTermsAgreement, saveBirthDate } from "@/lib/personalInfo";
import { TERMS_VERSION } from "@/lib/terms";

/**
 * 本人のプロフィール操作
 * - completeOnboarding: 初回のWelcome完了（フルネーム・生年月日・利用規約への同意）
 * - completeRequired: 登録済みのメンバーが、足りない登録（生年月日・新しい版の規約への同意）を済ませる
 * - updateName / updateBirthDate: プロフィールでの変更
 */
export async function POST(request: NextRequest) {
  const member = await getCurrentMember();
  if (!member) {
    return redirectWithMessage(request, "/login");
  }
  const formData = await request.formData();
  const action = formData.get("action");
  const agreed = formData.get("agreeTerms") === "yes" && formData.get("termsVersion") === TERMS_VERSION;

  if (action === "completeOnboarding") {
    const fullName = normalizeFullName(formData.get("fullName"));
    const birthDate = birthDateFromForm(formData);
    if (!fullName) {
      return redirectWithMessage(request, "/welcome", { error: "フルネームを2〜30文字で入力してください" });
    }
    if (!birthDate) {
      return redirectWithMessage(request, "/welcome", { error: "生年月日が正しくありません" });
    }
    if (!agreed) {
      return redirectWithMessage(request, "/welcome", { error: "利用規約への同意が必要です" });
    }
    await db.transaction(async (tx) => {
      await saveBirthDate(member.id, birthDate, tx);
      await recordTermsAgreement(member.id, tx);
      await tx
        .update(members)
        .set({ displayName: fullName, onboardedAt: new Date(), updatedAt: new Date() })
        .where(eq(members.id, member.id));
    });
    return redirectWithMessage(request, "/dashboard", { ok: `${fullName}さん、ようこそ！` });
  }

  if (action === "completeRequired") {
    const hasBirthDate = !!(await getBirthDate(member.id));
    const birthDate = hasBirthDate ? null : birthDateFromForm(formData);
    if (!hasBirthDate && !birthDate) {
      return redirectWithMessage(request, "/welcome/required", { error: "生年月日が正しくありません" });
    }
    if (!agreed) {
      return redirectWithMessage(request, "/welcome/required", { error: "利用規約への同意が必要です" });
    }
    await db.transaction(async (tx) => {
      if (birthDate) await saveBirthDate(member.id, birthDate, tx);
      await recordTermsAgreement(member.id, tx);
    });
    return redirectWithMessage(request, "/dashboard", { ok: "登録が完了しました。ありがとうございます！" });
  }

  if (action === "updateName") {
    const fullName = normalizeFullName(formData.get("fullName"));
    if (!fullName) {
      return redirectWithMessage(request, "/me", { error: "フルネームを2〜30文字で入力してください" });
    }
    await db
      .update(members)
      .set({ displayName: fullName, updatedAt: new Date() })
      .where(eq(members.id, member.id));
    return redirectWithMessage(request, "/me", { ok: "名前を変更しました" });
  }

  if (action === "updateBirthDate") {
    const birthDate = birthDateFromForm(formData);
    if (!birthDate) {
      return redirectWithMessage(request, "/me", { error: "生年月日が正しくありません" });
    }
    await saveBirthDate(member.id, birthDate);
    return redirectWithMessage(request, "/me", { ok: "生年月日を変更しました" });
  }

  return redirectWithMessage(request, "/me", { error: "操作が不正です" });
}
