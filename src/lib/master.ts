import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";

type MemberLike = { id: string; role: string; isActive: boolean; isGuest: boolean; googleEmail: string | null };

/**
 * マスター管理者（メンバーの退部処理・完全削除ができる唯一の人）か。
 * - 環境変数 MASTER_ADMIN_EMAIL があれば、そのGoogleアカウントのメールアドレスの人
 * - 無ければ、一番最初に登録した管理者（＝最初にログインした人）
 */
export async function isMasterAdmin(member: MemberLike | null): Promise<boolean> {
  if (!member || member.role !== "ADMIN" || !member.isActive || member.isGuest) return false;
  const configured = process.env.MASTER_ADMIN_EMAIL?.trim().toLowerCase();
  if (configured) return (member.googleEmail ?? "").toLowerCase() === configured;
  const [first] = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.role, "ADMIN"), eq(members.isActive, true), eq(members.isGuest, false)))
    .orderBy(asc(members.createdAt))
    .limit(1);
  return first?.id === member.id;
}
