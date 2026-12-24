import Link from "next/link";
import { getCurrentMember } from "@/lib/auth";
import { FlashMessage } from "@/components/FlashMessage";
import { Avatar } from "@/components/Avatar";
import { Card, PageTitle } from "@/components/ui";
import { BirthDateSelect } from "@/components/BirthDateSelect";
import { GenderSelect } from "@/components/GenderSelect";
import { formatBirthDate, getCurrentTermsAgreement, getPrivateInfo } from "@/lib/personalInfo";
import { AddressFields } from "@/components/AddressFields";
import { ChildrenCard } from "@/components/ChildrenCard";
import { MemberCategorySelect } from "@/components/MemberCategorySelect";
import { MEMBER_CATEGORY_AS_OF, memberCategoryLabel } from "@/lib/memberCategory";
import { PlannedRoleSelect } from "@/components/PlannedRoleSelect";
import { PLANNED_ROLE_YEAR, plannedRoleLabel } from "@/lib/plannedRole";
import { PushSettingsCard } from "@/components/PushSettingsCard";
import { pushPublicKey } from "@/lib/pushMessages";
import { getChildren } from "@/lib/children";
import { features, org } from "@/orgs";
import { splitFullName } from "@/lib/profile";

const nameInput =
  "min-w-0 flex-1 rounded-xl border border-neutral-300 px-3 py-2.5 text-sm placeholder:text-neutral-300 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { ok, error } = await searchParams;
  const member = await getCurrentMember();
  if (!member) return null;
  const pushKey = pushPublicKey();
  const [info, agreedAt, children] = await Promise.all([
    getPrivateInfo(member.id),
    getCurrentTermsAgreement(member.id),
    getChildren(member.id),
  ]);
  const birthDate = info?.birthDate ?? null;
  // 名前は姓と名の欄に分けて出す（スペースの無い古い名前は、全体を姓の欄に入れる）
  const nameParts = splitFullName(member.displayName);

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <PageTitle>プロフィール</PageTitle>

      <Card>
        <div className="flex items-center gap-3">
          <Avatar name={member.displayName} pictureUrl={member.pictureUrl} size={48} />
          <div className="min-w-0">
            <p className="truncate text-base font-bold text-neutral-900">{member.displayName}</p>
            {member.googleEmail && <p className="truncate text-xs text-neutral-400">{member.googleEmail}</p>}
            {member.role === "ADMIN" && <p className="text-xs font-semibold text-orange-600">管理者</p>}
          </div>
        </div>

        <form action="/api/me" method="POST" className="mt-5 space-y-2">
          <input type="hidden" name="action" value="updateName" />
          <p className="text-xs font-semibold text-neutral-600">フルネーム（本名）</p>
          <p className="text-[11px] leading-relaxed text-neutral-400">
            {features.birthDateGender
              ? "部の保険の手続きに使うため、本名の姓と名を入力してください（例: 山田 太郎）。"
              : "出欠の一覧などに表示されます。姓と名を入力してください（例: 山田 太郎）。"}
          </p>
          <div className="flex gap-2">
            <input
              name="lastName"
              required
              maxLength={15}
              autoComplete="family-name"
              defaultValue={nameParts.last}
              placeholder="姓（例: 山田）"
              aria-label="姓"
              className={nameInput}
            />
            <input
              name="firstName"
              required
              maxLength={15}
              autoComplete="given-name"
              defaultValue={nameParts.first}
              placeholder="名（例: 太郎）"
              aria-label="名"
              className={nameInput}
            />
          </div>
          {!nameParts.first && (
            <p className="text-[11px] font-semibold text-amber-700">姓と名を分けて入力し直して、「名前を変更する」を押してください。</p>
          )}
          <button type="submit" className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-bold text-white">
            名前を変更する
          </button>
        </form>
      </Card>

      {features.category && (
        <Card>
          <form action="/api/me" method="POST" className="space-y-2">
            <input type="hidden" name="action" value="updateCategory" />
            <p className="text-xs font-semibold text-neutral-600">
              区分
              {memberCategoryLabel(member.memberCategory) ? (
                <span className="ml-1.5 font-normal text-neutral-400">{memberCategoryLabel(member.memberCategory)}</span>
              ) : (
                <span className="ml-1.5 font-normal text-amber-700">未登録</span>
              )}
            </p>
            <MemberCategorySelect defaultValue={member.memberCategory} />
            <p className="text-[11px] leading-relaxed text-neutral-400">
              {MEMBER_CATEGORY_AS_OF}時点を選択してください。卒業や転職などで変わったら、ここで変更してください。
            </p>
            <button type="submit" className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-bold text-white">
              区分を変更する
            </button>
          </form>
        </Card>
      )}

      {features.roles && (
        <Card>
          <form action="/api/me" method="POST" className="space-y-2">
            <input type="hidden" name="action" value="updatePlannedRole" />
            <p className="text-xs font-semibold text-neutral-600">
              {PLANNED_ROLE_YEAR}の主な役割
              {plannedRoleLabel(member.plannedRole) ? (
                <span className="ml-1.5 font-normal text-neutral-400">{plannedRoleLabel(member.plannedRole)}</span>
              ) : (
                <span className="ml-1.5 font-normal text-amber-700">未回答</span>
              )}
            </p>
            <PlannedRoleSelect defaultValue={member.plannedRole} />
            <p className="text-[11px] leading-relaxed text-neutral-400">
              {PLANNED_ROLE_YEAR}に予定している、主に希望する役割です。メンバーには表示されず、見られるのは管理者だけです。お祭りごとの役割は、予定の回答で選んでください（ここを変えても、回答済みの役割は変わりません）。
            </p>
            <button type="submit" className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-bold text-white">
              主な役割を変更する
            </button>
          </form>
        </Card>
      )}

      {features.birthDateGender && (
        <Card>
          <form action="/api/me" method="POST" className="space-y-2">
            <input type="hidden" name="action" value="updatePrivateInfo" />
            <p className="text-xs font-semibold text-neutral-600">
              生年月日{birthDate && <span className="ml-1.5 font-normal text-neutral-400">{formatBirthDate(birthDate)}</span>}
            </p>
            <BirthDateSelect defaultValue={birthDate} />
            <p className="pt-1 text-xs font-semibold text-neutral-600">性別</p>
            <GenderSelect defaultValue={info?.gender} />
            <p className="text-[11px] leading-relaxed text-neutral-400">
              部の保険の加入手続きに使います。メンバーには表示されず、見られるのは一部の管理者だけです。
            </p>
            <button type="submit" className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-bold text-white">
              生年月日・性別を変更する
            </button>
          </form>
        </Card>
      )}

      {features.address && (
        <Card>
          <form action="/api/me" method="POST" className="space-y-2">
            <input type="hidden" name="action" value="updateAddress" />
            <p className="text-xs font-semibold text-neutral-600">
              お住まい（住民票の住所・市区町村まで）
              {info?.prefecture && info?.city && (
                <span className="ml-1.5 font-normal text-neutral-400">
                  {info.prefecture} {info.city}
                </span>
              )}
            </p>
            <AddressFields defaultPrefecture={info?.prefecture} defaultCity={info?.city} />
            <p className="pt-2 text-xs font-semibold text-neutral-600">
              勤務地（市区町村まで）
              {info?.workPrefecture && info?.workCity && (
                <span className="ml-1.5 font-normal text-neutral-400">
                  {info.workPrefecture} {info.workCity}
                </span>
              )}
            </p>
            <AddressFields kind="work" defaultPrefecture={info?.workPrefecture} defaultCity={info?.workCity} />
            <p className="text-[11px] leading-relaxed text-neutral-400">
              練習場所（公共施設）の確保のため、ご協力ください（団体登録に使います）。メンバーには表示されず、見られるのは管理者だけです。
            </p>
            <button type="submit" className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-bold text-white">
              お住まい・勤務地を保存する
            </button>
          </form>
        </Card>
      )}

      {features.children && <ChildrenCard list={children} />}

      {pushKey && <PushSettingsCard publicKey={pushKey} variant="card" isAdmin={member.role === "ADMIN"} />}

      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <Link href="/terms" className="flex items-center justify-between px-4 py-3.5 text-sm font-semibold text-neutral-700">
          <span>
            📄 {org.terms.heading}
            {agreedAt && (
              <span className="ml-2 text-[11px] font-normal text-neutral-400">
                {new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", dateStyle: "medium" }).format(agreedAt)}に同意済み
              </span>
            )}
          </span>
          <span className="text-neutral-300">›</span>
        </Link>
        <Link href="/me/intro" className="flex items-center justify-between border-t border-neutral-100 px-4 py-3.5 text-sm font-semibold text-neutral-700">
          📝 自己紹介（メンバー紹介）
          <span className="text-neutral-300">›</span>
        </Link>
        <Link href="/help" className="flex items-center justify-between border-t border-neutral-100 px-4 py-3.5 text-sm font-semibold text-neutral-700">
          📖 使い方を見る
          <span className="text-neutral-300">›</span>
        </Link>
        <form action="/api/auth/logout" method="POST" className="border-t border-neutral-100">
          <button type="submit" className="w-full px-4 py-3.5 text-left text-sm font-semibold text-red-500">
            ログアウト
          </button>
        </form>
      </div>
    </div>
  );
}
