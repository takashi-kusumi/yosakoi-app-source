// 団体ごとの設定の型。サーバー・クライアントどちらからも読み込める（use client のファイルではないので、定数を import してよい）。
// 新しい団体を足すときは、src/orgs/sample.ts をコピーして値を書き換え、src/orgs/index.ts の一覧に1行足す。

export type TermsSection = {
  /** 章の見出し（その章の最初の条にだけ付ける） */
  chapter?: string;
  heading?: string;
  body: string[];
};

export type TermsDocument = {
  title: string;
  date?: string;
  intro?: string[];
  sections: TermsSection[];
  outro?: string[];
};

export type EventTypeKey = "PRACTICE" | "FESTIVAL" | "PARTY";

export type RoleOption = { value: string; label: string; short: string };
export type CategoryOption = { value: string; label: string };

/** 機能のオン・オフ。false にすると、その機能の画面・CSVの列・サーバーの受け付けがすべて無くなる */
export type OrgFeatures = {
  /** 入館証発行担当の権限と、入館証用リスト（参加・調整中）のCSV */
  passIssuer: boolean;
  /** 出欠CSVにメールアドレスの列を出す（出せるのは、マスター管理者と入館証発行担当だけ） */
  csvEmail: boolean;
  /** 生年月日・性別の収集と、それに関わる画面・CSV（保険の手続き用） */
  birthDateGender: boolean;
  /** 住まい・勤務地の収集と、団体登録用の名簿CSV。birthDateGender が true のときだけ true にできる */
  address: boolean;
  /** メンバーの区分（一般・大学生など） */
  category: boolean;
  /** お子さんの登録と、予定へ一緒に参加する機能 */
  children: boolean;
  /** 体験者（ゲスト）の追加 */
  guests: boolean;
  /** お祭りの役割選び（種類が FESTIVAL の予定だけ） */
  roles: boolean;
  /** 2日間以上のお祭りの片日参加（許可者のチェック付き） */
  partialDays: boolean;
  /** お祭り当日のしおり（当日スケジュール）。ホームの当日表示と、管理者の取り込み画面 */
  daySchedule: boolean;
  /** フリ動画（管理者がアップロードし、ログインしたメンバーが見る。保存先のR2の設定が要る） */
  furiVideo: boolean;
  /** 会費の管理（会計担当が請求を作り、入金をチェックする。メンバーは自分の支払いを見る） */
  fees: boolean;
};

export type OrgConfig = {
  /** 設定の名前（環境変数 NEXT_PUBLIC_ORG_ID と同じ） */
  id: string;
  /** 画面上部・ログイン画面・ブラウザのタブに出る名前 */
  name: string;
  /** ホーム画面に追加したときのアイコンの下の名前 */
  shortName: string;
  description: string;
  /** ブラウザのバーの色 */
  themeColor: string;
  /** 自己紹介カードの角に出すロゴ（public/ からのパス） */
  introLogo: string;
  /** 予定の種類の表示名（内部の値 PRACTICE / FESTIVAL / PARTY は変えない） */
  eventTypeLabels: Record<EventTypeKey, string>;
  /** 会費の金額表で、同じ金額として扱う区分（例: SB社の一般は「一般」と同じ）。キーの区分は、値の区分の列にまとめる */
  feeCategoryAlias?: Record<string, string>;
  /** 会費の金額表の列の名前を、区分の名前の代わりに使うとき */
  feeCategoryColumnLabels?: Record<string, string>;
  /** 会費の請求を作るとき、「振込先・お支払い方法の案内」に最初から入れておく文章（空なら空欄） */
  defaultPaymentInfo: string;
  /** お祭りの役割（features.roles が true のとき使う） */
  festivalRoles: readonly RoleOption[];
  /** 年度の主な役割の希望。初回登録で選ぶ（features.roles が true のとき使う。お祭りごとの役割とは別） */
  plannedRoles: {
    /** 対象の年度（年度が変わったら更新する） */
    yearLabel: string;
    /** note は選択肢の下に小さく出す補足 */
    list: readonly { value: string; label: string; note?: string }[];
  };
  /** 区分（features.category が true のとき使う） */
  categories: {
    /** 区分を選ぶ基準の時点（年度が変わったら更新する） */
    asOf: string;
    /** 区分の基準になる年度（asOf の年） */
    schoolYear: number;
    list: readonly CategoryOption[];
    /** お子さんの区分を生年月日から決めるときの値 */
    childPreschool: string;
    childSchool: string;
  };
  /** 公式の演舞順の表から自チームを見つける言葉（features.daySchedule が true のとき使う。チーム名にこの言葉が入っているセルを自チームとみなす） */
  ownTeamKeyword: string;
  /** 片日参加の許可をとる人の名前（features.partialDays が true のとき使う） */
  partialApprovers: readonly string[];
  /** 規約 */
  terms: {
    /** 版。変えると全員が次にアプリを開いたときに再同意を求められる */
    version: string;
    /** 同意の画面の見出し（例: 部の規約） */
    heading: string;
    /** 同意の画面の説明に出す、規約の呼び方（例: 行動規範と会費の考え方） */
    summary: string;
    versionLabel: string;
    title: string;
    documents: TermsDocument[];
    /** 原本PDFのファイル名（content/ の下）。無ければ null（「PDFで確認」は出さない） */
    pdfFile: string | null;
    pdfDownloadName: string;
  };
  /** 自己紹介の入力のヒント */
  intro: {
    mainRoleSuggestions: readonly string[];
    /** 入力欄の「例: ○○」に出す例（「例: 」は付けずに書く） */
    examples: { nickname: string; reason: string; job: string; mainRole: string; noticeTitle: string };
  };
  /** 使い方に、実際の画面の画像を出す（false なら文章だけ） */
  tutorialImages: boolean;
  /** ログインの方法。いまは google だけ */
  loginMethods: readonly "google"[];
  /**
   * 最初の管理者の決め方。
   * - firstLogin: 最初にログインした人が管理者になる
   * - email: 環境変数 MASTER_ADMIN_EMAIL のメールアドレスの人だけが、最初の管理者になる（他の人は一般メンバー）
   */
  firstAdmin: "firstLogin" | "email";
  /**
   * 画面写真・動画を撮るための「デモ用」の団体だけ true。
   * タップした場所に輪を出し、ログイン画面に「デモ用ログイン」を出す。本番の団体には付けない。
   */
  demoMode?: boolean;
  features: OrgFeatures;
};
