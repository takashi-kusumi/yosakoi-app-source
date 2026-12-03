// メンバー区分（初回登録で選んでもらう。会費や団体登録などの確認に使う）。サーバー・クライアントどちらからも使える。

/** 区分を選ぶ基準の時点（年度が変わったらここを更新する） */
export const MEMBER_CATEGORY_AS_OF = "2027年4月";

export const MEMBER_CATEGORIES = [
  { value: "SB", label: "一般（SB社）" },
  { value: "GENERAL", label: "一般（SB社以外）" },
  { value: "UNIVERSITY", label: "大学生" },
  { value: "SCHOOL", label: "小中高生" },
  { value: "PRESCHOOL", label: "未就学生" },
] as const;

export type MemberCategory = (typeof MEMBER_CATEGORIES)[number]["value"];

export function memberCategoryLabel(v: string | null | undefined): string | null {
  return MEMBER_CATEGORIES.find((c) => c.value === v)?.label ?? null;
}

export function memberCategoryFromForm(formData: FormData): MemberCategory | null {
  const v = formData.get("memberCategory");
  return MEMBER_CATEGORIES.some((c) => c.value === v) ? (v as MemberCategory) : null;
}
