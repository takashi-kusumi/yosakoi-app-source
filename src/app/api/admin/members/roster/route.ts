import { csvCell } from "@/lib/csv";
import { NextRequest, NextResponse } from "next/server";
import { features } from "@/orgs";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { resolveAppUrl } from "@/lib/appUrl";
import { jstTodayKey } from "@/lib/calendar";
import { getAddresses } from "@/lib/personalInfo";
import { memberCategoryLabel } from "@/lib/memberCategory";
import { NICKNAME_HEADER, splitFullName } from "@/lib/profile";
import { memberColumns } from "@/lib/memberName";

/** 練習場所（公共施設）の団体登録に使う名簿CSV（姓・名・自己紹介の名前・住民票の住所・勤務地）。名前は姓と名の2列（スペースの無い名前は、全体を姓に入れて名は空）。管理者だけがダウンロードできる */

export async function GET(request: NextRequest) {
  if (!features.address) {
    const url = new URL("/dashboard", resolveAppUrl(request.nextUrl.origin));
    url.searchParams.set("error", "この団体では、住まい・勤務地を集めていないため、団体登録用の名簿は使えません");
    return NextResponse.redirect(url);
  }
  try {
    await requireAdmin();
  } catch {
    const url = new URL("/dashboard", resolveAppUrl(request.nextUrl.origin));
    url.searchParams.set("error", "管理者のみ操作できます");
    return NextResponse.redirect(url);
  }

  const list = await db
    .select(memberColumns)
    .from(members)
    .where(and(eq(members.isActive, true), eq(members.isGuest, false), eq(members.isApproved, true)))
    .orderBy(asc(members.createdAt));
  const addresses = await getAddresses(list.map((m) => m.id));

  const rows = [
    ["姓", "名", NICKNAME_HEADER, "メンバー区分", "住所（都道府県）", "住所（市区町村）", "勤務地（都道府県）", "勤務地（市区町村）", "権限"].join(","),
  ];
  for (const m of list) {
    const a = addresses.get(m.id);
    const home = a?.home;
    const work = a?.work;
    const { last, first } = splitFullName(m.displayName);
    rows.push(
      [
        csvCell(last),
        csvCell(first),
        csvCell(m.nickname ?? ""),
        memberCategoryLabel(m.memberCategory) ?? "未登録",
        home ? csvCell(home.prefecture) : "未登録",
        home ? csvCell(home.city) : "",
        work ? csvCell(work.prefecture) : "未登録",
        work ? csvCell(work.city) : "",
        m.role === "ADMIN" ? "管理者" : "メンバー",
      ].join(",")
    );
  }

  const csv = "﻿" + rows.join("\r\n") + "\r\n";
  const today = jstTodayKey();
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="roster_${today}.csv"; filename*=UTF-8''${encodeURIComponent(`団体登録用名簿_${today}.csv`)}`,
      "Cache-Control": "no-store",
    },
  });
}
