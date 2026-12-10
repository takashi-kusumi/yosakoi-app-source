import { NextRequest, NextResponse } from "next/server";
import { features, org } from "@/orgs";
import { requireAdmin } from "@/lib/auth";
import { parseVenueGridPdf } from "@/lib/venueGridPdf";

export const runtime = "nodejs";

const MAX_BYTES = 3 * 1024 * 1024; // 3MB（サーバーに送れる大きさの上限より小さくしておく）

/**
 * 公式の演舞順のPDFを読み取って、確認用の結果を返す（まだ保存しない）。管理者だけ。
 * PDFそのものは保存しない。保存するのは、確認のあとに送られてくる、読み取った表の中身だけ。
 */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "管理者のみ操作できます" }, { status: 403 });
  }
  if (!features.daySchedule) return NextResponse.json({ error: "この機能は使えません" }, { status: 404 });

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "PDFを選んでください" }, { status: 400 });
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "ファイルが大きすぎます（3MBまで）" }, { status: 400 });
  }
  const data = new Uint8Array(await file.arrayBuffer());
  // 先頭が「%PDF」でなければ、PDFではない
  if (String.fromCharCode(...data.slice(0, 4)) !== "%PDF") {
    return NextResponse.json({ error: "PDFのファイルを選んでください" }, { status: 400 });
  }
  try {
    const grid = await parseVenueGridPdf(data);
    if (grid.slots.length === 0) {
      return NextResponse.json({ error: "表の中身を読み取れませんでした。公式のPDFか確認してください" }, { status: 422 });
    }
    return NextResponse.json({ ...grid, ownTeamKeyword: org.ownTeamKeyword });
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    // 画面に出してよいのは、こちらで決めたやさしい説明だけ（内部のエラー文は出さない）
    const known = ["時刻の列が見つかりません", "会場の見出しが見つかりません"].includes(message) || message.startsWith("PDFに文字");
    return NextResponse.json(
      { error: known ? `読み取れませんでした: ${message}` : "PDFを読み取れませんでした。公式のPDFか確認してください" },
      { status: 422 }
    );
  }
}
