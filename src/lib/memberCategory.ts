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

/** 区分の基準になる年度（MEMBER_CATEGORY_AS_OF の年。年度が変わったら一緒に更新する） */
export const MEMBER_CATEGORY_SCHOOL_YEAR = 2027;

/**
 * お子さんの区分を、生年月日から決める（基準年度の4月時点の学年で判定）。
 * - 小学1年になる前: 未就学生（基準年度-6 年の4月2日以降に生まれた子）
 * - 小学1年〜高校3年: 小中高生
 * - それより年上: 判定しない（null。管理者が確認する）
 */
export function childCategoryFromBirthDate(birthDate: string | null | undefined): MemberCategory | null {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const y = MEMBER_CATEGORY_SCHOOL_YEAR;
  if (birthDate >= `${y - 6}-04-02`) return "PRESCHOOL";
  if (birthDate >= `${y - 18}-04-02`) return "SCHOOL";
  return null;
}
