import { redirect } from "next/navigation";
import { getLoggedInMember } from "@/lib/auth";
import { WelcomeFlow } from "@/components/WelcomeFlow";

/** 初回登録。承認の前に済ませてもらうので、未承認の人も使える（終わると承認待ちの画面へ） */
export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const member = await getLoggedInMember();
  if (!member) redirect("/login");
  if (member.onboardedAt) redirect(member.isApproved ? "/dashboard" : "/pending");
  const { error } = await searchParams;

  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-gradient-to-b from-orange-50 to-neutral-50 px-5 py-10">
      <div className="w-full max-w-sm rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm">
        {error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <WelcomeFlow isAdmin={member.role === "ADMIN"} needsApproval={!member.isApproved} />
      </div>
      {/* 別のGoogleアカウントで入ってしまった人が、やり直せるように */}
      <form action="/api/auth/logout" method="POST" className="mt-4 text-center">
        <button type="submit" className="text-xs font-semibold text-neutral-400 underline underline-offset-2">
          ログアウト
        </button>
      </form>
    </main>
  );
}
