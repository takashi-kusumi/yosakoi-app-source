import Link from "next/link";
import { features } from "@/orgs";
import { PLANNED_ROLE_YEAR, plannedRoleLabel } from "@/lib/plannedRole";
import { getAllMembers } from "@/lib/queries";
import { getCurrentMember } from "@/lib/auth";
import { FlashMessage } from "@/components/FlashMessage";
import { Avatar } from "@/components/Avatar";
import { isMasterAdmin } from "@/lib/master";
import { ConfirmSubmitButton } from "@/components/ConfirmSubmitButton";
import { getChildrenByParents } from "@/lib/children";
import { countIncompleteMembers } from "@/lib/registrationStatus";
import { listPendingMembers, listUnfinishedSignups } from "@/lib/approval";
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
  searchParams: Promise<{ ok?: string; error?: string; open?: string }>;
}) {
  const { ok, error, open } = await searchParams;
  const [allMembers, me, pending, unfinished] = await Promise.all([
    getAllMembers(),
    getCurrentMember(),
    listPendingMembers(),
    listUnfinishedSignups(),
  ]);
  // 承認待ちの人は、上の「承認待ち」にだけ出す（お断りした人は、利用停止中として下の一覧に出る）
  const memberList = allMembers.filter((m) => m.isApproved || !m.isActive);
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
  const holds = (m: (typeof memberList)[number]) =>
    features.birthDateGender && (m.id === me?.id ? viewer : m.canViewPersonalInfo && m.role === "ADMIN");

  const btn = "rounded-lg border border-neutral-200 px-2.5 py-1.5 text-[11px] font-semibold text-neutral-600 hover:bg-neutral-50";
  const incomplete = await countIncompleteMembers();

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <Link href="/admin" className="text-sm font-semibold text-neutral-500">
        ‹ 管理
      </Link>
      <div>
        <h1 className="text-xl font-bold tracking-tight text-neutral-900">メンバー管理</h1>
        <p className="mt-1 text-xs text-neutral-400">
          初回登録を終えた人は、承認するとここに追加されます（{memberList.length}人）。利用停止にした人はログインできなくなります。
        </p>
      </div>

      {pending.length > 0 && (
        <section id="pending" className="space-y-2.5 rounded-2xl border border-amber-300 bg-amber-50/70 px-4 py-3.5">
          <div>
            <p className="text-sm font-bold text-amber-900">⏳ 承認待ち（{pending.length}人）</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-amber-800/80">
              初回登録を終えた人です。部員だと確認できたら「承認する」を押してください。承認するまで、予定・名簿・自己紹介などは見られません。部員でない人は「お断り」を押してください（利用停止になります）。
            </p>
          </div>
          <ul className="space-y-2">
            {pending.map((p) => (
              <li key={p.id} className="rounded-xl border border-amber-200 bg-white px-3 py-3">
                <div className="flex items-start gap-3">
                  {p.introPhotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.introPhotoUrl} alt="" className="h-16 w-12 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <Avatar name={p.displayName} pictureUrl={p.pictureUrl} size={40} />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-neutral-800">{p.displayName}</p>
                    {p.googleEmail && <p className="break-all text-[11px] text-neutral-500">✉ {p.googleEmail}</p>}
                    <p className="mt-0.5 text-[11px] text-neutral-500">
                      自己紹介:{" "}
                      {p.nickname ? (
                        <Link href={`/members/${p.id}`} className="font-semibold text-sky-700 underline underline-offset-2">
                          {p.nickname}
                        </Link>
                      ) : (
                        <span className="text-neutral-400">まだ書いていません</span>
                      )}
                    </p>
                    {p.onboardedAt && <p className="text-[11px] text-neutral-400">登録した日: {shortDate(p.onboardedAt)}</p>}
                  </div>
                </div>
                <div className="mt-2.5 grid grid-cols-[1fr_auto] gap-2">
                  <form action={`/api/admin/members/${p.id}`} method="POST">
                    <input type="hidden" name="action" value="approve" />
                    <ConfirmSubmitButton
                      message={`${p.displayName}さんを承認しますか？\n承認すると、予定・名簿・自己紹介などが見られるようになります。`}
                      className="w-full rounded-lg bg-orange-600 py-2 text-sm font-bold text-white"
                    >
                      承認する
                    </ConfirmSubmitButton>
                  </form>
                  <form action={`/api/admin/members/${p.id}`} method="POST">
                    <input type="hidden" name="action" value="decline" />
                    <ConfirmSubmitButton
                      message={`${p.displayName}さんをお断りしますか？\n利用停止になり、アプリを使えなくなります（まちがえたときは、下の一覧の「承認待ちに戻す」で戻せます）。`}
                      className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-semibold text-neutral-600"
                    >
                      お断り
                    </ConfirmSubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {unfinished.length > 0 && (
        <section className="rounded-2xl border border-neutral-200 bg-white px-4 py-3.5 shadow-sm">
          <p className="text-sm font-bold text-neutral-800">✏️ 登録の途中（{unfinished.length}人）</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">
            Googleでログインしましたが、初回登録がまだ終わっていない人です。登録が終わると、承認待ちに出ます。
          </p>
          <ul className="mt-2 divide-y divide-neutral-100">
            {unfinished.map((u) => (
              <li key={u.id} className="py-2 last:pb-0">
                <p className="truncate text-sm font-semibold text-neutral-700">{u.displayName}</p>
                {u.googleEmail && <p className="break-all text-[11px] text-neutral-500">✉ {u.googleEmail}</p>}
                <p className="text-[11px] text-neutral-400">ログインした日: {shortDate(u.createdAt)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link
        href="/admin/members/status"
        className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white px-4 py-3.5 shadow-sm"
      >
        <span>
          <span className="block text-sm font-bold text-neutral-800">📋 登録状況を確認</span>
          <span className={`mt-0.5 block text-[11px] ${incomplete > 0 ? "text-amber-700" : "text-neutral-500"}`}>
            {incomplete > 0 ? `未登録の項目がある人が${incomplete}人います（規約の同意${features.birthDateGender ? "・生年月日" : ""}${features.roles ? "・主な役割" : ""}など）` : "全員の登録がそろっています"}
          </span>
        </span>
        <span className="text-neutral-300">›</span>
      </Link>

      {features.address && (
      <section className="rounded-2xl border border-neutral-200 bg-white px-4 py-3.5 shadow-sm">
        <p className="text-sm font-bold text-neutral-800">🏫 団体登録用の名簿</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">
          練習場所（公共施設）の団体登録に使う、住所・勤務地の市区町村別の人数を画面で見られます。元データ（姓・名・自己紹介の名前・住所・勤務地）はCSVでダウンロードできます。
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <Link href="/admin/members/roster" className="rounded-lg bg-neutral-900 py-2 text-center text-sm font-bold text-white">
            人数の集計を見る
          </Link>
          <form action="/api/admin/members/roster" method="GET" className="contents">
            <button type="submit" className="rounded-lg border border-neutral-300 bg-white py-2 text-center text-sm font-bold text-neutral-800">
              CSVをダウンロード
            </button>
          </form>
        </div>
      </section>
      )}

      {viewer && (
        <section className="rounded-2xl border border-orange-200 bg-orange-50/60 px-4 py-3.5">
          <p className="text-sm font-bold text-neutral-800">🔒 保険用の名簿</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">
            あなたは生年月日の閲覧権限を持っています。姓・名・自己紹介の名前・生年月日・年齢・性別の一覧をCSVでダウンロードできます。取り扱いに注意してください。
          </p>
          <form action="/api/admin/members/export" method="GET" className="mt-2.5">
            <button type="submit" className="w-full rounded-lg bg-neutral-900 py-2 text-sm font-bold text-white">
              保険用の名簿をダウンロード
            </button>
          </form>
        </section>
      )}

      <p className="text-[11px] text-neutral-400">名前を押すと、メールアドレスなどの登録内容と操作ボタンが開きます。お子さんは親の下に表示されます。</p>
      <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {memberList.map((m) => {
          const agreedAt = agreements.get(m.id);
          const info = privateInfos.get(m.id);
          const addr = addresses.get(m.id);
          const kids = (childrenByParent.get(m.id) ?? []).filter((c) => c.isActive);
          return (
            <li key={m.id} id={`m-${m.id}`} className={m.isActive ? "" : "bg-neutral-50"}>
              <details open={open === m.id} className="group [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5">
                  <Avatar name={m.displayName} pictureUrl={m.pictureUrl} size={32} />
                  <p className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 text-sm font-semibold text-neutral-800">
                    <span className="truncate">{m.shownName}</span>
                    {m.role === "ADMIN" && (
                      <span className="rounded-full bg-orange-50 px-1.5 py-0.5 text-[10px] font-bold text-orange-700">管理者</span>
                    )}
                    {holds(m) && (
                      <span className="rounded-full bg-violet-50 px-1.5 py-0.5 text-[10px] font-bold text-violet-700">🔒 生年月日閲覧</span>
                    )}
                    {features.passIssuer && m.canIssuePass && (
                      <span className="rounded-full bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">🎫 入館証担当</span>
                    )}
                    {features.fees && m.isTreasurer && (
                      <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">会計担当</span>
                    )}
                    {!m.isActive && (
                      <span className="rounded-full bg-neutral-200 px-1.5 py-0.5 text-[10px] font-bold text-neutral-500">
                        {m.isApproved ? "利用停止中" : "お断り済み"}
                      </span>
                    )}
                  </p>
                  <span className="shrink-0 text-xs text-neutral-300 transition-transform group-open:rotate-180">▾</span>
                </summary>
                <div className="space-y-1 pb-3 pl-[60px] pr-4">
                  {m.googleEmail && <p className="break-all text-[11px] text-neutral-500">✉ {m.googleEmail}</p>}
                  {viewer && (
                    <p className="text-[11px] text-neutral-500">
                      生年月日: {info ? formatBirthDate(info.birthDate) : <span className="text-amber-700">未登録</span>}
                      {" ・ "}性別: {info?.gender ? GENDER_LABEL[info.gender] : <span className="text-amber-700">未登録</span>}
                    </p>
                  )}
                  {features.roles && (
                    <p className="text-[11px] text-neutral-500">
                      {PLANNED_ROLE_YEAR}の主な役割: {plannedRoleLabel(m.plannedRole) ?? <span className="text-neutral-400">未回答</span>}
                    </p>
                  )}
                  {features.address && (
                  <p className="text-[11px] text-neutral-500">
                    住民票の住所:{" "}
                    {addr?.home ? `${addr.home.prefecture} ${addr.home.city}` : <span className="text-amber-700">未登録</span>}
                    {" ・ "}勤務地:{" "}
                    {addr?.work ? `${addr.work.prefecture} ${addr.work.city}` : <span className="text-amber-700">未登録</span>}
                  </p>
                  )}
                  <p className="text-[11px] text-neutral-500">
                    利用規約: {agreedAt ? `${shortDate(agreedAt)} 同意` : <span className="text-amber-700">未同意</span>}
                  </p>
                  {kids.map((c) => (
                    <p key={c.id} className="text-[11px] text-neutral-600">
                      👪 {c.displayName}
                      {viewer && c.birthDate && `（${formatBirthDate(c.birthDate)}${c.gender ? `・${GENDER_LABEL[c.gender]}` : ""}）`}
                      {c.email ? ` ✉ ${c.email}` : ""}
                    </p>
                  ))}
                  {m.id !== me?.id && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <form action={`/api/admin/members/${m.id}`} method="POST">
                        <input type="hidden" name="action" value="toggleRole" />
                        <button type="submit" className={btn}>
                          {m.role === "ADMIN" ? "一般にする" : "管理者にする"}
                        </button>
                      </form>
                      <form action={`/api/admin/members/${m.id}`} method="POST">
                        <input type="hidden" name="action" value="toggleActive" />
                        <button type="submit" className={btn}>
                          {m.isActive ? "利用停止" : m.isApproved ? "利用再開" : "承認待ちに戻す"}
                        </button>
                      </form>
                      {viewer && m.role === "ADMIN" && m.isActive && (
                        <form action={`/api/admin/members/${m.id}`} method="POST">
                          <input type="hidden" name="action" value="togglePersonalInfo" />
                          <button type="submit" className={btn}>
                            {m.canViewPersonalInfo ? "閲覧権限を外す" : "生年月日の閲覧を許可"}
                          </button>
                        </form>
                      )}
                      {features.passIssuer && master && m.isActive && (
                        <form action={`/api/admin/members/${m.id}`} method="POST">
                          <input type="hidden" name="action" value="togglePassIssuer" />
                          <button type="submit" className={btn}>
                            {m.canIssuePass ? "入館証担当を外す" : "入館証発行担当にする"}
                          </button>
                        </form>
                      )}
                      {features.fees && master && m.isActive && (
                        <form action={`/api/admin/members/${m.id}`} method="POST">
                          <input type="hidden" name="action" value="toggleTreasurer" />
                          <button type="submit" className={btn}>
                            {m.isTreasurer ? "会計担当を外す" : "会計担当にする"}
                          </button>
                        </form>
                      )}
                      {master && (m.isActive || m.googleEmail) && (
                        <form action={`/api/admin/members/${m.id}`} method="POST">
                          <input type="hidden" name="action" value="withdraw" />
                          <ConfirmSubmitButton
                            message={`${m.shownName}さんの退部処理をしますか？\n生年月日・性別・お住まい・勤務地・メールアドレスを削除し、ログインできなくします（名前と過去の出欠は残ります）。登録しているお子さんの情報も削除します。`}
                            className={`${btn} text-amber-700`}
                          >
                            退部処理
                          </ConfirmSubmitButton>
                        </form>
                      )}
                      {master && (
                        <form action={`/api/admin/members/${m.id}`} method="POST">
                          <input type="hidden" name="action" value="purge" />
                          <ConfirmSubmitButton
                            message={`${m.shownName}さんを完全に削除しますか？\n出欠の記録や登録しているお子さんも含めてすべて消え、元に戻せません。`}
                            className={`${btn} text-red-600`}
                          >
                            完全に削除
                          </ConfirmSubmitButton>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </details>
              {kids.length > 0 && (
                <ul className="-mt-1 space-y-1 pb-2.5 pl-[60px] pr-4">
                  {kids.map((c) => (
                    <li key={c.id} className="flex items-center gap-1.5 text-[13px] text-neutral-700">
                      <span className="text-neutral-300">└</span>
                      <span className="truncate">{c.displayName}</span>
                      <span className="shrink-0 rounded-full bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">子ども</span>
                    </li>
                  ))}
                </ul>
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
