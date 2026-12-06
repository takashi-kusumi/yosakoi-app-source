import Link from "next/link";
import { FlashMessage } from "@/components/FlashMessage";
import { getRegistrationStatus, REGISTRATION_ITEMS } from "@/lib/registrationStatus";

/** 管理者: メンバーの登録状況（項目ごとに、まだ登録していない人の一覧） */
export default async function RegistrationStatusPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { ok, error } = await searchParams;
  const { members, missingById } = await getRegistrationStatus();

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <Link href="/admin/members" className="text-sm font-semibold text-neutral-500">
        ‹ メンバー管理
      </Link>
      <div>
        <h1 className="text-xl font-bold tracking-tight text-neutral-900">登録状況を確認</h1>
        <p className="mt-1 text-xs text-neutral-400">
          利用中のメンバー{members.length}人の、まだ登録していない項目です。項目を押すと名前が開きます。
        </p>
      </div>

      <div className="space-y-2.5">
        {REGISTRATION_ITEMS.map((item) => {
          const list = members.filter((m) => missingById.get(m.id)?.includes(item.key));
          return (
            <details
              key={item.key}
              className="group rounded-2xl border border-neutral-200 bg-white shadow-sm [&_summary::-webkit-details-marker]:hidden"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3">
                <span className="text-sm font-bold text-neutral-800">{item.label}</span>
                <span className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      list.length > 0 ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {list.length > 0 ? `${list.length}人` : "全員済み"}
                  </span>
                  <span className="text-xs text-neutral-300 transition-transform group-open:rotate-180">▾</span>
                </span>
              </summary>
              <div className="border-t border-neutral-100 px-4 py-3">
                <p className="text-[11px] text-neutral-400">{item.note}</p>
                {list.length === 0 ? (
                  <p className="mt-2 text-xs text-emerald-700">全員が登録済みです。</p>
                ) : (
                  <p className="mt-2 text-sm leading-relaxed text-neutral-700">{list.map((m) => m.displayName).join("、")}</p>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
