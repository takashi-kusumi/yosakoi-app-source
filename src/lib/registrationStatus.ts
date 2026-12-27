import "server-only";
import { db } from "@/db";
import { members, memberPrivateInfo } from "@/db/schema";
import { memberColumns } from "@/lib/memberName";
import { and, asc, eq, inArray } from "drizzle-orm";
import { getCurrentTermsAgreements } from "@/lib/personalInfo";
import { PLANNED_ROLE_YEAR } from "@/lib/plannedRole";
import { features } from "@/orgs";

/**
 * 管理者向け: メンバーの登録状況（何が未登録か）。対象は利用中のメンバー（お子さん・体験参加の人は除く）。
 * 生年月日・性別は「登録してあるかどうか」だけを見る（値は返さない）ので、閲覧権限のない管理者も使える。
 */
export type RegistrationItem = "onboarding" | "birthGender" | "plannedRole" | "terms" | "home" | "work";

const ALL_REGISTRATION_ITEMS: { key: RegistrationItem; label: string; note: string }[] = [
  { key: "onboarding", label: "初回登録が終わっていない", note: "ログインしたものの、名前などの初回登録を最後まで済ませていない人です。" },
  { key: "birthGender", label: "生年月日・性別が未登録", note: "次にアプリを開いたときに入力画面が出ます。" },
  { key: "plannedRole", label: `${PLANNED_ROLE_YEAR}の主な役割が未回答`, note: "次にアプリを開いたときに質問が出ます。" },
  { key: "terms", label: "規約に未同意", note: "次にアプリを開いたときに同意画面が出ます。" },
  { key: "home", label: "住民票の住所が未登録", note: "任意の項目です。団体登録に必要なら本人にお願いしてください。" },
  { key: "work", label: "勤務地が未登録", note: "任意の項目です。団体登録に必要なら本人にお願いしてください。" },
];

/** 団体の設定（src/orgs/）でオンの項目だけ */
export const REGISTRATION_ITEMS = ALL_REGISTRATION_ITEMS.filter((i) => {
  if (i.key === "birthGender") return features.birthDateGender;
  if (i.key === "plannedRole") return features.roles;
  if (i.key === "home" || i.key === "work") return features.address;
  return true;
});

export async function getRegistrationStatus() {
  const list = await db
    .select(memberColumns)
    .from(members)
    .where(and(eq(members.isActive, true), eq(members.isGuest, false), eq(members.isApproved, true)))
    .orderBy(asc(members.createdAt));
  const ids = list.map((m) => m.id);
  const [agreements, infos] = await Promise.all([
    getCurrentTermsAgreements(ids),
    ids.length
      ? db
          .select({
            memberId: memberPrivateInfo.memberId,
            hasBirth: memberPrivateInfo.birthDate,
            gender: memberPrivateInfo.gender,
            prefecture: memberPrivateInfo.prefecture,
            city: memberPrivateInfo.city,
            workPrefecture: memberPrivateInfo.workPrefecture,
            workCity: memberPrivateInfo.workCity,
          })
          .from(memberPrivateInfo)
          .where(inArray(memberPrivateInfo.memberId, ids))
      : Promise.resolve([]),
  ]);
  const infoById = new Map(infos.map((i) => [i.memberId, i]));

  const missingById = new Map<string, RegistrationItem[]>();
  for (const m of list) {
    const info = infoById.get(m.id);
    const missing: RegistrationItem[] = [];
    if (!m.onboardedAt) missing.push("onboarding");
    if (features.birthDateGender && (!info?.hasBirth || !info.gender)) missing.push("birthGender");
    if (features.roles && m.onboardedAt && !m.plannedRole) missing.push("plannedRole");
    if (m.onboardedAt && !agreements.has(m.id)) missing.push("terms");
    if (features.address && (!info?.prefecture || !info.city)) missing.push("home");
    if (features.address && (!info?.workPrefecture || !info.workCity)) missing.push("work");
    missingById.set(m.id, missing);
  }
  return { members: list, missingById };
}

/** 未登録の項目（任意の住所・勤務地は除く）がある人の数（メンバー管理の画面に出す） */
export async function countIncompleteMembers(): Promise<number> {
  const { members: list, missingById } = await getRegistrationStatus();
  return list.filter((m) => (missingById.get(m.id) ?? []).some((k) => k !== "home" && k !== "work")).length;
}
