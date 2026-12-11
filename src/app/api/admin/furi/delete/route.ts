import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { furiVideos } from "@/db/schema";
import { getCurrentMember } from "@/lib/auth";
import { deleteObject, isStorageConfigured } from "@/lib/storage";
import { redirectWithMessage } from "@/lib/formRedirect";
import { features } from "@/orgs";

/** フリ動画を消す（管理者だけ）。保存先のファイルも一緒に消す */
export async function POST(request: NextRequest) {
  const back = "/admin/furi";
  if (!features.furiVideo) return NextResponse.json({ error: "この機能は使えません" }, { status: 404 });
  const member = await getCurrentMember();
  if (!member || member.role !== "ADMIN") return redirectWithMessage(request, "/dashboard", { error: "管理者のみ利用できます" });

  const formData = await request.formData();
  const id = String(formData.get("id") ?? "");
  const [video] = await db.select().from(furiVideos).where(eq(furiVideos.id, id)).limit(1);
  if (!video) return redirectWithMessage(request, back, { error: "動画が見つかりません" });

  if (isStorageConfigured()) {
    try {
      await deleteObject(video.objectKey);
    } catch (err) {
      console.error("furi deleteObject failed", err);
      return redirectWithMessage(request, back, { error: "保存先のファイルを消せませんでした。しばらくしてからもう一度試してください" });
    }
  }
  await db.delete(furiVideos).where(eq(furiVideos.id, id));
  return redirectWithMessage(request, back, { ok: `「${video.title}」を消しました` });
}
