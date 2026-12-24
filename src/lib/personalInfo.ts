import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { members, memberPrivateInfo, termsAgreements } from "@/db/schema";
import { jstTodayKey } from "@/lib/calendar";
import { newId } from "@/lib/id";
import { TERMS_VERSION } from "@/lib/terms";
import { features } from "@/orgs";
import type { Address } from "@/lib/address";

type MemberLike = {
  id: string;
  role: "ADMIN" | "MEMBER";
  isActive: boolean;
  isGuest: boolean;
  canViewPersonalInfo: boolean;
};

// ==================== 生年月日 ====================
// 保険の加入手続きに使う個人情報（生年月日・性別）。閲覧できるのは本人と、閲覧権限を持つ管理者だけ。

/** フォームの生年月日（"YYYY-MM-DD"）を検証する。実在しない日付・未来・1900年より前は null */
export function normalizeBirthDate(value: FormDataEntryValue | null): string | null {
  const v = String(value ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return null;
  if (v < "1900-01-01" || v > jstTodayKey()) return null;
  return v;
}

/** BirthDateSelect の3つのプルダウン（年・月・日）から "YYYY-MM-DD" を作って検証する */
export function birthDateFromForm(formData: FormData): string | null {
  const y = String(formData.get("birthYear") ?? "");
  const m = String(formData.get("birthMonth") ?? "");
  const d = String(formData.get("birthDay") ?? "");
  if (!/^\d{4}$/.test(y) || !/^\d{1,2}$/.test(m) || !/^\d{1,2}$/.test(d)) return null;
  return normalizeBirthDate(`${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`);
}

/** 今日（JST）時点の満年齢 */
export function ageOf(birthDate: string): number {
  const today = jstTodayKey();
  const [by, bm, bd] = birthDate.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
}

/** 「1990/4/1（36歳）」 */
export function formatBirthDate(birthDate: string): string {
  const [y, m, d] = birthDate.split("-").map(Number);
  return `${y}/${m}/${d}（${ageOf(birthDate)}歳）`;
}

// ==================== 性別 ====================

export type Gender = "MALE" | "FEMALE";
export const GENDER_LABEL: Record<Gender, string> = { MALE: "男", FEMALE: "女" };

export function genderFromForm(formData: FormData): Gender | null {
  const v = formData.get("gender");
  return v === "MALE" || v === "FEMALE" ? v : null;
}

// ==================== 保存・読み込み ====================

export type PrivateInfo = {
  birthDate: string;
  gender: Gender | null;
  prefecture: string | null;
  city: string | null;
  workPrefecture: string | null;
  workCity: string | null;
};

export async function getPrivateInfo(memberId: string): Promise<PrivateInfo | null> {
  const [row] = await db
    .select({
      birthDate: memberPrivateInfo.birthDate,
      gender: memberPrivateInfo.gender,
      prefecture: memberPrivateInfo.prefecture,
      city: memberPrivateInfo.city,
      workPrefecture: memberPrivateInfo.workPrefecture,
      workCity: memberPrivateInfo.workCity,
    })
    .from(memberPrivateInfo)
    .where(eq(memberPrivateInfo.memberId, memberId))
    .limit(1);
  return row ?? null;
}

export async function getPrivateInfos(memberIds: string[]): Promise<Map<string, PrivateInfo>> {
  if (memberIds.length === 0) return new Map();
  const rows = await db
    .select()
    .from(memberPrivateInfo)
    .where(inArray(memberPrivateInfo.memberId, memberIds));
  return new Map(
    rows.map((r) => [
      r.memberId,
      {
        birthDate: r.birthDate,
        gender: r.gender,
        prefecture: r.prefecture,
        city: r.city,
        workPrefecture: r.workPrefecture,
        workCity: r.workCity,
      },
    ])
  );
}

export type MemberAddresses = { home: Address | null; work: Address | null };

/** 住まい（住民票の住所）と勤務地（都道府県・市区町村）だけを読み込む。生年月日の閲覧権限が無い管理者にも見せてよい情報 */
export async function getAddresses(memberIds: string[]): Promise<Map<string, MemberAddresses>> {
  if (memberIds.length === 0) return new Map();
  const rows = await db
    .select({
      memberId: memberPrivateInfo.memberId,
      prefecture: memberPrivateInfo.prefecture,
      city: memberPrivateInfo.city,
      workPrefecture: memberPrivateInfo.workPrefecture,
      workCity: memberPrivateInfo.workCity,
    })
    .from(memberPrivateInfo)
    .where(inArray(memberPrivateInfo.memberId, memberIds));
  return new Map(
    rows.map((r) => [
      r.memberId,
      {
        home: r.prefecture && r.city ? { prefecture: r.prefecture, city: r.city } : null,
        work: r.workPrefecture && r.workCity ? { prefecture: r.workPrefecture, city: r.workCity } : null,
      },
    ])
  );
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** 生年月日・性別・住まい・勤務地を保存する。指定した項目だけ更新する（生年月日がまだ無い人は、生年月日の指定が必須） */
export async function savePrivateInfo(
  memberId: string,
  info: {
    birthDate?: string;
    gender?: Gender;
    prefecture?: string | null;
    city?: string | null;
    workPrefecture?: string | null;
    workCity?: string | null;
  },
  tx: Tx | typeof db = db
) {
  const set = { ...info, updatedAt: new Date() };
  if (info.birthDate) {
    await tx
      .insert(memberPrivateInfo)
      .values({
        memberId,
        birthDate: info.birthDate,
        gender: info.gender ?? null,
        prefecture: info.prefecture ?? null,
        city: info.city ?? null,
        workPrefecture: info.workPrefecture ?? null,
        workCity: info.workCity ?? null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({ target: memberPrivateInfo.memberId, set });
  } else {
    await tx.update(memberPrivateInfo).set(set).where(eq(memberPrivateInfo.memberId, memberId));
  }
}

// ==================== 利用規約への同意 ====================

/** 今の版の利用規約に同意した日時（未同意なら null） */
export async function getCurrentTermsAgreement(memberId: string): Promise<Date | null> {
  const [row] = await db
    .select({ agreedAt: termsAgreements.agreedAt })
    .from(termsAgreements)
    .where(and(eq(termsAgreements.memberId, memberId), eq(termsAgreements.version, TERMS_VERSION)))
    .limit(1);
  return row?.agreedAt ?? null;
}

/** メンバーごとの、今の版への同意日時 */
export async function getCurrentTermsAgreements(memberIds: string[]): Promise<Map<string, Date>> {
  if (memberIds.length === 0) return new Map();
  const rows = await db
    .select()
    .from(termsAgreements)
    .where(and(inArray(termsAgreements.memberId, memberIds), eq(termsAgreements.version, TERMS_VERSION)));
  return new Map(rows.map((r) => [r.memberId, r.agreedAt]));
}

export async function recordTermsAgreement(memberId: string, tx: Tx | typeof db = db) {
  await tx
    .insert(termsAgreements)
    .values({ id: newId(), memberId, version: TERMS_VERSION, agreedAt: new Date() })
    .onConflictDoNothing();
}

/** ログイン済みのメンバーに、まだ足りない登録（生年月日・性別・年度の主な役割・規約への同意） */
export async function getMissingRegistration(member: { id: string; plannedRole: string | null }) {
  const [info, agreedAt] = await Promise.all([getPrivateInfo(member.id), getCurrentTermsAgreement(member.id)]);
  return {
    // 団体の設定（src/orgs/）でオフの項目は、聞かない
    needsBirthDate: features.birthDateGender && !info?.birthDate,
    needsGender: features.birthDateGender && !info?.gender,
    needsAddress: features.address && (!info?.prefecture || !info?.city),
    needsWorkAddress: features.address && (!info?.workPrefecture || !info?.workCity),
    needsPlannedRole: features.roles && !member.plannedRole,
    needsTerms: !agreedAt,
  };
}

// ==================== 個人情報（生年月日）を見られる人 ====================

/**
 * 生年月日などの個人情報を閲覧できるか。管理者で、かつ閲覧の権限を持つ人だけ。
 * まだ誰も権限を持っていない場合（この機能を入れた直後）は、最初にログインした管理者に自動で権限を付ける。
 */
export async function canViewPersonalInfo(member: MemberLike | null): Promise<boolean> {
  if (!features.birthDateGender) return false;
  if (!member || member.role !== "ADMIN" || !member.isActive || member.isGuest) return false;
  if (member.canViewPersonalInfo) return true;

  const holders = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.canViewPersonalInfo, true), eq(members.role, "ADMIN"), eq(members.isActive, true)))
    .limit(1);
  if (holders.length > 0) return false;

  const [firstAdmin] = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.role, "ADMIN"), eq(members.isActive, true), eq(members.isGuest, false)))
    .orderBy(asc(members.createdAt))
    .limit(1);
  if (firstAdmin?.id !== member.id) return false;

  await db.update(members).set({ canViewPersonalInfo: true }).where(eq(members.id, member.id));
  return true;
}
