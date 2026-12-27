import { NextRequest, after } from "next/server";
import { db } from "@/db";
import { members } from "@/db/schema";
import { and, eq, isNull } from "drizzle-orm";
import { getLoggedInMember } from "@/lib/auth";
import { redirectWithMessage } from "@/lib/formRedirect";
import { normalizeFullName, fullNameFromParts } from "@/lib/profile";
import {
  birthDateFromForm,
  genderFromForm,
  getCurrentTermsAgreement,
  getPrivateInfo,
  recordTermsAgreement,
  savePrivateInfo,
} from "@/lib/personalInfo";
import { TERMS_VERSION } from "@/lib/terms";
import { optionalAddressFromForm, optionalAddressesFromForm } from "@/lib/address";
import { memberCategoryFromForm } from "@/lib/memberCategory";
import { plannedRoleFromForm } from "@/lib/plannedRole";
import { sendPushToAdmins } from "@/lib/push";
import { features } from "@/orgs";

/**
 * 本人のプロフィール操作
 * - completeOnboarding: 初回のWelcome完了（フルネーム・生年月日・性別・利用規約への同意）。承認がまだの人も使えるのは、これだけ
 * - completeRequired: 登録済みのメンバーが、足りない登録（生年月日・性別・年度の主な役割・新しい版の規約への同意）を済ませる
 * - updateName / updatePrivateInfo / updateCategory / updatePlannedRole / updateAddress: プロフィールでの変更
 */
