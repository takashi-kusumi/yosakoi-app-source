// 自己紹介の入力項目（サーバー・クライアントどちらからも使える）

export const INTRO_LIMITS = {
  nickname: 10,
  reason: 80,
  job: 40,
  mainRole: 30,
  message: 80,
} as const;

/** メインの役割の入力候補（自由に書いてもよい） */
export const MAIN_ROLE_SUGGESTIONS = ["踊り子", "中旗", "道具演出", "大旗", "歌い手", "MC", "サポート", "カメラマン", "衣装"];

/** 入部年の選択肢（新しい順） */
export function joinedYearOptions(): number[] {
  const thisYear = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric" }).format(new Date()));
  return Array.from({ length: thisYear - 2010 + 1 }, (_, i) => thisYear - i);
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
