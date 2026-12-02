import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { members, memberPrivateInfo, termsAgreements } from "@/db/schema";
import { jstTodayKey } from "@/lib/calendar";
import { newId } from "@/lib/id";
import { TERMS_VERSION } from "@/lib/terms";

type MemberLike = {
  id: string;
  role: "ADMIN" | "MEMBER";
  isActive: boolean;
  isGuest: boolean;
  canViewPersonalInfo: boolean;
};

// ==================== 生年月日 ====================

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

export async function getBirthDate(memberId: string): Promise<string | null> {
  const [row] = await db
    .select({ birthDate: memberPrivateInfo.birthDate })
    .from(memberPrivateInfo)
    .where(eq(memberPrivateInfo.memberId, memberId))
    .limit(1);
  return row?.birthDate ?? null;
}

export async function getBirthDates(memberIds: string[]): Promise<Map<string, string>> {
  if (memberIds.length === 0) return new Map();
  const rows = await db
    .select()
    .from(memberPrivateInfo)
    .where(inArray(memberPrivateInfo.memberId, memberIds));
  return new Map(rows.map((r) => [r.memberId, r.birthDate]));
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function saveBirthDate(memberId: string, birthDate: string, tx: Tx | typeof db = db) {
  await tx
    .insert(memberPrivateInfo)
    .values({ memberId, birthDate, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: memberPrivateInfo.memberId,
      set: { birthDate, updatedAt: new Date() },
    });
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

/** ログイン済みのメンバーに、まだ足りない登録（生年月日・規約への同意） */
export async function getMissingRegistration(memberId: string) {
  const [birthDate, agreedAt] = await Promise.all([getBirthDate(memberId), getCurrentTermsAgreement(memberId)]);
  return { needsBirthDate: !birthDate, needsTerms: !agreedAt };
}

// ==================== 個人情報（生年月日）を見られる人 ====================

/**
 * 生年月日などの個人情報を閲覧できるか。管理者で、かつ閲覧の権限を持つ人だけ。
 * まだ誰も権限を持っていない場合（この機能を入れた直後）は、最初にログインした管理者に自動で権限を付ける。
 */
export async function canViewPersonalInfo(member: MemberLike | null): Promise<boolean> {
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
