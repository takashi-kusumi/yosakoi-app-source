import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { resolveAppUrl } from "@/lib/appUrl";
import { getUpcomingTable } from "@/lib/upcomingTable";

/**
 * これからの予定をまとめた出欠一覧のCSV（管理者のみ）。表の中身は @/lib/upcomingTable（画面と共通）。
 * ?type=PRACTICE などで予定の種類を絞り込める。
 */

function cell(value: string): string {
  // Excelで数式として解釈されないようにする（=、+、@ で始まる名前や予定名など）
  let v = /^[=+@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(v)) v = `"${v.replace(/"/g, '""')}"`;
  return v;
}

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    const url = new URL("/dashboard", resolveAppUrl(request.nextUrl.origin));
    url.searchParams.set("error", "管理者のみ操作できます");
    return NextResponse.redirect(url);
  }

  const { rows, todayKey } = await getUpcomingTable(request.nextUrl.searchParams.get("type") ?? "");

  // Excelでの文字化けを避けるためUTF-8 BOMを付ける
  const csv = "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
  const name = `これからの予定_${todayKey}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="upcoming_${todayKey}.csv"; filename*=UTF-8''${encodeURIComponent(name)}`,
    },
  });
}
