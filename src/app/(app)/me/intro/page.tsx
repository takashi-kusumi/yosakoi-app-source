import { getCurrentMember } from "@/lib/auth";
import { getIntro } from "@/lib/intro";
import { FlashMessage } from "@/components/FlashMessage";
import { IntroForm } from "@/components/IntroForm";
import { BackLink, PageTitle } from "@/components/ui";

export default async function EditIntroPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const member = await getCurrentMember();
  if (!member) return null;
  const intro = await getIntro(member.id);

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <BackLink href="/members" label="メンバー紹介" />
      <PageTitle>{intro ? "自己紹介を編集" : "自己紹介を書く"}</PageTitle>
      <p className="-mt-2 text-xs leading-relaxed text-neutral-400">
        メンバー紹介に、カードとして表示されます。見られるのはログインした部員だけです。あとからいつでも書き直せます。
      </p>
      <IntroForm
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
    </div>
  );
}