export async function POST(request: NextRequest) {
  const member = await getLoggedInMember();
  if (!member) {
    return redirectWithMessage(request, "/login");
  }
  const formData = await request.formData();
  const action = formData.get("action");
  // 承認がまだの人は、初回登録だけできる
  if (!member.isApproved && (action !== "completeOnboarding" || member.onboardedAt)) {
    return redirectWithMessage(request, "/pending");
  }
  const agreed = formData.get("agreeTerms") === "yes" && formData.get("termsVersion") === TERMS_VERSION;

  if (action === "completeOnboarding") {
    const fullName = normalizeFullName(formData.get("fullName"));
    const birthDate = birthDateFromForm(formData);
    const gender = genderFromForm(formData);
    const addressForm = optionalAddressesFromForm(formData);
    const memberCategory = memberCategoryFromForm(formData);
    const plannedRole = plannedRoleFromForm(formData);
    if (!fullName) {
      return redirectWithMessage(request, "/welcome", { error: "フルネームを2〜30文字で入力してください" });
    }
    if (addressForm.error) {
      return redirectWithMessage(request, "/welcome", { error: addressForm.error });
    }
    if (features.birthDateGender && !birthDate) {
      return redirectWithMessage(request, "/welcome", { error: "生年月日が正しくありません" });
    }
    if (features.birthDateGender && !gender) {
      return redirectWithMessage(request, "/welcome", { error: "性別を選んでください" });
    }
    if (features.category && !memberCategory) {
      return redirectWithMessage(request, "/welcome", { error: "区分を選んでください" });
    }
    if (features.roles && !plannedRole) {
      return redirectWithMessage(request, "/welcome", { error: "予定している主な役割を選んでください" });
    }
    if (!agreed) {
      return redirectWithMessage(request, "/welcome", { error: "規約への同意が必要です" });
    }
    const firstTime = await db.transaction(async (tx) => {
      // 生年月日・性別・住まいは、団体の設定でオンのときだけ保存する
      if (features.birthDateGender && birthDate) {
        await savePrivateInfo(
          member.id,
          { birthDate, ...(gender ? { gender } : {}), ...(features.address ? addressForm.values : {}) },
          tx
        );
      }
      await recordTermsAgreement(member.id, tx);
      const updated = await tx
        .update(members)
        .set({
          displayName: fullName,
          memberCategory: features.category ? memberCategory : null,
          plannedRole: features.roles ? plannedRole : null,
          onboardedAt: new Date(),
          updatedAt: new Date(),
        })
        // ボタンを2回押しても、登録と管理者への通知は1回だけにする
        .where(and(eq(members.id, member.id), isNull(members.onboardedAt)))
        .returning({ id: members.id });
      return updated.length > 0;
    });
    if (!member.isApproved) {
      // 承認待ちの人が来たことを、管理者のスマホに通知する（画面の表示は待たせない）
      if (firstTime) {
        after(() =>
          sendPushToAdmins({
            title: "承認待ちの人がいます",
            body: `${fullName}さんが初回登録を終えました。部員か確認して、承認してください。`,
            url: "/admin/members#pending",
          }).catch((err) => console.error("承認待ちの通知を送れませんでした", err))
        );
      }
      return redirectWithMessage(request, "/pending");
    }
    return redirectWithMessage(request, "/dashboard", { ok: `${fullName}さん、ようこそ！` });
  }

  if (action === "completeRequired") {
    const [current, agreedAt] = await Promise.all([getPrivateInfo(member.id), getCurrentTermsAgreement(member.id)]);
    const birthDate = !features.birthDateGender || current?.birthDate ? null : birthDateFromForm(formData);
    const gender = !features.birthDateGender || current?.gender ? null : genderFromForm(formData);
    // 年度の主な役割は、まだ答えていない人だけ（回答済みの人の役割は書き換えない）
    const needsPlannedRole = features.roles && !member.plannedRole;
    const plannedRole = needsPlannedRole ? plannedRoleFromForm(formData) : null;
    // お住まい・勤務地は任意（入力されたときだけ保存）
    const addressForm = optionalAddressesFromForm(formData);
    if (addressForm.error) {
      return redirectWithMessage(request, "/welcome/required", { error: addressForm.error });
    }
    const address =
      features.address && addressForm.values && Object.keys(addressForm.values).length > 0 ? addressForm.values : null;
    if (features.birthDateGender && !current?.birthDate && !birthDate) {
      return redirectWithMessage(request, "/welcome/required", { error: "生年月日が正しくありません" });
    }
    if (features.birthDateGender && !current?.gender && !gender) {
      return redirectWithMessage(request, "/welcome/required", { error: "性別を選んでください" });
    }
    if (needsPlannedRole && !plannedRole) {
      return redirectWithMessage(request, "/welcome/required", { error: "予定している主な役割を選んでください" });
    }
    if (!agreedAt && !agreed) {
      return redirectWithMessage(request, "/welcome/required", { error: "規約への同意が必要です" });
    }
    await db.transaction(async (tx) => {
      if (birthDate || gender || address) {
        await savePrivateInfo(
          member.id,
          { ...(birthDate ? { birthDate } : {}), ...(gender ? { gender } : {}), ...(address ?? {}) },
          tx
        );
      }
      if (plannedRole) {
        await tx.update(members).set({ plannedRole, updatedAt: new Date() }).where(eq(members.id, member.id));
      }
      if (!agreedAt) await recordTermsAgreement(member.id, tx);
    });
    return redirectWithMessage(request, "/dashboard", { ok: "登録が完了しました。ありがとうございます！" });
  }

  if (action === "updateName") {
    // 姓と名の2つの欄から作る（古い画面から1つの欄で送られたときは、そのまま受け付ける）
    const fullName = formData.has("lastName")
      ? fullNameFromParts(formData.get("lastName"), formData.get("firstName"))
      : normalizeFullName(formData.get("fullName"));
    if (!fullName) {
      return redirectWithMessage(request, "/me", { error: "姓と名を、それぞれ入力してください" });
    }
    await db
      .update(members)
      .set({ displayName: fullName, updatedAt: new Date() })
      .where(eq(members.id, member.id));
    return redirectWithMessage(request, "/me", { ok: "名前を変更しました" });
  }

  if (action === "updatePrivateInfo") {
    if (!features.birthDateGender) return redirectWithMessage(request, "/me", { error: "この操作はできません" });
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

  if (action === "updateCategory") {
    if (!features.category) return redirectWithMessage(request, "/me", { error: "この操作はできません" });
    const memberCategory = memberCategoryFromForm(formData);
    if (!memberCategory) {
      return redirectWithMessage(request, "/me", { error: "区分を選んでください" });
    }
    await db.update(members).set({ memberCategory, updatedAt: new Date() }).where(eq(members.id, member.id));
    return redirectWithMessage(request, "/me", { ok: "区分を変更しました" });
  }

  if (action === "updatePlannedRole") {
    if (!features.roles) return redirectWithMessage(request, "/me", { error: "この操作はできません" });
    const plannedRole = plannedRoleFromForm(formData);
    if (!plannedRole) {
      return redirectWithMessage(request, "/me", { error: "主な役割を選んでください" });
    }
    await db.update(members).set({ plannedRole, updatedAt: new Date() }).where(eq(members.id, member.id));
    return redirectWithMessage(request, "/me", { ok: "主な役割を変更しました" });
  }

  if (action === "updateAddress") {
    if (!features.address) return redirectWithMessage(request, "/me", { error: "この操作はできません" });
    const home = optionalAddressFromForm(formData, "home");
    const work = optionalAddressFromForm(formData, "work");
    const error = home.error ?? work.error;
    if (error) {
      return redirectWithMessage(request, "/me", { error });
    }
    // 都道府県・市区町村の両方を空にして保存すると、その住所を消す
    await savePrivateInfo(member.id, {
      prefecture: home.address?.prefecture ?? null,
      city: home.address?.city ?? null,
      workPrefecture: work.address?.prefecture ?? null,
      workCity: work.address?.city ?? null,
    });
    return redirectWithMessage(request, "/me", { ok: "お住まい・勤務地を保存しました" });
  }

  return redirectWithMessage(request, "/me", { error: "操作が不正です" });
}
