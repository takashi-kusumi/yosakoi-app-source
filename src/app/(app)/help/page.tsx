import { getCurrentMember } from "@/lib/auth";
import { TutorialGuide } from "@/components/TutorialGuide";
import { MEMBER_GUIDE, ADMIN_GUIDE } from "@/lib/tutorial";
import { isPushConfigured } from "@/lib/push";
import { features } from "@/orgs";
import { BackLink, Card, PageTitle } from "@/components/ui";

export default async function HelpPage() {
  const member = await getCurrentMember();
  if (!member) return null;
  const isAdmin = member.role === "ADMIN";

  return (
    <div className="space-y-4">
      <BackLink href="/me" label="プロフィール" />
      <PageTitle>使い方</PageTitle>
      <TutorialGuide title={isAdmin ? "メンバー向け" : undefined} slides={MEMBER_GUIDE} />
      {isAdmin && <TutorialGuide title="管理者向け" slides={ADMIN_GUIDE} startAt={MEMBER_GUIDE.length + 1} />}
      <Card>
        <h2 className="mb-2 text-sm font-bold text-neutral-800">よくある質問</h2>
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="font-semibold text-neutral-700">回答をあとから変えられますか？</dt>
            <dd className="mt-0.5 text-neutral-500">締切までは何度でも変えられます。予定の詳細を開いて、別のボタンを押してください。</dd>
          </div>
          <div>
            <dt className="font-semibold text-neutral-700">たくさんの予定に一度に回答したい</dt>
            <dd className="mt-0.5 text-neutral-500">ホームや「予定」タブの「まとめて回答」から、1画面で選んで一度に保存できます。</dd>
          </div>
          <div>
            <dt className="font-semibold text-neutral-700">メモだけ変えたいときは？</dt>
            <dd className="mt-0.5 text-neutral-500">メモを書き換えて、今の回答のボタンをもう一度押してください。</dd>
          </div>
          {features.children && (
            <div>
              <dt className="font-semibold text-neutral-700">アンケートで、子どもの分も答えたい</dt>
              <dd className="mt-0.5 text-neutral-500">
                「プロフィール」でお子さんを登録すると、アンケートの下に「お子さんの分も回答する」が出ます。予定についてのアンケートでは、その予定に一緒に参加するお子さんだけに出ます。
              </dd>
            </div>
          )}
          {isPushConfigured() && (
            <div>
              <dt className="font-semibold text-neutral-700">新しいお知らせを、スマホの通知で受け取りたい</dt>
              <dd className="mt-0.5 text-neutral-500">
                右上のアイコン →「プロフィール」の「この端末への通知」で「通知を受け取る」を押してください。iPhone は、先に Safari の共有ボタンから「ホーム画面に追加」をして、そのアイコンから開くと設定できます。
              </dd>
            </div>
          )}
          <div>
            <dt className="font-semibold text-neutral-700">名前を間違えて登録しました</dt>
            <dd className="mt-0.5 text-neutral-500">右上のアイコン →「プロフィール」から変更できます。</dd>
          </div>
          {(features.category || features.roles) && (
            <div>
              <dt className="font-semibold text-neutral-700">
                登録した{[features.category && "区分", features.roles && "主な役割"].filter(Boolean).join("や")}を変えたい
              </dt>
              <dd className="mt-0.5 text-neutral-500">
                右上のアイコン →「プロフィール」から変更できます。
                {features.roles && "お祭りごとの役割は、そのお祭りの回答で選んでください。"}
              </dd>
            </div>
          )}
        </dl>
      </Card>
    </div>
  );
}
