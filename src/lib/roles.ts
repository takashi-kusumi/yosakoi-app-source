// お祭りに参加するときの役割。サーバー・クライアントどちらからも使える。
import { org } from "@/orgs";

/** 役割の一覧（団体ごとの設定 src/orgs/ にある） */
export const FESTIVAL_ROLES = org.festivalRoles;

export type FestivalRole = string;

export const MAX_ROLE_OTHER_LENGTH = 30;

/** 役割を選べる予定か（種類が FESTIVAL で、役割の機能がオンの団体だけ） */
export function hasRoles(event: { type: string }): boolean {
  return org.features.roles && event.type === "FESTIVAL";
}

export function isFestivalRole(v: unknown): v is FestivalRole {
  return FESTIVAL_ROLES.some((r) => r.value === v);
}

/** 一覧などに出す短い表示（その他は記入された内容） */
export function roleShortLabel(role: string | null | undefined, roleOther?: string | null): string | null {
  if (!role) return null;
  if (role === "OTHER") return roleOther ? `その他: ${roleOther}` : "その他";
  return FESTIVAL_ROLES.find((r) => r.value === role)?.short ?? null;
}

/** CSVなどに出す正式な表示 */
export function roleLabel(role: string | null | undefined, roleOther?: string | null): string {
  if (!role) return "";
  if (role === "OTHER") return roleOther ? `その他（${roleOther}）` : "その他";
  return FESTIVAL_ROLES.find((r) => r.value === role)?.label ?? "";
}

/**
 * フォームの役割（role / roleOther）を読み取る。
 * - role の欄が無いフォーム（ホームのクイック回答など）は undefined（今の役割を残す）
 * - その他を選んで内容が空ならエラー
 */
export function parseRoleForm(formData: FormData): {
  role?: { role: string | null; roleOther: string | null };
  error?: string;
} {
  if (!formData.has("role")) return {};
  return parseRoleValues(formData.get("role"), formData.get("roleOther"));
}

/** 役割と「その他」の内容を検証する（まとめて回答では予定ごとに別の欄名で送られるため、値で受け取る版） */
export function parseRoleValues(
  roleValue: FormDataEntryValue | null,
  otherValue: FormDataEntryValue | null
): { role?: { role: string | null; roleOther: string | null }; error?: string } {
  const v = String(roleValue || "");
  if (!v) return { role: { role: null, roleOther: null } };
  if (!isFestivalRole(v)) return { error: "役割が正しくありません" };
  if (v !== "OTHER") return { role: { role: v, roleOther: null } };
  const other = String(otherValue || "").trim().slice(0, MAX_ROLE_OTHER_LENGTH);
  if (!other) return { error: "「その他」の役割を入力してください" };
  return { role: { role: v, roleOther: other } };
}
