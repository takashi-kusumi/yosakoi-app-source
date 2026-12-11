import Link from "next/link";
import { FlashMessage } from "@/components/FlashMessage";
import { EmptyState, ListLinkCard, PageTitle, primaryButton } from "@/components/ui";
import { listChargeSummaries } from "@/lib/fees";
import { feeKindLabel, yen } from "@/lib/feeRules";

export default async function FeesPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const rows = await listChargeSummaries();
  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <PageTitle
        action={
          <Link href="/fees/new" className={primaryButton}>
            ＋ 請求
          </Link>
        }
      >
        会費の管理
      </PageTitle>
      {rows.length === 0 && <EmptyState>まだ請求はありません。「＋ 請求」から作れます。</EmptyState>}
      <div className="space-y-2.5">
        {rows.map(({ charge, total, paid, unpaid, waiting, unpaidAmount }) => {
          const pct = total > 0 ? Math.round((paid / total) * 100) : 0;
          return (
            <ListLinkCard key={charge.id} href={`/fees/${charge.id}`}>
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 text-[15px] font-bold leading-snug text-neutral-900">{charge.title}</p>
                <span className="shrink-0 rounded-md bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">{feeKindLabel(charge.kind)}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-neutral-400">{charge.dueDate ? `期限 ${charge.dueDate.slice(5).replace("-", "/")}` : "期限なし"}</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
              </div>
              {waiting > 0 && (
                <p className="mt-1.5 rounded-md bg-amber-100 px-2 py-1 text-[11px] font-bold text-amber-800">
                  「払いました」の連絡が{waiting}件あります。確認してください
                </p>
              )}
              <div className="mt-1 flex items-center justify-between text-[11px] text-neutral-500">
                <span>
                  支払い済み {paid} / {total}件
                </span>
                <span className={unpaid > 0 ? "font-semibold text-neutral-700" : "font-semibold text-emerald-700"}>
                  {unpaid > 0 ? `未払い ${unpaid}件 ${yen(unpaidAmount)}` : "すべて支払い済み"}
                </span>
              </div>
            </ListLinkCard>
          );
        })}
      </div>
      <p className="text-[11px] leading-relaxed text-neutral-400">お子さんは、親の1件にまとめて数えています。</p>
    </div>
  );
}
