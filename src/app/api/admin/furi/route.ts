import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { furiVideos } from "@/db/schema";
import { getCurrentMember } from "@/lib/auth";
import { headObject } from "@/lib/storage";
import { newId } from "@/lib/id";
import { ALLOWED_FURI_TYPES, MAX_FURI_MEMO, MAX_FURI_TITLE, MAX_FURI_VIDEO_SIZE } from "@/lib/furiVideo";
import { features } from "@/orgs";

/** アップロードが終わった動画を、一覧に登録する（管理者だけ） */
export async function POST(request: NextRequest) {
  if (!features.furiVideo) return NextResponse.json({ error: "この機能は使えません" }, { status: 404 });
  const member = await getCurrentMember();
  if (!member) return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  if (member.role !== "ADMIN") return NextResponse.json({ error: "動画の追加は管理者だけができます" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const objectKey = typeof body?.objectKey === "string" ? body.objectKey : "";
  const title = typeof body?.title === "string" ? body.title.trim().slice(0, MAX_FURI_TITLE) : "";
  const memo = typeof body?.memo === "string" ? body.memo.trim().slice(0, MAX_FURI_MEMO) : "";
  const fileName = typeof body?.fileName === "string" ? body.fileName.slice(0, 200) : "video.mp4";
  const mimeType = typeof body?.mimeType === "string" ? body.mimeType : "";

  if (!objectKey.startsWith("furi/") || objectKey.includes("..")) {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }
  if (!title) return NextResponse.json({ error: "タイトルを入れてください" }, { status: 400 });
  if (!(ALLOWED_FURI_TYPES as readonly string[]).includes(mimeType)) {
    return NextResponse.json({ error: "対応していない動画の形式です" }, { status: 400 });
  }

  // 保存先に、本当にアップロードされているかを確かめる
  const head = await headObject(objectKey);
  if (!head.exists) return NextResponse.json({ error: "アップロードが完了していません" }, { status: 400 });
  if (head.size > MAX_FURI_VIDEO_SIZE) return NextResponse.json({ error: "動画の容量が大きすぎます" }, { status: 400 });

  const [row] = await db
    .insert(furiVideos)
    .values({
      id: newId(),
      title,
      memo: memo || null,
      uploadedBy: member.id,
      objectKey,
      fileName,
      mimeType,
      fileSize: head.size,
    })
    .returning();
  return NextResponse.json({ ok: true, video: row });
}
