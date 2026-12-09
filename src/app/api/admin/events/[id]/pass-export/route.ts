import { NextRequest, NextResponse } from "next/server";
import { features } from "@/orgs";
import { resolveAppUrl } from "@/lib/appUrl";
import { getPassList } from "@/lib/passList";
import { getAttendanceExportAccess } from "@/lib/passIssuer";

function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * 入館証用リスト。この予定に「参加」「調整中」の人だけを、名前（とメールアドレス）で出す。
 * メールアドレスの列は、マスター管理者と入館証発行担当にだけ出す（通常の管理者は名前だけ）。
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const access = features.passIssuer ? await getAttendanceExportAccess() : null;
  if (!access) {
    const appUrl = resolveAppUrl(request.nextUrl.origin);
    const url = new URL("/dashboard", appUrl);
    url.searchParams.set("error", "この操作はできません");
    return NextResponse.redirect(url);
  }
  const { showEmail } = access;

  const { id: eventId } = await context.params;
  const list = await getPassList(eventId, showEmail);
  if (!list) {
    return NextResponse.json({ error: "イベントが見つかりません" }, { status: 404 });
  }
  const { multiDay } = list;

  const rows: string[] = [
    [
      "メンバー名",
      ...(showEmail ? ["メールアドレス"] : []),
      "種別",
      "回答",
      ...(multiDay ? ["参加日"] : []),
    ].join(","),
  ];
  for (const r of list.rows) {
    rows.push(
      [
        csvEscape(r.name),
        ...(showEmail ? [csvEscape(r.email ?? "")] : []),
        csvEscape(r.kind),
        csvEscape(r.statusLabel),
        ...(multiDay ? [csvEscape(r.days ?? "")] : []),
      ].join(",")
    );
  }

  // Excelでの文字化けを避けるためUTF-8 BOMを付与
  const csv = "﻿" + rows.join("\r\n") + "\r\n";
  const safeTitle = list.event.title.replace(/[\\/:*?"<>|]/g, "_");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pass_${eventId}.csv"; filename*=UTF-8''${encodeURIComponent(
        `${safeTitle}_入館証用`
      )}.csv`,
    },
  });
}
