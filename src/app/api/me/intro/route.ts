import { NextRequest } from "next/server";
import { db } from "@/db";
import { memberIntros } from "@/db/schema";
import { getLoggedInMember } from "@/lib/auth";
import { redirectWithMessage } from "@/lib/formRedirect";
import { getIntro, introFromForm } from "@/lib/intro";

/** 自分の自己紹介を保存する（承認待ちの人も書ける。承認されるまで、ほかのメンバーには見えない） */
export async function POST(request: NextRequest) {
  const member = await getLoggedInMember();
  if (!member) return redirectWithMessage(request, "/login");
  if (member.isGuest) return redirectWithMessage(request, "/dashboard", { error: "この操作はできません" });

  const formData = await request.formData();
  const parsed = introFromForm(formData, !!(await getIntro(member.id))?.hasPhoto);
  const formPage = member.isApproved ? "/me/intro" : "/pending";
  if (!parsed.value) return redirectWithMessage(request, formPage, { error: parsed.error ?? "入力が正しくありません" });

  const photo = parsed.photo === undefined ? {} : { photoBase64: parsed.photo };
  await db
    .insert(memberIntros)
    .values({ memberId: member.id, ...parsed.value, ...photo })
    .onConflictDoUpdate({
      target: memberIntros.memberId,
      set: { ...parsed.value, ...photo, updatedAt: new Date() },
    });
  if (!member.isApproved) {
    return redirectWithMessage(request, "/pending", { ok: "自己紹介を保存しました（承認されると、メンバー紹介に表示されます）" });
  }
  return redirectWithMessage(request, `/members/${member.id}`, { ok: "自己紹介を保存しました" });
}
