import { NextRequest, NextResponse } from "next/server";
import { getCurrentMember } from "@/lib/auth";
import { createUploadUrl, isStorageConfigured } from "@/lib/storage";
import { ALLOWED_FURI_TYPES, MAX_FURI_VIDEO_SIZE, newFuriObjectKey } from "@/lib/furiVideo";
import { features } from "@/orgs";

/** 動画をブラウザから直接保存先へ送るための、一時的なアップロードURLを渡す（管理者だけ） */
export async function POST(request: NextRequest) {
  if (!features.furiVideo) return NextResponse.json({ error: "この機能は使えません" }, { status: 404 });
  const member = await getCurrentMember();
  if (!member) return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  if (member.role !== "ADMIN") return NextResponse.json({ error: "動画の追加は管理者だけができます" }, { status: 403 });
  if (!isStorageConfigured()) {
    return NextResponse.json({ error: "動画の保存先が設定されていません" }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const mimeType = typeof body?.mimeType === "string" ? body.mimeType : "";
  const fileSize = typeof body?.fileSize === "number" ? body.fileSize : 0;
  if (!(ALLOWED_FURI_TYPES as readonly string[]).includes(mimeType)) {
    return NextResponse.json({ error: "対応していない動画の形式です（mp4・mov・webm）" }, { status: 400 });
  }
  if (!fileSize || fileSize > MAX_FURI_VIDEO_SIZE) {
    return NextResponse.json({ error: "動画の容量が大きすぎます（500MBまで）" }, { status: 400 });
  }

  const objectKey = newFuriObjectKey(mimeType);
  try {
    // 大きいファイルなので、有効時間は長めにする
    const uploadUrl = await createUploadUrl(objectKey, mimeType, 60 * 60);
    return NextResponse.json({ uploadUrl, objectKey });
  } catch (err) {
    console.error("furi presign failed", err);
    return NextResponse.json({ error: "アップロードの準備に失敗しました" }, { status: 500 });
  }
}
