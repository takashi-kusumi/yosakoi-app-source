import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { members, memberPrivateInfo, responses } from "@/db/schema";
import { birthDateFromForm, genderFromForm, type Gender } from "@/lib/personalInfo";
import { normalizeEmail } from "@/lib/profile";

// ==================== メンバーのお子さん ====================
// お子さんはログインしない。親が自分のプロフィールから登録し（本名・生年月日・性別・メールアドレス）、
// 予定ごとに「一緒に参加するお子さん」を選ぶ。members には isGuest=true・parentId=親 で保存する
// （isGuest にしておくと、未回答の一覧やメンバー名簿などに出てこない）。

export const MAX_CHILDREN = 10;

export type Child = {
  id: string;
  displayName: string;
  email: string | null;
  birthDate: string | null;
  gender: Gender | null;
  isActive: boolean;
};

/** 親ごとのお子さん（登録順） */
export async function getChildrenByParents(parentIds: string[]): Promise<Map<string, Child[]>> {
  const map = new Map<string, Child[]>();
  if (parentIds.length === 0) return map;
  const rows = await db
    .select({
      id: members.id,
      parentId: members.parentId,
      displayName: members.displayName,
      email: members.guestEmail,
      isActive: members.isActive,
      birthDate: memberPrivateInfo.birthDate,
      gender: memberPrivateInfo.gender,
    })
    .from(members)
    .leftJoin(memberPrivateInfo, eq(memberPrivateInfo.memberId, members.id))
    .where(inArray(members.parentId, parentIds))
    .orderBy(asc(members.createdAt));
  for (const r of rows) {
    const list = map.get(r.parentId!) ?? [];
    list.push({
      id: r.id,
      displayName: r.displayName,
      email: r.email,
      birthDate: r.birthDate,
      gender: r.gender,
      isActive: r.isActive,
    });
    map.set(r.parentId!, list);
  }
  return map;
}

export async function getChildren(parentId: string): Promise<Child[]> {
  return (await getChildrenByParents([parentId])).get(parentId)?.filter((c) => c.isActive) ?? [];
}

/** お子さんの登録フォームを読み取る。姓・名・生年月日・性別は必須、メールアドレスは任意（親と別のアドレス） */
export function childFromForm(
  formData: FormData,
  parentEmail: string | null
): { value?: { displayName: string; birthDate: string; gender: Gender; email: string | null }; error?: string } {
  const clean = (v: FormDataEntryValue | null) => String(v ?? "").replace(/[\s　]+/g, "").slice(0, 15);
  const lastName = clean(formData.get("lastName"));
  const firstName = clean(formData.get("firstName"));
  if (!lastName || !firstName) return { error: "お子さんの姓と名を入力してください" };
  const birthDate = birthDateFromForm(formData);
  if (!birthDate) return { error: "お子さんの生年月日が正しくありません" };
  const gender = genderFromForm(formData);
  if (!gender) return { error: "お子さんの性別を選んでください" };
  const email = normalizeEmail(formData.get("email"));
  if (email === undefined) return { error: "お子さんのメールアドレスの形式が正しくありません" };
  if (email && parentEmail && email.toLowerCase() === parentEmail.toLowerCase()) {
    return { error: "お子さんのメールアドレスは、あなたとは別のアドレスを入力してください（入館証の発行に使います）" };
  }
  return { value: { displayName: `${lastName} ${firstName}`, birthDate, gender, email } };
}

/** その予定での、お子さんごとの回答（参加しているお子さんだけ） */
export async function getChildResponses(eventId: string, childIds: string[]) {
  if (childIds.length === 0) return new Map<string, { role: string | null; roleOther: string | null }>();
  const rows = await db
    .select({ memberId: responses.memberId, status: responses.status, role: responses.role, roleOther: responses.roleOther })
    .from(responses)
    .where(and(eq(responses.eventId, eventId), inArray(responses.memberId, childIds)));
  return new Map(rows.filter((r) => r.status === "ATTENDING").map((r) => [r.memberId, { role: r.role, roleOther: r.roleOther }]));
}
