import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentMember } from "@/lib/auth";
import { getIntro } from "@/lib/intro";
import { FlashMessage } from "@/components/FlashMessage";
import { IntroCard } from "@/components/IntroCard";
import { BackLink, secondaryButton } from "@/components/ui";

export default async function MemberIntroPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const { ok, error } = await searchParams;
  const member = await getCurrentMember();
  if (!member) return null;
  const isAdmin = member.role === "ADMIN";
  const isMine = member.id === id;

  const intro = await getIntro(id);
  if (!intro || (intro.isHidden && !isAdmin && !isMine)) notFound();
  // 承認待ちの人の自己紹介は、承認されるまで管理者にだけ見せる
  if (!intro.isApproved && !isAdmin) notFound();

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <BackLink href="/members" label="メンバー紹介" />
      {!intro.isApproved && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
          この人はまだ承認待ちです（承認されるまで、管理者にだけ見えます）。
        </p>
      )}
      {intro.isHidden && (
        <p className="rounded-xl bg-neutral-100 px-3 py-2 text-xs font-semibold text-neutral-600">
          この自己紹介は管理者が非表示にしています（本人と管理者にだけ見えます）。
        </p>
      )}
      <IntroCard intro={intro} />
      {isMine && (
        <Link href="/me/intro" className={`block ${secondaryButton}`}>
          自己紹介を編集する
        </Link>
      )}
      {isAdmin && !isMine && (
        <form action={`/api/admin/intros/${id}`} method="POST" className="text-center">
          <button type="submit" className="text-xs font-semibold text-neutral-400 underline underline-offset-2">
            {intro.isHidden ? "表示に戻す（管理者）" : "この自己紹介を非表示にする（管理者）"}
          </button>
        </form>
      )}
    </div>
  );
}
