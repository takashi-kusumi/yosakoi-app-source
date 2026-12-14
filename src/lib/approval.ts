import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { memberIntros, members } from "@/db/schema";

/** 承認待ちの人（はじめてログインして、まだ管理者が承認していない人。お断りした人は含めない）の条件 */
const pendingWhere = and(eq(members.isApproved, false), eq(members.isActive, true), eq(members.isGuest, false));

/** 承認待ちの人数（管理者のホーム・「管理」タブ・管理画面に出す） */
export async function countPendingMembers(): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(members)
    .where(pendingWhere);
  return row?.n ?? 0;
}

/** 承認待ちの人の一覧（Googleの名前・メール・自己紹介のニックネームと写真）。古い順 */
export async function listPendingMembers() {
  const rows = await db
    .select({
      id: members.id,
      displayName: members.displayName,
      googleEmail: members.googleEmail,
      pictureUrl: members.pictureUrl,
      createdAt: members.createdAt,
      nickname: memberIntros.nickname,
      hasPhoto: sql<boolean>`${memberIntros.photoBase64} is not null`,
      introUpdatedAt: memberIntros.updatedAt,
    })
    .from(members)
    .leftJoin(memberIntros, eq(memberIntros.memberId, members.id))
    .where(pendingWhere)
    .orderBy(asc(members.createdAt));
  return rows.map((r) => ({
    ...r,
    introPhotoUrl: r.hasPhoto && r.introUpdatedAt ? `/api/members/${r.id}/photo?v=${r.introUpdatedAt.getTime()}` : null,
  }));
}
