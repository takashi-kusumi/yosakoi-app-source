"use client";

import { useRef, useState } from "react";
import { TutorialSlides } from "@/components/TutorialSlides";
import { WELCOME_MEMBER_SLIDES, WELCOME_ADMIN_SLIDE } from "@/lib/tutorial";
import { AppLogo } from "@/components/AppLogo";
import { BirthDateSelect } from "@/components/BirthDateSelect";
import { GenderSelect } from "@/components/GenderSelect";
import { TermsCheckbox, TermsText } from "@/components/TermsText";
import { TERMS_VERSION } from "@/lib/terms";
import { AddressFields } from "@/components/AddressFields";
import { MemberCategorySelect } from "@/components/MemberCategorySelect";
import { MEMBER_CATEGORY_AS_OF } from "@/lib/memberCategory";
import { PlannedRoleSelect } from "@/components/PlannedRoleSelect";
import { PLANNED_ROLE_YEAR } from "@/lib/plannedRole";
import { features, org } from "@/orgs";

type Step = "profile" | "terms" | "tour";

/**
 * 初回ログイン時のWelcome。
 * ①本名のフルネーム（姓・名）・生年月日・性別・住まいと勤務地（任意） → ②利用規約への同意 → ③使い方のスライド → 登録完了。
 * このあと、承認がまだの人（needsApproval）は承認待ちの画面へ、承認済みの人はホームへ進む。
 * 全ステップが1つのフォームになっていて、最後のボタン（またはスキップ）でまとめて送信する。
 * 前のステップは画面から隠すだけなので、入力した値はそのまま送られる。
 */
