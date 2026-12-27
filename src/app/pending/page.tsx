import { redirect } from "next/navigation";
import { getLoggedInMember } from "@/lib/auth";
import { getIntro } from "@/lib/intro";
import { APP_NAME } from "@/lib/brand";
import { AppLogo } from "@/components/AppLogo";
import { FlashMessage } from "@/components/FlashMessage";
import { IntroForm } from "@/components/IntroForm";

/**
 * 承認待ちの画面。初回登録を済ませた人は、管理者が承認するまでこの画面だけを使える。
 * その間に、自己紹介（写真つき）だけは書いておける（承認されるまで、ほかのメンバーには見えない）。
 */
export default async function PendingPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const member = await getLoggedInMember();
  if (!member) redirect("/login");
  if (member.isApproved) redirect("/dashboard");
  // 承認の前に、初回登録（氏名・生年月日・規約への同意など）を済ませてもらう
  if (!member.onboardedAt) redirect("/welcome");
  const { ok, error } = await searchParams;
  const intro = await getIntro(member.id);

  return (
    <main className="flex flex-1 flex-col bg-gradient-to-b from-orange-50 to-neutral-50 px-4 py-8">
      <div className="mx-auto w-full max-w-md space-y-5">
        <div className="text-center">
          <AppLogo size={64} className="mx-auto mb-3 shadow-md shadow-black/10" />
          <p className="text-sm font-bold text-neutral-500">{APP_NAME}</p>
        </div>

        <FlashMessage ok={ok} error={error} />

        <section className="rounded-2xl border border-amber-200 bg-white px-5 py-5 shadow-sm">
          <p className="inline-block rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">⏳ 承認待ち</p>
          <h1 className="mt-2 text-lg font-bold text-neutral-900">{member.displayName}さん、ご登録ありがとうございます</h1>
          <p className="mt-2 text-sm leading-relaxed text-neutral-600">
            管理者が確認するまでお待ちください。その間によろしければ自己紹介を登録ください。
          </p>
          <p className="mt-2 text-xs leading-relaxed text-neutral-400">
            承認されると、予定や出欠などが使えるようになります。確認が終わったら、下のボタンを押してください。
          </p>
          <a
            href="/pending"
            className="mt-3 block rounded-xl bg-neutral-900 py-2.5 text-center text-sm font-bold text-white"
          >
            承認されたか確認する
          </a>
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-base font-bold text-neutral-800">
              📝 {intro ? "自己紹介（保存済み・あとから直せます）" : "自己紹介を書く（任意）"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-neutral-500">
              承認されるまで、ほかのメンバーには見えません（管理者だけが、確認のために見られます）。承認されると、メンバー紹介にカードとして表示されます。
            </p>
          </div>
          <IntroForm
            hasBottomNav={false}
            initial={{
              memberId: member.id,
              realName: member.displayName,
              nickname: intro?.nickname ?? "",
              joinedYear: intro?.joinedYear ?? null,
              reason: intro?.reason ?? null,
              job: intro?.job ?? null,
              mainRole: intro?.mainRole ?? null,
              message: intro?.message ?? null,
              photoUrl: intro?.photoUrl ?? null,
            }}
          />
        </section>

        <form action="/api/auth/logout" method="POST" className="text-center">
          <button type="submit" className="text-xs font-semibold text-neutral-400 underline underline-offset-2">
            ログアウト
          </button>
        </form>
      </div>
    </main>
  );
}
