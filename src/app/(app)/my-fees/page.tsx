import { notFound } from "next/navigation";
import { getCurrentMember } from "@/lib/auth";
import { myFeeItems } from "@/lib/fees";
import { BackLink, EmptyState, PageTitle } from "@/components/ui";
import { feeKindLabel, feeMethodLabel, yen } from "@/lib/feeRules";
import { eventDateBlock } from "@/lib/labels";
import { features } from "@/orgs";
import { FlashMessage } from "@/components/FlashMessage";

const mmdd = (d: Date | null) => {
  const p = eventDateBlock(d);
  return p ? `${p.month}/${p.day}` : "";
};

export default async function MyFeesPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  if (!features.fees) notFound();
  const member = await getCurrentMember();
  if (!member) return null;
  const rows = await myFeeItems(member.id);
  const unpaid = rows.filter((r) => r.item.status === "UNPAID" && !r.item.reportedAt);
  const waiting = rows.filter((r) => r.item.status === "UNPAID" && r.item.reportedAt);
  const paid = rows.filter((r) => r.item.status === "PAID").reverse();

  return (
    <div className="space-y-4">
      <BackLink href="/dashboard" label="ホーム" />
      <PageTitle>会費のお支払い</PageTitle>
      <FlashMessage ok={ok} error={error} />

      {unpaid.length === 0 && waiting.length === 0 && <EmptyState>いま、お支払いはありません</EmptyState>}
      {unpaid.map(({ item, charge }) => (
        <section key={item.id} className="space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50/60 p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 flex-1 text-[15px] font-bold leading-snug text-neutral-900">{charge.title}</h2>
            <span className="shrink-0 rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold text-neutral-500">{feeKindLabel(charge.kind)}</span>
          </div>
          <p className="text-2xl font-bold text-neutral-900">{yen(item.amount)}</p>
          <p className="text-[11px] text-neutral-500">
            {charge.dueDate ? `期限 ${Number(charge.dueDate.slice(5, 7))}/${Number(charge.dueDate.slice(8, 10))}` : "期限なし"}
          </p>
          <ul className="space-y-0.5 rounded-xl bg-white px-3 py-2 text-xs text-neutral-600">
            {item.breakdown.map((b, i) => (
              <li key={i} className="flex justify-between gap-2">
                <span className="min-w-0">{b.label}</span>
                <span className="shrink-0">{b.amount < 0 ? `−${yen(-b.amount)}` : yen(b.amount)}</span>
              </li>
            ))}
          </ul>
          {charge.paymentInfo && (
            <div>
              <p className="text-[11px] font-bold text-neutral-600">お支払い方法</p>
              <p className="mt-0.5 whitespace-pre-wrap break-words rounded-xl bg-white px-3 py-2 text-xs leading-relaxed text-neutral-800">{charge.paymentInfo}</p>
            </div>
          )}
          {item.returnedAt && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold leading-relaxed text-red-700">
              会計担当が振り込みを確認できませんでした。お手数ですが、もう一度ご確認ください。
            </p>
          )}
          <form action={`/api/my-fees/${item.id}`} method="POST">
            <input type="hidden" name="action" value="report" />
            <button type="submit" className="w-full rounded-xl bg-orange-600 px-4 py-3 text-sm font-bold text-white shadow-sm active:scale-[0.99]">
              払いました
            </button>
          </form>
          <p className="text-[11px] leading-relaxed text-neutral-400">
            お支払いのあとに押してください。会計担当が確認するまで、ホームの表示は一時的に消えます。
          </p>
        </section>
      ))}

      {waiting.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-neutral-800">会計担当が確認中</h2>
          {waiting.map(({ item, charge }) => (
            <div key={item.id} className="space-y-2 rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-neutral-800">{charge.title}</p>
                  <p className="text-[11px] text-neutral-400">「払いました」と知らせ済み {mmdd(item.reportedAt)}</p>
                </div>
                <span className="shrink-0 text-sm font-bold text-neutral-700">{yen(item.amount)}</span>
              </div>
              <form action={`/api/my-fees/${item.id}`} method="POST">
                <input type="hidden" name="action" value="cancel" />
                <button type="submit" className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-600">
                  まちがえた（取り消す）
                </button>
              </form>
            </div>
          ))}
        </section>
      )}

      {paid.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-neutral-800">支払い済み</h2>
          {paid.map(({ item, charge }) => (
            <div key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-sm">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-neutral-800">{charge.title}</p>
                <p className="text-[11px] text-neutral-400">
                  {feeMethodLabel(item.paidMethod)} {mmdd(item.paidAt)}
                </p>
              </div>
              <span className="shrink-0 text-sm font-bold text-neutral-700">{yen(item.amount)}</span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
