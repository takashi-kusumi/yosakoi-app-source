import "server-only";
import { getCurrentMember } from "@/lib/auth";
import { isMasterAdmin } from "@/lib/master";
import { features } from "@/orgs";

type MemberLike = {
  id: string;
  role: string;
  isActive: boolean;
  isGuest: boolean;
  googleEmail: string | null;
  canIssuePass: boolean;
};

/**
 * 出欠CSVでメールアドレスを見られるか。
 * マスター管理者と、マスター管理者が許可した「入館証発行担当」だけ。通常の管理者には出さない。
 * 入館証発行担当は管理者でなくてもよい（管理画面は使えず、予定の画面からCSVだけダウンロードできる）。
 */
export async function canViewEmails(member: MemberLike | null): Promise<boolean> {
  if (!features.csvEmail) return false;
  if (!member || !member.isActive || member.isGuest) return false;
  if (features.passIssuer && member.canIssuePass) return true;
  return isMasterAdmin(member);
}

/** 予定の出欠CSV（出欠CSV・入館証用リスト）をダウンロードできる人。管理者と入館証発行担当。メールアドレスの列を出すかも返す */
export async function getAttendanceExportAccess(): Promise<{ showEmail: boolean } | null> {
  const member = await getCurrentMember();
  if (!member || member.isGuest) return null;
  if (member.role !== "ADMIN" && !(features.passIssuer && member.canIssuePass)) return null;
  return { showEmail: await canViewEmails(member) };
}
