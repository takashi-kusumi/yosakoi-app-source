import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { resolveAppUrl } from "@/lib/appUrl";
import { importTemplateCsv } from "@/lib/eventImport";

/** 予定の一括登録用のテンプレートCSV（記入例つき） */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.redirect(new URL("/dashboard", resolveAppUrl(request.nextUrl.origin)));
  }
  return new NextResponse(importTemplateCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="events_template.csv"; filename*=UTF-8''${encodeURIComponent("予定一括登録テンプレート.csv")}`,
    },
  });
}
