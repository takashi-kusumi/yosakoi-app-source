import { BirthDateSelect } from "@/components/BirthDateSelect";
import { GenderSelect } from "@/components/GenderSelect";
import { ConfirmSubmitButton } from "@/components/ConfirmSubmitButton";
import { Card } from "@/components/ui";
import type { Child } from "@/lib/children";
import { formatBirthDate, GENDER_LABEL } from "@/lib/personalInfo";
import { features } from "@/orgs";

const input =
  "min-w-0 flex-1 rounded-xl border border-neutral-300 px-3 py-2.5 text-base placeholder:text-neutral-300 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100";

/** お子さんの入力欄（姓・名・生年月日・性別・メールアドレス） */
function ChildFields({ child }: { child?: Child }) {
  const [last, first] = (child?.displayName ?? "").split(" ");
  return (
    <div className="space-y-2.5">
      <div>
        <p className="mb-1 text-xs font-semibold text-neutral-600">お名前（本名・必須）</p>
        <div className="flex gap-2">
          <input name="lastName" required maxLength={15} defaultValue={last ?? ""} placeholder="姓（例: 山田）" aria-label="姓" className={input} />
          <input name="firstName" required maxLength={15} defaultValue={first ?? ""} placeholder="名（例: はな）" aria-label="名" className={input} />
        </div>
      </div>
      <div>
        <p className="mb-1 text-xs font-semibold text-neutral-600">生年月日（必須）</p>
        <BirthDateSelect defaultValue={child?.birthDate} />
      </div>
      {features.birthDateGender && (
        <div>
          <p className="mb-1 text-xs font-semibold text-neutral-600">性別（必須）</p>
          <GenderSelect defaultValue={child?.gender} />
        </div>
      )}
      {features.passIssuer && (
      <div>
        <p className="mb-1 text-xs font-semibold text-neutral-600">メールアドレス（練習・イベントに参加する場合は必須）</p>
        <input
          type="email"
          name="email"
          maxLength={254}
          autoComplete="off"
          defaultValue={child?.email ?? ""}
          placeholder="あなたとは別のアドレス"
          className={`${input} w-full`}
        />
        <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">
          会場の入館証の発行に使います。あなたのアドレスとは別のものを入れてください。お祭りだけなら空でも大丈夫です。
        </p>
      </div>
      )}
    </div>
  );
}

/** プロフィールの「家族（お子さん）」。お子さんの登録・変更・削除 */
export function ChildrenCard({ list }: { list: Child[] }) {
  return (
    <Card>
      <p className="text-xs font-semibold text-neutral-600">👪 家族（お子さん）</p>
      <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">
        お子さんと一緒に参加する場合は、ここで登録してください。予定の詳細で「一緒に参加するお子さん」を選べるようになります。{features.birthDateGender
          ? "生年月日・性別は部の保険の手続き（性別は演舞の構成づくりにも）に使い、メンバーには表示されません。"
          : "生年月日は区分の判定にだけ使い、メンバーには表示されません。"}
      </p>

      {list.length > 0 && (
        <ul className="mt-3 divide-y divide-neutral-100 rounded-xl border border-neutral-200">
          {list.map((c) => (
            <li key={c.id} className="px-3 py-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-neutral-800">{c.displayName}</p>
                  <p className="text-[11px] text-neutral-500">
                    {c.birthDate ? formatBirthDate(c.birthDate) : "生年月日 未登録"}
                    {c.gender && ` ・ ${GENDER_LABEL[c.gender]}`}
                  </p>
                  <p className="truncate text-[11px] text-neutral-400">
                    {!features.passIssuer ? null : c.email ? `✉ ${c.email}` : <span className="text-amber-700">メールアドレス未登録（お祭りのみ参加できます）</span>}
                  </p>
                </div>
              </div>
              <details className="mt-1.5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="cursor-pointer list-none text-[11px] font-semibold text-neutral-400">変更・削除 ▾</summary>
                <form action="/api/me/children" method="POST" className="mt-2 space-y-2.5">
                  <input type="hidden" name="action" value="update" />
                  <input type="hidden" name="childId" value={c.id} />
                  <ChildFields child={c} />
                  <button type="submit" className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-bold text-white">
                    変更を保存する
                  </button>
                </form>
                <form action="/api/me/children" method="POST" className="mt-2">
                  <input type="hidden" name="action" value="delete" />
                  <input type="hidden" name="childId" value={c.id} />
                  <ConfirmSubmitButton
                    message={`${c.displayName}さんの登録を削除しますか？\n出欠の記録も消えます。`}
                    className="w-full rounded-xl border border-red-200 py-2 text-xs font-semibold text-red-600"
                  >
                    {c.displayName}さんの登録を削除する
                  </ConfirmSubmitButton>
                </form>
              </details>
            </li>
          ))}
        </ul>
      )}

      <details className="mt-3 [&_summary::-webkit-details-marker]:hidden">
        <summary className="cursor-pointer list-none rounded-xl border border-dashed border-neutral-300 py-2.5 text-center text-sm font-semibold text-neutral-600">
          ＋ お子さんを登録する
        </summary>
        <form action="/api/me/children" method="POST" className="mt-3 space-y-2.5">
          <input type="hidden" name="action" value="add" />
          <ChildFields />
          <button type="submit" className="w-full rounded-xl bg-orange-600 py-2.5 text-sm font-bold text-white">
            登録する
          </button>
        </form>
      </details>
    </Card>
  );
}
