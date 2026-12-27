import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, isNull, notInArray } from "drizzle-orm";
import { shownNameSql } from "@/lib/memberName";
import { db } from "@/db";
import { feeCharges, feeItems, members } from "@/db/schema";
import { FlashMessage } from "@/components/FlashMessage";
import { ConfirmSubmitButton } from "@/components/ConfirmSubmitButton";
import { ShareTextCard } from "@/components/ShareTextCard";
import { BackLink, EmptyState } from "@/components/ui";
import { lodgingSurveyStatus, pendingCandidates } from "@/lib/fees";
import { FEE_METHODS, FEE_STATUS_LABELS, feeKindLabel, feeMethodLabel, yen } from "@/lib/feeRules";
import { namesLine } from "@/lib/shareText";
import { getAppUrl } from "@/lib/serverAppUrl";
import { eventDateBlock } from "@/lib/labels";

const btn = "rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-neutral-700";

const dateShort = (d: Date | null) => {
  const p = eventDateBlock(d);
  return p ? `${p.month}/${p.day}` : "";
};

export default async function FeeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string; view?: string }>;
}) {
  const { id } = await params;
  const { ok, error, view } = await searchParams;
  const [charge] = await db.select().from(feeCharges).where(eq(feeCharges.id, id)).limit(1);
  if (!charge) notFound();

  const itemRows = await db
    .select({ item: feeItems, name: shownNameSql, active: members.isActive })
    .from(feeItems)
    .innerJoin(members, eq(members.id, feeItems.memberId))
    .where(eq(feeItems.chargeId, id))
    .orderBy(asc(members.displayName));

  const live = itemRows.filter((r) => r.item.status !== "EXCLUDED");
  const excluded = itemRows.filter((r) => r.item.status === "EXCLUDED");
  const counted = live.filter((r) => r.item.status === "PAID" || r.item.status === "UNPAID");
  const paid = counted.filter((r) => r.item.status === "PAID");
  const unpaid = counted.filter((r) => r.item.status === "UNPAID");
  const paidSum = paid.reduce((a, r) => a + r.item.amount, 0);
  const waiting = unpaid.filter((r) => r.item.reportedAt);
  const unpaidSum = unpaid.reduce((a, r) => a + r.item.amount, 0);

  const mode = view === "all" ? "all" : view === "excluded" ? "excluded" : view === "waiting" ? "waiting" : "unpaid";
  // 未払いの一覧では、「払いました」の連絡があった人を先に出す
  const unpaidFirst = [...unpaid].sort((a, b) => Number(!!b.item.reportedAt) - Number(!!a.item.reportedAt));
  const shown = mode === "excluded" ? excluded : mode === "all" ? live : mode === "waiting" ? waiting : unpaidFirst;

  const pending = await pendingCandidates(charge);
  // 宿泊のアンケートにまだ答えていない人（未払いの人だけ）
  const lodging = await lodgingSurveyStatus(charge);
  const lodgingUnanswered = lodging ? unpaid.filter((r) => !lodging.answered.has(r.item.memberId)) : [];
  const lodgingUnansweredIds = new Set(lodgingUnanswered.map((r) => r.item.memberId));
  const inList = itemRows.map((r) => r.item.memberId);
  const addable = await db
    .select({ id: members.id, name: shownNameSql })
    .from(members)
    .where(
      and(
        eq(members.isActive, true),
        eq(members.isGuest, false),
        eq(members.isApproved, true),
        isNull(members.parentId),
        ...(inList.length ? [notInArray(members.id, inList)] : [])
      )
    )
    .orderBy(asc(members.displayName));
  const addableParents = addable;

  const appUrl = await getAppUrl();
  const due = charge.dueDate ? `${Number(charge.dueDate.slice(5, 7))}/${Number(charge.dueDate.slice(8, 10))}` : null;
  const lineText = [
    `【${feeKindLabel(charge.kind)}のお願い】${charge.title}`,
    due ? `期限：${due}` : "",
    "",
    "金額は人によって違うので、アプリのホームで確認してください。",
    unpaid.length > waiting.length ? `\nまだの方：${namesLine(unpaid.filter((r) => !r.item.reportedAt).map((r) => r.name))}` : "",
    charge.paymentInfo ? `\n【お支払い】\n${charge.paymentInfo}` : "",
    "",
    appUrl + "/dashboard",
  ]
    .filter((l, i, a) => !(l === "" && a[i - 1] === ""))
    .join("\n");

  const tab = (key: string, label: string, n: number) => (
    <Link
      href={`/fees/${id}?view=${key}`}
      className={`rounded-full px-3 py-1.5 text-xs font-bold ${mode === key ? "bg-neutral-900 text-white" : "border border-neutral-200 bg-white text-neutral-600"}`}
    >
      {label} {n}
    </Link>
  );

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <BackLink href="/fees" label="会費の管理" />
      <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <h1 className="min-w-0 flex-1 text-lg font-bold leading-snug text-neutral-900">{charge.title}</h1>
          <span className="shrink-0 rounded-md bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">{feeKindLabel(charge.kind)}</span>
        </div>
        <p className="mt-0.5 text-[11px] text-neutral-400">{due ? `期限 ${due}` : "期限なし"}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-emerald-50 px-2 py-2">
            <p className="text-[11px] font-semibold text-emerald-700">支払い済み</p>
            <p className="text-base font-bold text-emerald-800">
              {paid.length}件 <span className="text-xs">{yen(paidSum)}</span>
            </p>
          </div>
          <div className="rounded-xl bg-neutral-100 px-2 py-2">
            <p className="text-[11px] font-semibold text-neutral-500">未払い</p>
            <p className="text-base font-bold text-neutral-800">
              {unpaid.length}件 <span className="text-xs">{yen(unpaidSum)}</span>
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={`/fees/${id}/edit`} className={btn}>
            請求を直す
          </Link>
          <form action={`/api/fees/${id}/action`} method="POST">
            <input type="hidden" name="action" value="recalc" />
            <button type="submit" className={btn}>
              金額を計算し直す
            </button>
          </form>
        </div>
      </section>

      {pending.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-bold text-amber-900">
            この請求のあとに{charge.kind === "ANNUAL" ? "登録された" : "参加した"}人が{pending.length}人います
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-amber-800">{namesLine(pending.map((p) => p.name))}</p>
          <form action={`/api/fees/${id}/action`} method="POST" className="mt-2">
            <input type="hidden" name="action" value="addPending" />
            <button type="submit" className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold text-white">
              まとめて対象に追加する
            </button>
          </form>
        </section>
      )}

      {lodging && lodgingUnanswered.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-bold text-amber-900">宿泊のアンケートに、まだ答えていない人が{lodgingUnanswered.length}人います</p>
          <p className="mt-1 text-[11px] leading-relaxed text-amber-800">
            {namesLine(lodgingUnanswered.map((r) => r.name))}
            <br />
            答えていない人には、宿泊の金額を加えていません。答えてもらったあと、「金額を計算し直す」を押すと反映されます。
          </p>
        </section>
      )}

      {unpaid.length > waiting.length && (
        <ShareTextCard
          title="LINEに貼る文章"
          description="名前を入れた文章を作ります。"
          templates={[
            { key: "fee", label: "未払いのお願い", text: lineText },
            ...(lodging && lodgingUnanswered.length > 0
              ? [
                  {
                    key: "lodging",
                    label: "宿泊のアンケート",
                    text: [
                      `【アンケートのお願い】${lodging.surveyTitle}`,
                      "宿泊の有無で金額が変わるので、お答えください。",
                      `\nまだの方：${namesLine(lodgingUnanswered.map((r) => r.name))}`,
                      "",
                      `${appUrl}/surveys/${lodging.surveyId}`,
                    ].join("\n"),
                  },
                ]
              : []),
          ]}
        />
      )}

      <div className="flex flex-wrap gap-2">
        {tab("unpaid", "未払い", unpaid.length)}
        {waiting.length > 0 && tab("waiting", "確認待ち", waiting.length)}
        {tab("all", "すべて", live.length)}
        {excluded.length > 0 && tab("excluded", "対象外", excluded.length)}
      </div>

      {shown.length === 0 && (
        <EmptyState>
          {mode === "unpaid" ? (live.length === 0 ? "対象の人がいません。「人を追加」から入れられます。" : "未払いの人はいません。") : "ありません"}
        </EmptyState>
      )}

      <div className="space-y-2.5">
        {shown.map(({ item, name, active }) => {
          const isPaid = item.status === "PAID";
          const warn = item.breakdown.find((b) => b.warn);
          return (
            <article
              key={item.id}
              id={`i-${item.id}`}
              className={`rounded-2xl border p-3.5 shadow-sm ${isPaid ? "border-emerald-200 bg-emerald-50/60" : "border-neutral-200 bg-white"}`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 text-[15px] font-bold text-neutral-900">
                  {name}
                  {!active && <span className="ml-1.5 text-[10px] font-semibold text-neutral-400">利用停止中</span>}
                </p>
                <p className="shrink-0 text-[15px] font-bold text-neutral-900">{yen(item.amount)}</p>
              </div>
              <ul className="mt-1 space-y-0.5 text-[11px] text-neutral-500">
                {item.breakdown.map((b, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span className="min-w-0">{b.label}</span>
                    <span className="shrink-0">{b.amount < 0 ? `−${yen(-b.amount)}` : yen(b.amount)}</span>
                  </li>
                ))}
              </ul>
              {item.manualAmount && <p className="mt-1 text-[11px] font-semibold text-sky-700">金額を手で直しています</p>}
              {lodgingUnansweredIds.has(item.memberId) && (
                <p className="mt-1 text-[11px] font-semibold text-amber-700">宿泊 未回答（宿泊の金額は加えていません）</p>
              )}
              {warn?.warn && <p className="mt-1 text-[11px] font-semibold text-amber-700">確認してください：{warn.warn}</p>}
              {item.note && <p className="mt-1 rounded-md bg-neutral-100 px-2 py-1 text-[11px] text-neutral-600">メモ：{item.note}</p>}

              {item.status === "UNPAID" && item.reportedAt && (
                <div className="mt-2.5 rounded-xl border border-amber-300 bg-amber-50 p-2.5">
                  <p className="text-xs font-bold text-amber-900">「払いました」の連絡がありました（{dateShort(item.reportedAt)}）</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-amber-800">振り込みを確認できたら、下の支払い方法を押します。見つからなければ差し戻します。</p>
                  <form action={`/api/fees/${id}/items/${item.id}`} method="POST" className="mt-2">
                    <input type="hidden" name="action" value="return" />
                    <button type="submit" className={btn}>
                      見つからない（差し戻す）
                    </button>
                  </form>
                </div>
              )}
              {item.status === "UNPAID" && item.returnedAt && !item.reportedAt && (
                <p className="mt-1 text-[11px] font-semibold text-neutral-500">差し戻し済み（{dateShort(item.returnedAt)}）。本人の連絡を待っています</p>
              )}
              {item.status === "UNPAID" && (
                <div className="mt-2.5">
                  <p className="mb-1 text-[11px] font-semibold text-neutral-500">支払い済みにする（支払い方法を選ぶ）</p>
                  <div className="flex gap-2">
                    {FEE_METHODS.map((m) => (
                      <form key={m.value} action={`/api/fees/${id}/items/${item.id}`} method="POST" className="flex-1">
                        <input type="hidden" name="action" value="pay" />
                        <input type="hidden" name="method" value={m.value} />
                        <button type="submit" className="w-full rounded-lg bg-neutral-900 px-2 py-2.5 text-xs font-bold text-white">
                          {m.label}
                        </button>
                      </form>
                    ))}
                  </div>
                </div>
              )}
              {isPaid && (
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-emerald-700">
                    支払い済み {feeMethodLabel(item.paidMethod)} {dateShort(item.paidAt)}
                  </p>
                  <form action={`/api/fees/${id}/items/${item.id}`} method="POST">
                    <input type="hidden" name="action" value="unpay" />
                    <button type="submit" className={btn}>
                      未払いに戻す
                    </button>
                  </form>
                </div>
              )}
              {item.status === "WAIVED" && (
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-sky-700">{FEE_STATUS_LABELS.WAIVED}</p>
                  <form action={`/api/fees/${id}/items/${item.id}`} method="POST">
                    <input type="hidden" name="action" value="restore" />
                    <button type="submit" className={btn}>
                      未払いに戻す
                    </button>
                  </form>
                </div>
              )}
              {item.status === "EXCLUDED" && (
                <form action={`/api/fees/${id}/items/${item.id}`} method="POST" className="mt-2.5">
                  <input type="hidden" name="action" value="restore" />
                  <input type="hidden" name="view" value="excluded" />
                  <button type="submit" className={btn}>
                    対象に戻す
                  </button>
                </form>
              )}

              {item.status !== "EXCLUDED" && (
                <details className="mt-2.5 text-xs">
                  <summary className="cursor-pointer select-none text-[11px] font-semibold text-neutral-500">金額・メモ・免除・対象外</summary>
                  <div className="mt-2 space-y-2.5 rounded-xl bg-neutral-50 p-2.5">
                    <form action={`/api/fees/${id}/items/${item.id}`} method="POST" className="flex gap-2">
                      <input type="hidden" name="action" value="amount" />
                      <input
                        name="amount"
                        inputMode="numeric"
                        defaultValue={item.amount}
                        aria-label="金額"
                        className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm"
                      />
                      <button type="submit" className={btn}>
                        金額を直す
                      </button>
                    </form>
                    <form action={`/api/fees/${id}/items/${item.id}`} method="POST" className="flex gap-2">
                      <input type="hidden" name="action" value="note" />
                      <input
                        name="note"
                        maxLength={200}
                        defaultValue={item.note ?? ""}
                        placeholder="会計だけが見るメモ"
                        aria-label="メモ"
                        className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm"
                      />
                      <button type="submit" className={btn}>
                        保存
                      </button>
                    </form>
                    <div className="flex gap-2">
                      {item.status !== "WAIVED" && (
                        <form action={`/api/fees/${id}/items/${item.id}`} method="POST">
                          <input type="hidden" name="action" value="waive" />
                          <ConfirmSubmitButton message={`${name}さんを免除にしますか？（請求は残り、支払い不要になります）`} className={btn}>
                            免除にする
                          </ConfirmSubmitButton>
                        </form>
                      )}
                      <form action={`/api/fees/${id}/items/${item.id}`} method="POST">
                        <input type="hidden" name="action" value="exclude" />
                        <ConfirmSubmitButton message={`${name}さんを対象外にしますか？（一覧から外れます。あとで戻せます）`} className={`${btn} text-amber-700`}>
                          対象外にする
                        </ConfirmSubmitButton>
                      </form>
                    </div>
                  </div>
                </details>
              )}
            </article>
          );
        })}
      </div>

      <details className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
        <summary className="cursor-pointer select-none rounded-xl bg-neutral-900 px-3 py-2.5 text-center text-sm font-bold text-white">＋ 人を追加する</summary>
        <form action={`/api/fees/${id}/action`} method="POST" className="mt-3 space-y-2">
          <input type="hidden" name="action" value="addMembers" />
          <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-neutral-200 p-2">
            {addableParents.length === 0 && <p className="p-2 text-xs text-neutral-400">追加できる人はいません。</p>}
            {addableParents.map((m) => (
              <div key={m.id} className="flex items-center gap-2 px-1 py-1">
                <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                  <input type="checkbox" name="memberId" value={m.id} className="h-4 w-4 shrink-0" />
                  <span className="truncate">{m.name}</span>
                </label>
                <input
                  name={`amount_${m.id}`}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder={charge.kind === "OTHER" ? "金額" : "自動"}
                  aria-label={`${m.name}の金額`}
                  className="w-24 shrink-0 rounded-md border border-neutral-300 px-2 py-1.5 text-right text-sm"
                />
              </div>
            ))}
          </div>
          <button type="submit" className="w-full rounded-xl bg-neutral-900 px-3 py-2.5 text-sm font-bold text-white">
            選んだ人を追加する
          </button>
          <p className="text-[11px] leading-relaxed text-neutral-400">{charge.kind === "OTHER" ? "選んだ人の金額を入れてください。" : "金額を入れた人はその金額になります。空欄なら、金額のきまりから自動で計算します。"}お子さんは、親を選ぶとまとめて入ります。</p>
        </form>
      </details>

      <form action={`/api/fees/${id}/action`} method="POST" className="pt-2 text-center">
        <input type="hidden" name="action" value="delete" />
        <ConfirmSubmitButton
          message={`「${charge.title}」を消しますか？\n支払い済みの記録もすべて消えます。もとに戻せません。`}
          className="text-xs font-semibold text-red-600 underline"
        >
          この請求を消す
        </ConfirmSubmitButton>
      </form>
    </div>
  );
}
