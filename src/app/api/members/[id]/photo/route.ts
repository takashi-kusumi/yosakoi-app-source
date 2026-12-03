import { NextRequest, NextResponse } from "next/server";
import { getCurrentMember } from "@/lib/auth";
import { getIntroPhoto } from "@/lib/intro";

/** 自己紹介の写真（ログインしているメンバーだけが見られる） */
export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const me = await getCurrentMember();
  if (!me) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await context.params;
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
