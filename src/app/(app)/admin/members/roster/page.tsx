import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { features } from "@/orgs";
import { getAddresses } from "@/lib/personalInfo";
import { CopyTextButton } from "@/components/CopyTextButton";

type Row = { prefecture: string; city: string; count: number };

/** 全角・半角や前後の空白のちがいは同じものとして数える */
const norm = (v: string) => v.normalize("NFKC").replace(/\s+/g, "").trim();

/** 都道府県・市区町村ごとの人数（多い順）。登録していない人は最後に「（未登録）」でまとめる */
function summarize(places: ({ prefecture: string; city: string } | null)[]): { rows: Row[]; unregistered: number } {
  const map = new Map<string, Row>();
  let unregistered = 0;
  for (const p of places) {
    if (!p) {
      unregistered++;
      continue;
    }
    const prefecture = norm(p.prefecture);
    const city = norm(p.city);
    const key = `${prefecture}|${city}`;
    const found = map.get(key);
    if (found) found.count++;
    else map.set(key, { prefecture, city, count: 1 });
  }
  const rows = [...map.values()].sort(
    (a, b) => b.count - a.count || a.prefecture.localeCompare(b.prefecture, "ja") || a.city.localeCompare(b.city, "ja")
  );
  return { rows, unregistered };
}

function SummaryTable({ title, data, total }: { title: string; data: { rows: Row[]; unregistered: number }; total: number }) {
  return (
    <section className="rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <h2 className="px-4 pt-3.5 text-sm font-bold text-neutral-800">{title}</h2>
      <table className="mt-2 w-full border-collapse text-left text-xs">
        <thead>
          <tr className="bg-neutral-50 text-neutral-600">
            <th className="px-4 py-2 font-bold">都道府県</th>
            <th className="px-2 py-2 font-bold">市区町村</th>
            <th className="px-4 py-2 text-right font-bold">人数</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r) => (
            <tr key={`${r.prefecture}|${r.city}`} className="border-t border-neutral-100">
              <td className="px-4 py-2 text-neutral-800">{r.prefecture}</td>
              <td className="px-2 py-2 text-neutral-800">{r.city}</td>
              <td className="px-4 py-2 text-right font-semibold text-neutral-900">{r.count}</td>
            </tr>
          ))}
          {data.unregistered > 0 && (
            <tr className="border-t border-neutral-100 text-neutral-500">
              <td className="px-4 py-2">（未登録）</td>
              <td className="px-2 py-2" />
              <td className="px-4 py-2 text-right font-semibold">{data.unregistered}</td>
            </tr>
          )}
          <tr className="border-t border-neutral-200 bg-neutral-50 font-bold text-neutral-800">
            <td className="px-4 py-2" colSpan={2}>
              合計
            </td>
            <td className="px-4 py-2 text-right">{total}</td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}

export default async function RosterSummaryPage() {
  if (!features.address) notFound();

  // 名簿CSV（/api/admin/members/roster）と同じ対象（有効なメンバー。体験参加・お子さんは含まない）
  const list = await db
    .select()
    .from(members)
    .where(and(eq(members.isActive, true), eq(members.isGuest, false), eq(members.isApproved, true)))
    .orderBy(asc(members.createdAt));
  const addresses = await getAddresses(list.map((m) => m.id));
  const home = summarize(list.map((m) => addresses.get(m.id)?.home ?? null));
  const work = summarize(list.map((m) => addresses.get(m.id)?.work ?? null));

  const tsv = (title: string, d: { rows: Row[]; unregistered: number }) =>
    [
      [title],
      ["都道府県", "市区町村", "人数"],
      ...d.rows.map((r) => [r.prefecture, r.city, String(r.count)]),
      ...(d.unregistered > 0 ? [["（未登録）", "", String(d.unregistered)]] : []),
      ["合計", "", String(list.length)],
    ]
      .map((line) => line.join("\t"))
      .join("\n");
  const copyText = `${tsv("住所（住民票）", home)}\n\n${tsv("勤務地", work)}`;

  return (
    <div className="space-y-4">
      <Link href="/admin/members" className="text-xs font-semibold text-neutral-500">
        ← メンバー管理にもどる
      </Link>

      <section className="rounded-2xl border border-sky-200 bg-sky-50/60 px-4 py-3.5">
        <p className="text-sm font-bold text-neutral-800">🏫 団体登録用の名簿（市区町村別の人数）</p>
        <p className="mt-1 text-sm text-neutral-800">対象 {list.length}人</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">
          住所・勤務地が未登録の人は「（未登録）」に数えます。個人ごとの住所は、CSVで確認してください。個人情報なので取り扱いに注意してください。
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <form action="/api/admin/members/roster" method="GET" className="contents">
            <button type="submit" className="rounded-lg bg-neutral-900 py-2.5 text-center text-sm font-bold text-white">
              元データをCSVで保存
            </button>
          </form>
          <CopyTextButton text={copyText} label="集計をコピー" />
        </div>
      </section>

      <SummaryTable title="住所（住民票）の集計" data={home} total={list.length} />
      <SummaryTable title="勤務地の集計" data={work} total={list.length} />
    </div>
  );
}
