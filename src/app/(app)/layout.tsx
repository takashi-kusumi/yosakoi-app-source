import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentMember, getLoggedInMember } from "@/lib/auth";
import { countPendingMembers } from "@/lib/approval";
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
    // 承認がまだの人は、承認待ちの画面へ（初回登録がまだなら、そこから初回登録へ進む）
    redirect((await getLoggedInMember()) ? "/pending" : "/login");
  }
  // 初回ログインの人は、フルネームの入力と使い方の説明（Welcome）へ
  if (!member.onboardedAt) {
    redirect("/welcome");
  }
  // 生年月日・性別・年度の主な役割が未登録、または今の版の利用規約に同意していない人は、追加登録へ
  const missing = await getMissingRegistration(member);
  if (missing.needsBirthDate || missing.needsGender || missing.needsPlannedRole || missing.needsTerms) {
    redirect("/welcome/required");
  }

  const isAdmin = member.role === "ADMIN";
  const [pendingEvents, unreadNotices, pendingSurveys, pendingApprovals] = await Promise.all([
    getPendingEventCountForMember(member.id),
    getUnreadNoticeCount(member.id, member.lastSeenNoticesAt),
    getPendingSurveyCountForMember(member.id),
    // 管理者には、「管理」タブに承認待ちの人数を出す
    isAdmin ? countPendingMembers() : Promise.resolve(0),
  ]);

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <TopBar displayName={member.displayName} nickname={member.nickname} shownName={member.shownName} pictureUrl={member.pictureUrl} isAdmin={member.role === "ADMIN"} />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-8 pt-4">{children}</main>
      <BottomNav
        isAdmin={member.role === "ADMIN"}
        badges={{ events: pendingEvents, notices: unreadNotices, surveys: pendingSurveys, admin: pendingApprovals }}
      />
    </div>
  );
}
