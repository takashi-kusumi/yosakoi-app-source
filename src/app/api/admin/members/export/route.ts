import { csvCell } from "@/lib/csv";
import { NextRequest, NextResponse } from "next/server";
import { features } from "@/orgs";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { getCurrentMember } from "@/lib/auth";
import { resolveAppUrl } from "@/lib/appUrl";
import { jstTodayKey } from "@/lib/calendar";
import { ageOf, canViewPersonalInfo, GENDER_LABEL, getCurrentTermsAgreements, getPrivateInfos } from "@/lib/personalInfo";
import { getChildrenByParents } from "@/lib/children";
import { childCategoryFromBirthDate, memberCategoryLabel } from "@/lib/memberCategory";
import { NICKNAME_HEADER, splitFullName } from "@/lib/profile";
import { memberColumns } from "@/lib/memberName";

/** 名前を「姓」「名」の2つのセルにする（スペースの無い名前は、全体を姓に入れて名は空） */
const nameCells = (name: string) => {
  const { last, first } = splitFullName(name);
  return [csvCell(last), csvCell(first)];
};

/**
 * 保険の加入手続き用のメンバー名簿CSV（姓・名・自己紹介の名前・生年月日など）。メンバーのお子さんも、親のすぐ下に並べる。
 * ダウンロードできるのは、生年月日の閲覧権限を持つ管理者だけ。
 */

const ymd = (d: Date) =>
  new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

export async function GET(request: NextRequest) {
  const me = await getCurrentMember();
  if (!features.birthDateGender) {
    const url = new URL("/dashboard", resolveAppUrl(request.nextUrl.origin));
    url.searchParams.set("error", "この団体では、生年月日と性別を集めていないため、保険用の名簿は使えません");
    return NextResponse.redirect(url);
  }
  if (!(await canViewPersonalInfo(me))) {
    const url = new URL("/dashboard", resolveAppUrl(request.nextUrl.origin));
    url.searchParams.set("error", "この名簿をダウンロードできるのは、生年月日の閲覧権限を持つ管理者だけです");
    return NextResponse.redirect(url);
  }

  const list = await db
    .select(memberColumns)
    .from(members)
    .where(and(eq(members.isActive, true), eq(members.isGuest, false), eq(members.isApproved, true)))
    .orderBy(asc(members.createdAt));
  const ids = list.map((m) => m.id);
  const [infos, agreements, childrenByParent] = await Promise.all([
    getPrivateInfos(ids),
    getCurrentTermsAgreements(ids),
    getChildrenByParents(ids),
  ]);

  const rows = [["姓", "名", NICKNAME_HEADER, "生年月日", "年齢", "性別", "メールアドレス", "メンバー区分", "区分", "規約の同意日"].join(",")];
  for (const m of list) {
    const info = infos.get(m.id);
    const b = info?.birthDate;
    const agreedAt = agreements.get(m.id);
    rows.push(
      [
        ...nameCells(m.displayName),
        csvCell(m.nickname ?? ""),
        b ? b.replace(/-/g, "/") : "未登録",
        b ? String(ageOf(b)) : "",
        info?.gender ? GENDER_LABEL[info.gender] : "未登録",
        csvCell(m.googleEmail ?? ""),
        memberCategoryLabel(m.memberCategory) ?? "未登録",
        m.role === "ADMIN" ? "管理者" : "メンバー",
        agreedAt ? ymd(agreedAt) : "未同意",
      ].join(",")
    );
    // お子さん（規約は親が保護者として同意）
    for (const c of (childrenByParent.get(m.id) ?? []).filter((c) => c.isActive)) {
      const cb = c.birthDate;
      rows.push(
        [
          ...nameCells(c.displayName),
          "",
          cb ? cb.replace(/-/g, "/") : "未登録",
          cb ? String(ageOf(cb)) : "",
          c.gender ? GENDER_LABEL[c.gender] : "未登録",
          csvCell(c.email ?? ""),
          // お子さんの区分は生年月日から自動で判定する
          csvCell(memberCategoryLabel(childCategoryFromBirthDate(cb)) ?? "要確認"),
          csvCell(`子ども（保護者: ${m.displayName}）`),
          agreedAt ? `${ymd(agreedAt)}（保護者）` : "未同意",
        ].join(",")
      );
    }
  }

  const csv = "﻿" + rows.join("\r\n") + "\r\n";
  const today = jstTodayKey();
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="members_${today}.csv"; filename*=UTF-8''${encodeURIComponent(`保険用名簿_${today}.csv`)}`,
      "Cache-Control": "no-store",
    },
  });
}
