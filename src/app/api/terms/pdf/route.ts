import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentMember } from "@/lib/auth";
import { resolveAppUrl } from "@/lib/appUrl";

/** 規約の原本PDF（content/club-terms.pdf）。ログインしているメンバーだけが開ける */
export async function GET(request: NextRequest) {
  const member = await getCurrentMember();
  if (!member) {
    return NextResponse.redirect(new URL("/login", resolveAppUrl(request.nextUrl.origin)));
  }
  const pdf = await readFile(path.join(process.cwd(), "content", "club-terms.pdf"));
  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="club-terms.pdf"; filename*=UTF-8''${encodeURIComponent("ソフトバンクよさこい部_規約.pdf")}`,
      "Cache-Control": "private, no-cache",
    },
  });
}
