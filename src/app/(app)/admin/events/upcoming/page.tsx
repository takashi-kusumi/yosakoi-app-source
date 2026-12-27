import Link from "next/link";
import { getUpcomingTable } from "@/lib/upcomingTable";
import { EVENT_TYPE_OPTIONS, VALID_EVENT_TYPES } from "@/lib/labels";
import { CopyTextButton } from "@/components/CopyTextButton";

// 表の上の5行（予定名・日付・時間・場所・参加人数）は見出しとして、そのあとがメンバーごとの回答
const HEAD_ROWS = 5;

export default async function UpcomingTablePage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const typeFilter = (VALID_EVENT_TYPES as readonly string[]).includes(type ?? "") ? (type as string) : "";
  const { rows } = await getUpcomingTable(typeFilter);
  const head = rows.slice(0, HEAD_ROWS);
  const body = rows.slice(HEAD_ROWS);

  // コピー用はタブ区切り（貼り付けると表になる）
  const clean = (v: string) => v.replace(/[\t\r\n]+/g, " ");
  const copyText = rows.map((r) => r.map(clean).join("\t")).join("\n");
  // 名前だけ（姓・名の2列）。見出しの1行目と、メンバーの行だけ
  const nameCopyText = [rows[0], ...body].map((r) => r.slice(0, 2).map(clean).join("\t")).join("\n");
  // 名が空（お子さん・体験者は「（体験）」などだけ）なら、姓と名に分けられなかった名前
  const unsplit = (r: string[]) => !r[1] || r[1].startsWith("（");
  const unsplitCount = body.filter(unsplit).length;
  const csvHref = `/api/admin/events/export${typeFilter ? `?type=${typeFilter}` : ""}`;
  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${
      active ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 bg-white text-neutral-500"
    }`;
  // 左の列（姓・名・メール）より右は予定の列。姓の列だけ左に固定する
  const cols = head[0]?.length ?? 0;

  return (
    <div className="space-y-4">
      <Link href="/admin" className="text-xs font-semibold text-neutral-500">
        ← 管理にもどる
      </Link>

      <section className="rounded-2xl border border-neutral-200 bg-white px-4 py-3.5 shadow-sm">
        <p className="text-sm font-bold text-neutral-800">これからの予定の出欠一覧</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">
          〇参加・×不参加・△調整中・-未回答。よさこい祭りは参加(踊り子)のように役割つきです。メールアドレス付きなので取り扱いに注意してください。
        </p>
        <div className="-mx-1 mt-2.5 flex gap-2 overflow-x-auto px-1 pb-0.5">
          <Link href="/admin/events/upcoming" className={chip(!typeFilter)}>
            すべて
          </Link>
          {EVENT_TYPE_OPTIONS.map((o) => (
            <Link key={o.value} href={`/admin/events/upcoming?type=${o.value}`} className={chip(typeFilter === o.value)}>
              {o.label}
            </Link>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={csvHref} className="rounded-lg bg-neutral-900 py-2.5 text-center text-sm font-bold text-white">
            CSVをダウンロード
          </a>
          <CopyTextButton text={copyText} />
          <div className="col-span-2 grid">
            <CopyTextButton text={nameCopyText} label="名前だけコピー（姓・名の2列）" />
          </div>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-neutral-500">
          名前は「姓」「名」「自己紹介の名前」の列に分かれています。ExcelやGoogleスプレッドシートに貼り付けると、別々の列に入ります。
        </p>
        {unsplitCount > 0 && (
          <p className="mt-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-800">
            {unsplitCount}人は、登録された名前に区切りが無いため、姓と名に分けられませんでした（名前全体を姓の列に入れています）。本人がプロフィールで姓と名を入れ直すと分かれます。
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {cols === 0 || body.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-neutral-500">表示する予定やメンバーがありません。</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-max border-collapse text-left text-xs">
              <thead>
                {head.map((r, ri) => (
                  <tr key={ri} className={ri === 0 ? "bg-neutral-50 text-neutral-700" : "bg-neutral-50/60 text-neutral-500"}>
                    {r.map((c, ci) => (
                      <th
                        key={ci}
                        className={`border-b border-neutral-200 px-3 py-1.5 font-semibold ${
                          ci === 0 ? "sticky left-0 z-10 bg-neutral-50" : ""
                        } ${ri === 0 && ci > 0 ? "min-w-24 max-w-40" : "whitespace-nowrap"}`}
                      >
                        {ci === 0 && ri > 0 && !c ? "" : c}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="select-text">
                {body.map((r, ri) => (
                  <tr key={ri} className="border-b border-neutral-100 last:border-b-0">
                    {r.map((c, ci) => (
                      <td
                        key={ci}
                        className={`whitespace-nowrap px-3 py-2 text-neutral-800 ${
                          ci === 0 ? "sticky left-0 z-10 bg-white font-semibold" : ""
                        }`}
                      >
                        {c}
                        {ci === 1 && unsplit(r) && (
                          <span className="ml-1 select-none rounded bg-amber-100 px-1 py-0.5 text-[10px] font-semibold text-amber-800">分けられません</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
