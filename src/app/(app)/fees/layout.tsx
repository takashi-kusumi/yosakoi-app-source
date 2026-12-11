import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentMember } from "@/lib/auth";
import { isTreasurer } from "@/lib/fees";
import { features } from "@/orgs";

/** 会費の管理は、会計担当だけが使える（管理者でも、会計担当でなければ使えない。マスター管理者は常に使える） */
export default async function FeesLayout({ children }: { children: ReactNode }) {
  if (!features.fees) notFound();
  const member = await getCurrentMember();
  if (!member) redirect("/login");
  if (!(await isTreasurer(member))) {
    redirect(`/dashboard?error=${encodeURIComponent("会計担当だけが使えます")}`);
  }
  return <>{children}</>;
}
