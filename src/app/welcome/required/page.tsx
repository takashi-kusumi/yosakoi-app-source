import { redirect } from "next/navigation";
import { getCurrentMember } from "@/lib/auth";
import { getMissingRegistration } from "@/lib/personalInfo";
import { TERMS_VERSION } from "@/lib/terms";
import { PLANNED_ROLE_YEAR } from "@/lib/plannedRole";
import { org } from "@/orgs";
import { BirthDateSelect } from "@/components/BirthDateSelect";
import { GenderSelect } from "@/components/GenderSelect";
import { TermsCheckbox, TermsText } from "@/components/TermsText";
import { PlannedRoleSelect } from "@/components/PlannedRoleSelect";
import { AddressFields } from "@/components/AddressFields";

/**
 * すでに使っているメンバー向けの追加登録。
 * 生年月日・性別・年度の主な役割が未登録、または今の版の利用規約に同意していない場合に、アプリを開くとここに案内される。
 */
export default async function RequiredRegistrationPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const member = await getCurrentMember();
  if (!member) redirect("/login");
  if (!member.onboardedAt) redirect("/welcome");
  const missing = await getMissingRegistration(member);
  const { needsBirthDate, needsGender, needsPlannedRole, needsTerms } = missing;
  if (!needsBirthDate && !needsGender && !needsPlannedRole && !needsTerms) redirect("/dashboard");
  const needsProfile = needsBirthDate || needsGender;
  // 役割だけを聞くときは、任意の住所・勤務地は出さない（質問を1つだけにする）
  const needsAddress = missing.needsAddress && (needsProfile || needsTerms);
  const needsWorkAddress = missing.needsWorkAddress && (needsProfile || needsTerms);
  const needsInput = needsProfile || needsPlannedRole;
  const profileLabel = [needsBirthDate && "生年月日", needsGender && "性別", needsPlannedRole && "主な役割"]
    .filter(Boolean)
    .join("・");
  const { error } = await searchParams;

  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-gradient-to-b from-orange-50 to-neutral-50 px-5 py-10">
      <form
        action="/api/me"
        method="POST"
        className="w-full max-w-sm space-y-4 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm"
      >
        <input type="hidden" name="action" value="completeRequired" />
        <input type="hidden" name="termsVersion" value={TERMS_VERSION} />
        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <div className="text-center">
          <h1 className="text-xl font-bold tracking-tight text-neutral-900">{member.displayName}さんへのお願い</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">
            {needsInput && needsTerms
              ? `${profileLabel}の登録と、${org.terms.heading}への同意をお願いします。`
              : needsInput
                ? `${profileLabel}の登録をお願いします。`
                : `${org.terms.heading}の内容を確認し、同意をお願いします。`}
          </p>
          {needsPlannedRole && (
            <p className="mt-3 rounded-xl bg-orange-50 px-3 py-2.5 text-left text-xs leading-relaxed text-orange-800">
              この画面は、すでに初回登録が完了している方に表示しています。新しく質問を追加したため、ご回答をお願いします。
            </p>
          )}
        </div>

        {needsBirthDate && (
          <div>
            <p className="mb-1 text-xs font-semibold text-neutral-600">生年月日（必須）</p>
            <BirthDateSelect />
            <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-400">
              部の保険の加入手続きに使います。メンバーには表示されず、見られるのは一部の管理者だけです。
            </p>
          </div>
        )}
        {needsGender && (
          <div>
            <p className="mb-1 text-xs font-semibold text-neutral-600">性別（必須）</p>
            <GenderSelect />
            {!needsBirthDate && (
              <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-400">
                部の保険の加入手続きに使います。メンバーには表示されず、見られるのは一部の管理者だけです。
              </p>
            )}
          </div>
        )}

        {needsPlannedRole && (
          <div>
            <p className="text-xs font-semibold text-neutral-600">主な役割（必須）</p>
            <p className="mb-1.5 mt-0.5 text-xs leading-relaxed text-neutral-600">
              {PLANNED_ROLE_YEAR}に予定している主な役割を選択してください。
            </p>
            <PlannedRoleSelect />
            <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-500">
              ※ お祭りごとに変更できます。主に希望する役割を選択してください。あとからプロフィールでも変更できます。
            </p>
          </div>
        )}

        {needsAddress && (
          <div>
            <p className="mb-1 text-xs font-semibold text-neutral-600">お住まい（住民票の住所・市区町村まで・任意）</p>
            <p className="mb-1.5 rounded-lg bg-sky-50 px-2.5 py-2 text-[11px] font-semibold leading-relaxed text-sky-800">
              練習場所（公共施設）の確保のため、ご協力ください（お住まいと勤務地を団体登録に使います）。
            </p>
            <AddressFields />
            {!needsWorkAddress && (
              <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-400">
                メンバーには表示されず、見られるのは管理者だけです。
              </p>
            )}
          </div>
        )}
        {needsWorkAddress && (
          <div>
            <p className="mb-1 text-xs font-semibold text-neutral-600">勤務地（市区町村まで・任意）</p>
            {!needsAddress && (
              <p className="mb-1.5 rounded-lg bg-sky-50 px-2.5 py-2 text-[11px] font-semibold leading-relaxed text-sky-800">
                練習場所（公共施設）の確保のため、ご協力ください（団体登録に使います）。
              </p>
            )}
            <AddressFields kind="work" />
            <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-400">
              メンバーには表示されず、見られるのは管理者だけです。
            </p>
          </div>
        )}

        {needsTerms && (
          <>
            <TermsText scroll />
            <TermsCheckbox />
          </>
        )}

        <button type="submit" className="w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white">
          {needsInput ? (needsTerms ? "登録して同意する" : "登録する") : "同意する"}
        </button>
      </form>
    </main>
  );
}
