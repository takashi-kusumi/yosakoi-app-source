// 自己紹介の入力項目（サーバー・クライアントどちらからも使える）
import { org } from "@/orgs";

export const INTRO_LIMITS = {
  nickname: 10,
  reason: 80,
  job: 40,
  mainRole: 30,
  message: 80,
} as const;

/** メインの役割の入力候補（自由に書いてもよい） */
export const MAIN_ROLE_SUGGESTIONS = org.intro.mainRoleSuggestions;

/**
 * 入部年度の選択肢（新しい順）。年度は4月から翌年3月まで。
 * 年度の途中で、次の年度の部員として入る人もいるので、次の年度まで選べる（2026年12月なら2027年度まで）。
 */
export function joinedYearOptions(): number[] {
  const [year, month] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit" })
    .format(new Date())
    .split("-")
    .map(Number);
  const nextFiscalYear = (month >= 4 ? year : year - 1) + 1;
  return Array.from({ length: nextFiscalYear - 2010 + 1 }, (_, i) => nextFiscalYear - i);
}

export type IntroView = {
  memberId: string;
  realName: string;
  nickname: string;
  joinedYear: number | null;
  reason: string | null;
  job: string | null;
  mainRole: string | null;
  message: string | null;
  /** 写真のURL（無ければ null） */
  photoUrl: string | null;
};
