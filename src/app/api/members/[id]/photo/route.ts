import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { getLoggedInMember } from "@/lib/auth";
import { getIntroPhoto } from "@/lib/intro";

/**
 * 自己紹介の写真（承認済みのメンバーだけが見られる）。
 * 承認待ちの人の写真は、本人（自己紹介の入力画面）と管理者（承認の確認）だけが見られる
 */
export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const me = await getLoggedInMember();
  if (!me) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await context.params;
  if (me.id !== id) {
    if (!me.isApproved) return new NextResponse("Unauthorized", { status: 401 });
    const [target] = await db.select({ isApproved: members.isApproved }).from(members).where(eq(members.id, id)).limit(1);
    if (target && !target.isApproved && me.role !== "ADMIN") return new NextResponse("Not found", { status: 404 });
  }
  const photo = await getIntroPhoto(id);
  if (!photo) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": "image/jpeg",
      // URL に更新日時（?v=）が付いているので、ブラウザに長めに覚えてもらう
      "Cache-Control": "private, max-age=2592000, immutable",
    },
  });
}
