import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { getCurrentMember } from "@/lib/auth";
import { listIntros } from "@/lib/intro";
import { FlashMessage } from "@/components/FlashMessage";
import { IntroTile } from "@/components/IntroCard";
import { EmptyState, PageTitle, primaryButton } from "@/components/ui";

/** メンバー紹介（自己紹介カードの一覧）。入部年度で絞り込める */
export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; year?: string }>;
}) {
  const { ok, error, year } = await searchParams;
  const member = await getCurrentMember();
  if (!member) return null;
  const isAdmin = member.role === "ADMIN";

  const [all, activeMembers] = await Promise.all([
    listIntros(),
    db.select({ id: members.id }).from(members).where(and(eq(members.isActive, true), eq(members.isGuest, false), eq(members.isApproved, true))),
  ]);
  // 管理者が非表示にしたものは、本人と管理者にだけ出す
  const visible = all.filter((i) => !i.isHidden || isAdmin || i.memberId === member.id);
  const mine = all.find((i) => i.memberId === member.id);
  const years = [...new Set(visible.map((i) => i.joinedYear).filter((y): y is number => !!y))].sort((a, b) => b - a);
  const selectedYear = year && years.includes(Number(year)) ? Number(year) : null;
  const list = selectedYear ? visible.filter((i) => i.joinedYear === selectedYear) : visible;
  const notWritten = Math.max(0, activeMembers.length - all.length);

  const chip = (active: boolean) =>
    `shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${
      active ? "bg-sky-600 text-white" : "border border-neutral-200 bg-white text-neutral-600"
    }`;

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <PageTitle
        action={
          <Link href="/me/intro" className={primaryButton}>
            {mine ? "自分の紹介を編集" : "＋ 自己紹介を書く"}
          </Link>
        }
      >
        メンバー紹介
      </PageTitle>
      <p className="-mt-2 text-xs text-neutral-400">
        {visible.length}人が自己紹介を書いています。押すとくわしく見られます。
      </p>

      {years.length > 1 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <Link href="/members" className={chip(!selectedYear)}>
            すべて
          </Link>
          {years.map((y) => (
            <Link key={y} href={`/members?year=${y}`} className={chip(selectedYear === y)}>
              {y}年度入部
            </Link>
          ))}
        </div>
      )}

      {list.length === 0 ? (
        <EmptyState>まだ自己紹介がありません。最初の1人になりませんか？</EmptyState>
      ) : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {list.map((i) => (
            <li key={i.memberId}>
              <Link href={`/members/${i.memberId}`} className="block active:scale-[0.97]">
                <IntroTile intro={i} hidden={i.isHidden} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {notWritten > 0 && (
        <p className="text-center text-[11px] text-neutral-400">まだ書いていないメンバーが{notWritten}人います</p>
      )}
    </div>
  );
}
