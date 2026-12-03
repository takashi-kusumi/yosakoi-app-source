// よさこい祭りに参加するときの役割。サーバー・クライアントどちらからも使える。

export const FESTIVAL_ROLES = [
  // PERFORMER は以前「演者（踊り子/中旗/道具演出）」だった（分ける前に回答した人は「演者（踊り子）」として表示される）
  { value: "PERFORMER", label: "演者（踊り子）", short: "踊り子" },
  { value: "PERFORMER_PROPS", label: "演者（中旗や道具演出など）", short: "中旗・道具" },
  { value: "BIG_FLAG", label: "専門職（大旗）", short: "大旗" },
  { value: "SINGER_MC", label: "専門職（歌手/MC）", short: "歌手/MC" },
  { value: "SUPPORT", label: "サポート（給水・鳴子拾い等）", short: "サポート" },
  { value: "PHOTO", label: "サポート（撮影）", short: "撮影" },
  { value: "CHEER", label: "応援", short: "応援" },
  { value: "OTHER", label: "その他", short: "その他" },
] as const;

export type FestivalRole = (typeof FESTIVAL_ROLES)[number]["value"];

export const MAX_ROLE_OTHER_LENGTH = 30;

/** 役割を選べる予定か（よさこい祭りだけ） */
export function hasRoles(event: { type: string }): boolean {
  return event.type === "FESTIVAL";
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