export function WelcomeFlow({ isAdmin, needsApproval }: { isAdmin: boolean; needsApproval: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState<Step>("profile");
  const [lastName, setLastName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [dateError, setDateError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const clean = (v: string) => v.replace(/[\s　]+/g, "").trim();
  // 姓と名を別々に入力してもらい、「姓 名」の形で保存する（保険の手続きで本名のフルネームが必要なため）
  const trimmed = `${clean(lastName)} ${clean(firstName)}`.trim();
  const nameValid = clean(lastName).length >= 1 && clean(firstName).length >= 1 && trimmed.length <= 30;
  const slides = isAdmin ? [...WELCOME_MEMBER_SLIDES, WELCOME_ADMIN_SLIDE] : WELCOME_MEMBER_SLIDES;

  const goToTerms = () => {
    const form = formRef.current;
    if (!form) return;
    const names = features.birthDateGender
      ? ["lastName", "firstName", "birthYear", "birthMonth", "birthDay"]
      : ["lastName", "firstName"];
    const fields = names.map((n) => form.elements.namedItem(n) as HTMLInputElement | HTMLSelectElement);
    const genderInput = form.querySelector<HTMLInputElement>('input[name="gender"]');
    const categoryInput = form.querySelector<HTMLInputElement>('input[name="memberCategory"]');
    const plannedRoleInput = form.querySelector<HTMLInputElement>('input[name="plannedRole"]');
    const invalid = [...fields, genderInput, categoryInput, plannedRoleInput].find((f) => f && !f.checkValidity());
    if (invalid) {
      invalid.reportValidity();
      return;
    }
    if (features.birthDateGender) {
      const [, , y, m, d] = fields.map((f) => Number(f.value));
      const date = new Date(Date.UTC(y, m - 1, d));
      if (date.getUTCMonth() !== m - 1 || date.getTime() > Date.now()) {
        setDateError("生年月日が正しくありません");
        return;
      }
    }
    setDateError(null);
    setStep("terms");
    window.scrollTo({ top: 0 });
  };

  const submit = (label: string, className: string) => (
    <button type="submit" className={className}>
      {label}
    </button>
  );

  return (
    <form ref={formRef} action="/api/me" method="POST">
      <input type="hidden" name="action" value="completeOnboarding" />
      <input type="hidden" name="termsVersion" value={TERMS_VERSION} />

      {/* ① フルネームと生年月日 */}
      <div className={step === "profile" ? "space-y-4" : "hidden"}>
        <div className="text-center">
          <AppLogo size={96} className="mx-auto mb-4 shadow-lg shadow-black/20" />
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">ようこそ！</h1>
          <p className="mt-2 text-sm leading-relaxed text-neutral-500">
            はじめに、あなたのことを教えてください。
          </p>
        </div>
        {features.birthDateGender && (
          <div className="flex items-center gap-2.5 pt-1">
            <span className="h-px flex-1 bg-neutral-300" />
            <span className="rounded-full bg-orange-50 px-3 py-1 text-center text-xs font-bold leading-snug text-orange-700">
              部の保険の手続きに使用します
            </span>
            <span className="h-px flex-1 bg-neutral-300" />
          </div>
        )}
        <div>
          <p className="mb-1 text-xs font-semibold text-neutral-600">{features.birthDateGender ? "お名前（戸籍上のフルネーム・必須）" : "お名前（フルネーム・必須）"}</p>
          <input type="hidden" name="fullName" value={trimmed} />
          <div className="flex gap-2">
            <input
              name="lastName"
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              required
              maxLength={15}
              autoComplete="family-name"
              autoFocus
              placeholder="姓（例: 山田）"
              aria-label="姓"
              className="min-w-0 flex-1 rounded-xl border border-neutral-300 px-3.5 py-3 text-base focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
            />
            <input
              name="firstName"
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              required
              maxLength={15}
              autoComplete="given-name"
              placeholder="名（例: 太郎）"
              aria-label="名"
              className="min-w-0 flex-1 rounded-xl border border-neutral-300 px-3.5 py-3 text-base focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
            />
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-400">
            出欠の一覧などで、この名前がメンバーに表示されます。
          </p>
        </div>
        {features.birthDateGender && (
          <>
          <div>
            <p className="mb-1 text-xs font-semibold text-neutral-600">生年月日（必須）</p>
            <BirthDateSelect />
            {dateError && <p className="mt-1.5 text-xs font-semibold text-red-600">{dateError}</p>}
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold text-neutral-600">性別（必須）</p>
            <GenderSelect />
            <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-400">
              生年月日と性別は、メンバーには表示されません。生年月日を見られるのは一部の管理者、性別は管理者だけです。
            </p>
          </div>
          </>
        )}
        {features.category && (
          <div>
            <p className="mb-1 text-xs font-semibold text-neutral-600">
              区分（必須）
              <span className="ml-1.5 font-normal text-neutral-400">{MEMBER_CATEGORY_AS_OF}時点を選択してください</span>
            </p>
            <MemberCategorySelect />
          </div>
        )}
        {features.roles && (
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
        {features.address && (
          <>
          <div className="flex items-center gap-2.5 pt-1">
            <span className="h-px flex-1 bg-neutral-300" />
            <span className="rounded-full bg-orange-50 px-3 py-1 text-center text-xs font-bold leading-snug text-orange-700">
              練習場所の確保のため、ご協力ください（任意）
            </span>
            <span className="h-px flex-1 bg-neutral-300" />
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold text-neutral-600">お住まい（住民票の住所・市区町村まで）</p>
            <AddressFields />
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold text-neutral-600">勤務地（市区町村まで）</p>
            <AddressFields kind="work" />
            <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-400">
              お住まいと勤務地は、団体登録に使います。メンバーには表示されず、見られるのは管理者だけです。あとからプロフィールでも入力できます。
            </p>
          </div>
          </>
        )}
        <button
          type="button"
          onClick={goToTerms}
          disabled={!nameValid}
          className="w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white disabled:opacity-40"
        >
          次へ
        </button>
      </div>

      {/* ② 利用規約への同意 */}
      <div className={step === "terms" ? "space-y-4" : "hidden"}>
        <div className="text-center">
          <h1 className="text-xl font-bold tracking-tight text-neutral-900">{org.terms.heading}</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">
            {org.terms.summary}を確認し、同意する場合はチェックを付けてください。{org.terms.pdfFile ? "PDFでも確認できます。" : ""}
          </p>
        </div>
        <TermsText scroll />
        <TermsCheckbox checked={agreed} onChange={setAgreed} />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setStep("profile")}
            className="flex-1 rounded-xl border border-neutral-200 bg-white py-3 text-sm font-bold text-neutral-600"
          >
            戻る
          </button>
          <button
            type="button"
            onClick={() => {
              setStep("tour");
              window.scrollTo({ top: 0 });
            }}
            disabled={!agreed}
            className="flex-[2] rounded-xl bg-orange-600 py-3 text-sm font-bold text-white disabled:opacity-40"
          >
            同意して次へ
          </button>
        </div>
      </div>

      {/* ③ 使い方 */}
      {step === "tour" && (
        <div>
          <p className="mb-2 text-center text-xs font-semibold text-neutral-400">
            {trimmed}さん、かんたんな使い方を紹介します
          </p>
          <TutorialSlides
            slides={slides}
            finish={submit(needsApproval ? "登録を完了する" : "はじめる", "flex-1 rounded-xl bg-orange-600 py-3 text-sm font-bold text-white")}
          />
          <div className="mt-3 text-center">
            {submit(
              needsApproval ? "説明をスキップして登録を完了する" : "説明をスキップしてはじめる",
              "text-xs font-semibold text-neutral-400 underline-offset-2 hover:underline"
            )}
          </div>
        </div>
      )}
    </form>
  );
}
