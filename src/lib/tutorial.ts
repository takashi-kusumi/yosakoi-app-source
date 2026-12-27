// 使い方（チュートリアル）の内容。サーバー・クライアントどちらからも読み込めるように別ファイルにしている。
// 画像は実際のアプリ画面のスクリーンショット（public/tutorial/、スマホ1画面分）。オレンジの枠が操作する場所。

import { features, org } from "@/orgs";

export type Slide = { id: string; image: string; imageAlt: string; title: string; body: string };

const S = (id: string, imageAlt: string, title: string, body: string): Slide => ({
  id,
  image: `/tutorial/${id}.webp`,
  imageAlt,
  title,
  body,
});

/** プロフィールで変更できる項目（団体の設定でオンのものだけ） */
const PROFILE_ITEMS = [
  "名前",
  features.birthDateGender && "生年月日",
  features.category && "区分",
  features.roles && "主な役割",
]
  .filter(Boolean)
  .join("・");

/** メンバー向けの使い方（「使い方」ページにはすべて、Welcomeには主なものだけ表示） */
export const MEMBER_GUIDE: Slide[] = [
  S(
    "home",
    "ホームの予定カードと、参加・調整中・不参加のボタン",
    "ホームで、ボタンを押すだけ",
    "回答が必要な予定がホームの一番上に並びます。カードの「参加」「調整中」「不参加」を押せば回答完了です。"
  ),
  S(
    "bulk",
    "まとめて回答の画面",
    "いくつもあるときは「まとめて回答」",
    "ホームや「予定」タブの「まとめて回答」を押すと、未回答の予定を1画面で選んで、最後に一度に保存できます。"
  ),
  S(
    "detail",
    "予定の詳細画面の、メモ欄と回答ボタン",
    "遅刻・早退はメモを付けて",
    "カードを押すと予定の詳細が開きます。「30分遅れます」などのメモを書いてから回答ボタンを押してください。メモはみんなの参加状況にも表示されます。"
  ),
  ...(features.guests ? [
  S(
    "guest",
    "体験者を追加するフォーム",
    "体験に来る人を追加",
    "体験に来る友だちがいたら、予定の詳細の「体験者を追加」から名前だけで登録できます（体験者のログインは不要です）。"
  ),
  ] : []),
  S(
    "events",
    "予定タブのカレンダー表示と、種類の絞り込み",
    "予定はカレンダーでも確認",
    "「予定」タブでは、カレンダーとリストを切り替えて、これからの予定をすべて見られます。練習・祭りなどの種類でも絞り込めます。"
  ),
  S(
    "badges",
    "画面下のタブと、赤い数字のバッジ",
    "赤い数字は「未対応」のしるし",
    "画面下のタブに赤い数字が付いたら、未回答の予定・未読のお知らせ・未回答のアンケートがあります。"
  ),
  S(
    "profile",
    features.birthDateGender ? "プロフィール画面の名前と生年月日" : "プロフィール画面の名前",
    "登録した内容の変更",
    `右上のアイコンを押すとプロフィールが開きます。${PROFILE_ITEMS}の変更、${org.terms.heading}の確認はここからできます。${
      features.children ? "お子さんと一緒に参加する人は、ここでお子さんを登録すると、予定の詳細で「一緒に参加するお子さん」を選べます。" : ""
    }`
  ),
  S(
    "a2hs",
    "ブラウザの共有ボタンから「ホーム画面に追加」を選ぶ手順",
    "ホーム画面に追加しよう",
    "ブラウザの共有ボタン（Androidはメニュー）から「ホーム画面に追加」を選ぶと、アプリのようにすぐ開けます。"
  ),
];

/** 管理者向けの使い方 */
export const ADMIN_GUIDE: Slide[] = [
  S(
    "admin",
    "管理画面のメニュー",
    "「管理」タブでできること",
    "予定の作成（CSVでの一括登録も）・お知らせ・アンケート・メンバー管理ができます。これからの予定の出欠一覧はCSVでダウンロードできます。"
  ),
  S(
    "admin-event",
    "管理者向けの予定の画面の、編集・複製・CSVなどのボタン",
    "予定ごとの管理",
    "管理画面で予定を押すと、編集・複製・受付の締め切り・CSVダウンロードができます。下のほうには、口頭で聞いた出欠を入力する「代理で回答を入力」もあります。"
  ),
  S(
    "admin-line",
    "LINEに貼る文章を作る画面",
    "LINEに貼る文章を作る",
    "「LINEに貼る文章」を開くと、告知・リマインド・参加者への案内の文章ができます。コピーしてLINEのグループに貼ってください。"
  ),
];

/** Welcome（初回登録）で見せる主な使い方 */
const WELCOME_IDS = ["home", "detail", "guest", "badges", "a2hs"];
export const WELCOME_MEMBER_SLIDES = MEMBER_GUIDE.filter((s) => WELCOME_IDS.includes(s.id));
export const WELCOME_ADMIN_SLIDE = ADMIN_GUIDE[0];
