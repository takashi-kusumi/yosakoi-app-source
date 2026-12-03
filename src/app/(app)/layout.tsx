import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentMember } from "@/lib/auth";
import { getMissingRegistration } from "@/lib/personalInfo";
import {
  getPendingEventCountForMember,
  getPendingSurveyCountForMember,
  getUnreadNoticeCount,
} from "@/lib/queries";
import { TopBar } from "@/components/TopBar";
import { BottomNav } from "@/components/BottomNav";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const member = await getCurrentMember();
  if (!member) {
    redirect("/login");
  }
  // 初回ログインの人は、フルネームの入力と使い方の説明（Welcome）へ
  if (!member.onboardedAt) {
    redirect("/welcome");
  }
  // 生年月日・性別が未登録、または今の版の利用規約に同意していない人は、追加登録へ
  const missing = await getMissingRegistration(member.id);
  if (missing.needsBirthDate || missing.needsGender || missing.needsTerms) {
    redirect("/welcome/required");
  }

  const [pendingEvents, unreadNotices, pendingSurveys] = await Promise.all([
    getPendingEventCountForMember(member.id),
    getUnreadNoticeCount(member.id, member.lastSeenNoticesAt),
    getPendingSurveyCountForMember(member.id),
  ]);

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <TopBar displayName={member.displayName} pictureUrl={member.pictureUrl} isAdmin={member.role === "ADMIN"} />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-8 pt-4">{children}</main>
      <BottomNav
        isAdmin={member.role === "ADMIN"}
        badges={{ events: pendingEvents, notices: unreadNotices, surveys: pendingSurveys }}
      />
    </div>
  );
}
