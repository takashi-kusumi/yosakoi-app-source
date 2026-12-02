import { NextRequest } from "next/server";
import { db } from "@/db";
import { members } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentMember } from "@/lib/auth";
import { redirectWithMessage } from "@/lib/formRedirect";
import { normalizeFullName } from "@/lib/profile";
import {
  birthDateFromForm,
  genderFromForm,
  getCurrentTermsAgreement,
  getPrivateInfo,
  recordTermsAgreement,
  savePrivateInfo,
} from "@/lib/personalInfo";
import { TERMS_VERSION } from "@/lib/terms";

/**
 * 本人のプロフィール操作
 * - completeOnboarding: 初回のWelcome完了（フルネーム・生年月日・性別・利用規約への同意）
 * - completeRequired: 登録済みのメンバーが、足りない登録（生年月日・性別・新しい版の規約への同意）を済ませる
 * - updateName / updatePrivateInfo: プロフィールでの変更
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
    const gender = genderFromForm(formData);
    if (!fullName) {
      return redirectWithMessage(request, "/welcome", { error: "フルネームを2〜30文字で入力してください" });
    }
    if (!birthDate) {
      return redirectWithMessage(request, "/welcome", { error: "生年月日が正しくありません" });
    }
    if (!gender) {
      return redirectWithMessage(request, "/welcome", { error: "性別を選んでください" });
    }
    if (!agreed) {
      return redirectWithMessage(request, "/welcome", { error: "規約への同意が必要です" });
    }
    await db.transaction(async (tx) => {
      await savePrivateInfo(member.id, { birthDate, gender }, tx);
      await recordTermsAgreement(member.id, tx);
      await tx
        .update(members)
        .set({ displayName: fullName, onboardedAt: new Date(), updatedAt: new Date() })
        .where(eq(members.id, member.id));
    });
    return redirectWithMessage(request, "/dashboard", { ok: `${fullName}さん、ようこそ！` });
  }

  if (action === "completeRequired") {
    const [current, agreedAt] = await Promise.all([getPrivateInfo(member.id), getCurrentTermsAgreement(member.id)]);
    const birthDate = current?.birthDate ? null : birthDateFromForm(formData);
    const gender = current?.gender ? null : genderFromForm(formData);
    if (!current?.birthDate && !birthDate) {
      return redirectWithMessage(request, "/welcome/required", { error: "生年月日が正しくありません" });
    }
    if (!current?.gender && !gender) {
      return redirectWithMessage(request, "/welcome/required", { error: "性別を選んでください" });
    }
    if (!agreedAt && !agreed) {
      return redirectWithMessage(request, "/welcome/required", { error: "規約への同意が必要です" });
    }
    await db.transaction(async (tx) => {
      if (birthDate || gender) {
        await savePrivateInfo(member.id, { ...(birthDate ? { birthDate } : {}), ...(gender ? { gender } : {}) }, tx);
      }
      if (!agreedAt) await recordTermsAgreement(member.id, tx);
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

  if (action === "updatePrivateInfo") {
    const birthDate = birthDateFromForm(formData);
    const gender = genderFromForm(formData);
    if (!birthDate) {
      return redirectWithMessage(request, "/me", { error: "生年月日が正しくありません" });
    }
    if (!gender) {
      return redirectWithMessage(request, "/me", { error: "性別を選んでください" });
    }
    await savePrivateInfo(member.id, { birthDate, gender });
    return redirectWithMessage(request, "/me", { ok: "生年月日・性別を変更しました" });
  }

  return redirectWithMessage(request, "/me", { error: "操作が不正です" });
}
