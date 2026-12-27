import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getLoggedInMember } from "@/lib/auth";
import { resolveAppUrl } from "@/lib/appUrl";
import { org } from "@/orgs";

/** 規約の原本PDF（団体ごとの設定にあるファイル。content/ の下）。ログインしている人だけが開ける（初回登録で同意してもらうため、承認がまだの人も開ける） */
export async function GET(request: NextRequest) {
  const member = await getLoggedInMember();
  if (!member) {
    return NextResponse.redirect(new URL("/login", resolveAppUrl(request.nextUrl.origin)));
  }
  if (!org.terms.pdfFile) {
    return new NextResponse("規約のPDFはありません", { status: 404 });
  }
  const pdf = await readFile(path.join(process.cwd(), "content", org.terms.pdfFile));
  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="terms.pdf"; filename*=UTF-8''${encodeURIComponent(org.terms.pdfDownloadName)}`,
      "Cache-Control": "private, no-cache",
    },
  });
}
