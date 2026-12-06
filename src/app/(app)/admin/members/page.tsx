import Link from "next/link";
import { getAllMembers } from "@/lib/queries";
import { getCurrentMember } from "@/lib/auth";
import { FlashMessage } from "@/components/FlashMessage";
import { Avatar } from "@/components/Avatar";
import { isMasterAdmin } from "@/lib/master";
import { ConfirmSubmitButton } from "@/components/ConfirmSubmitButton";
import { getChildrenByParents } from "@/lib/children";
import { childCategoryFromBirthDate, MEMBER_CATEGORIES, MEMBER_CATEGORY_AS_OF, memberCategoryLabel } from "@/lib/memberCategory";
import {
  canViewPersonalInfo,
  formatBirthDate,
  GENDER_LABEL,
  getAddresses,
  getPrivateInfos,
  type PrivateInfo,
  getCurrentTermsAgreements,
} from "@/lib/personalInfo";

const shortDate = (d: Date) =>
  new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "numeric", day: "numeric" }).format(d);

export default async function AdminMembersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { ok, error } = await searchParams;
  const [memberList, me] = await Promise.all([getAllMembers(), getCurrentMember()]);
  const ids = memberList.map((m) => m.id);
  // 生年月日は、閲覧権限を持つ管理者のときだけ読み込む
  const viewer = await canViewPersonalInfo(me);
  // 退部処理・完全削除のボタンは、マスター管理者にだけ表示する
  const master = await isMasterAdmin(me);
  // 住まい・勤務地（市区町村）は管理者全員が見られる
  const [agreements, privateInfos, addresses, childrenByParent] = await Promise.all([
    getCurrentTermsAgreements(ids),
    viewer ? getPrivateInfos(ids) : Promise.resolve(new Map<string, PrivateInfo>()),
    getAddresses(ids),
    getChildrenByParents(ids),
  ]);
  // 権限を自動で付けた直後でも正しく表示されるよう、自分の行は viewer の結果を使う
  const holds = (m: (typeof memberList)[number]) => (m.id === me?.id ? viewer : m.canViewPersonalInfo && m.role === "ADMIN");

  const btn = "rounded-lg border border-neutral-200 px-2.5 py-1.5 text-[11px] font-semibold text-neutral-600 hover:bg-neutral-50";
  const notAgreed = memberList.filter((m) => m.isActive && m.onboardedAt && !agreements.has(m.id)).length;
  const noCategory = memberList.filter((m) => m.isActive && !m.memberCategory).length;

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <Link href="/admin" className="text-sm font-semibold text-neutral-500">
        ‹ 管理
      </Link>
      <div>
        <h1 className="text-xl font-bold tracking-tight text-neutral-900">メンバー管理</h1>
        <p className="mt-1 text-xs text-neutral-400">
          Googleでログインした人が自動で追加されます（{memberList.length}人）。利用停止にした人はログインできなくなります。
        </p>
        {noCategory > 0 && (
          <p className="mt-1 text-xs text-amber-700">
            区分が未登録の人が{noCategory}人います。各メンバーの「区分」で選んで保存してください（{MEMBER_CATEGORY_AS_OF}時点）。
          </p>
        )}
        {notAgreed > 0 && (
          <p className="mt-1 text-xs text-neutral-400">
            利用規約に未同意の人が{notAgreed}人います（次にアプリを開いたときに同意画面が出ます）。
          </p>
        )}
      </div>

      <section className="rounded-2xl border border-neutral-200 bg-white px-4 py-3.5 shadow-sm">
        <p className="text-sm font-bold text-neutral-800">🏫 団体登録用の名簿</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">
          練習場所（公共施設）の団体登録に使う、氏名・住民票の住所・勤務地（都道府県・市区町村）の一覧をCSVでダウンロードできます。
        </p>
        <form action="/api/admin/members/roster" method="GET" className="mt-2.5">
          <button type="submit" className="w-full rounded-lg border border-neutral-300 bg-white py-2 text-sm font-bold text-neutral-800">
            団体登録用の名簿をダウンロード
          </button>
        </form>
      </section>

      {viewer && (
        <section className="rounded-2xl border border-orange-200 bg-orange-50/60 px-4 py-3.5">
          <p className="text-sm font-bold text-neutral-800">🔒 保険用の名簿</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">
            あなたは生年月日の閲覧権限を持っています。氏名・生年月日・年齢・性別の一覧をCSVでダウンロードできます。取り扱いに注意してください。
          </p>
          <form action="/api/admin/members/export" method="GET" className="mt-2.5">
            <button type="submit" className="w-full rounded-lg bg-neutral-900 py-2 text-sm font-bold text-white">
              保険用の名簿をダウンロード
            </button>
          </form>
        </section>
      )}

      <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {memberList.map((m) => {
          const agreedAt = agreements.get(m.id);
          const info = privateInfos.get(m.id);
          const addr = addresses.get(m.id);
          return (
            <li key={m.id} id={`m-${m.id}`} className={`flex items-center gap-3 px-4 py-3 ${m.isActive ? "" : "bg-neutral-50"}`}>
              <Avatar name={m.displayName} pictureUrl={m.pictureUrl} size={36} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-neutral-800">
                  <span className="truncate">{m.displayName}</span>
                  {m.role === "ADMIN" && (
                    <span className="rounded-full bg-orange-50 px-1.5 py-0.5 text-[10px] font-bold text-orange-700">
                      管理者
                    </span>
                  )}
                  {holds(m) && (
                    <span className="rounded-full bg-violet-50 px-1.5 py-0.5 text-[10px] font-bold text-violet-700">
                      🔒 生年月日閲覧
                    </span>
                  )}
                  {!m.isActive && (
                    <span className="rounded-full bg-neutral-200 px-1.5 py-0.5 text-[10px] font-bold text-neutral-500">
                      利用停止中
                    </span>
                  )}
                </p>
                {m.googleEmail && <p className="truncate text-[11px] text-neutral-400">{m.googleEmail}</p>}
                <form action={`/api/admin/members/${m.id}`} method="POST" className="mt-0.5 flex items-center gap-1.5">
                  <input type="hidden" name="action" value="setCategory" />
                  <span className="shrink-0 text-[11px] text-neutral-500">区分:</span>
                  <select
                    name="memberCategory"
                    defaultValue={m.memberCategory ?? ""}
                    required
                    className={`min-w-0 rounded-md border px-1.5 py-0.5 text-[11px] ${
                      m.memberCategory ? "border-neutral-200 text-neutral-700" : "border-amber-300 bg-amber-50 text-amber-800"
                    }`}
                  >
                    <option value="" disabled>
                      未登録
                    </option>
                    {MEMBER_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="shrink-0 rounded-md border border-neutral-200 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-600">
                    保存
                  </button>
                </form>
                {viewer && (
                  <p className="text-[11px] text-neutral-500">
                    生年月日: {info ? formatBirthDate(info.birthDate) : <span className="text-amber-700">未登録</span>}
                    {" ・ "}性別: {info?.gender ? GENDER_LABEL[info.gender] : <span className="text-amber-700">未登録</span>}
                  </p>
                )}
                <p className="text-[11px] text-neutral-500">
                  住民票の住所:{" "}
                  {addr?.home ? `${addr.home.prefecture} ${addr.home.city}` : <span className="text-amber-700">未登録</span>}
                  {" ・ "}勤務地:{" "}
                  {addr?.work ? `${addr.work.prefecture} ${addr.work.city}` : <span className="text-amber-700">未登録</span>}
                </p>
                <p className="text-[11px] text-neutral-400">
                  利用規約: {agreedAt ? `${shortDate(agreedAt)} 同意` : <span className="text-amber-700">未同意</span>}
                </p>
                {(childrenByParent.get(m.id) ?? [])
                  .filter((c) => c.isActive)
                  .map((c) => (
                    <p key={c.id} className="mt-0.5 text-[11px] text-neutral-600">
                      👪 {c.displayName}
                      {`［${memberCategoryLabel(childCategoryFromBirthDate(c.birthDate)) ?? "区分は要確認"}］`}
                      {viewer && c.birthDate && `（${formatBirthDate(c.birthDate)}${c.gender ? `・${GENDER_LABEL[c.gender]}` : ""}）`}
                      {c.email ? ` ✉ ${c.email}` : ""}
                    </p>
                  ))}
              </div>
              {m.id !== me?.id && (
                <div className="flex shrink-0 flex-col gap-1">
                  <form action={`/api/admin/members/${m.id}`} method="POST">
                    <input type="hidden" name="action" value="toggleRole" />
                    <button type="submit" className={`${btn} w-full`}>
                      {m.role === "ADMIN" ? "一般にする" : "管理者にする"}
                    </button>
                  </form>
                  <form action={`/api/admin/members/${m.id}`} method="POST">
                    <input type="hidden" name="action" value="toggleActive" />
                    <button type="submit" className={`${btn} w-full`}>
                      {m.isActive ? "利用停止" : "利用再開"}
                    </button>
                  </form>
                  {viewer && m.role === "ADMIN" && m.isActive && (
                    <form action={`/api/admin/members/${m.id}`} method="POST">
                      <input type="hidden" name="action" value="togglePersonalInfo" />
                      <button type="submit" className={`${btn} w-full`}>
                        {m.canViewPersonalInfo ? "閲覧権限を外す" : "生年月日の閲覧を許可"}
                      </button>
                    </form>
                  )}
                  {master && (
                    <details className="text-right [&_summary::-webkit-details-marker]:hidden">
                      <summary className="cursor-pointer list-none px-1 py-0.5 text-[11px] font-semibold text-neutral-400">
                        その他 ▾
                      </summary>
                      <div className="mt-1 flex flex-col gap-1">
                        {(m.isActive || m.googleEmail) && (
                          <form action={`/api/admin/members/${m.id}`} method="POST">
                            <input type="hidden" name="action" value="withdraw" />
                            <ConfirmSubmitButton
                              message={`${m.displayName}さんの退部処理をしますか？\n生年月日・性別・お住まい・勤務地・メールアドレスを削除し、ログインできなくします（名前と過去の出欠は残ります）。登録しているお子さんの情報も削除します。`}
                              className={`${btn} w-full text-amber-700`}
                            >
                              退部処理
                            </ConfirmSubmitButton>
                          </form>
                        )}
                        <form action={`/api/admin/members/${m.id}`} method="POST">
                          <input type="hidden" name="action" value="purge" />
                          <ConfirmSubmitButton
                            message={`${m.displayName}さんを完全に削除しますか？\n出欠の記録や登録しているお子さんも含めてすべて消え、元に戻せません。`}
                            className={`${btn} w-full text-red-600`}
                          >
                            完全に削除
                          </ConfirmSubmitButton>
                        </form>
                      </div>
                    </details>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {viewer && (
        <p className="text-[11px] leading-relaxed text-neutral-400">
          生年月日の閲覧を許可できるのは管理者だけです。「一般にする」「利用停止」にすると、閲覧権限も外れます。
        </p>
      )}
    </div>
  );
}
