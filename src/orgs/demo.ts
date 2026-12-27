import type { OrgConfig } from "./types";

/**
 * デモ用の団体「よさこいチーム」の設定（画面写真・動画を撮るためのもの。架空のチーム）。
 * 本物の団体の設定は src/orgs/yosakoi/ にある。このファイルには、本物の名前・口座・規約は入れない。
 * 使い方は docs/demo-env.md を見る。
 */
export const demo: OrgConfig = {
  id: "demo",
  name: "よさこいチーム",
  shortName: "よさこいチーム",
  description: "練習とイベントの出欠をかんたんに管理するチームアプリ",
  themeColor: "#c2410c",
  introLogo: "/intro-logo.png",
  eventTypeLabels: {
    PRACTICE: "練習",
    FESTIVAL: "よさこい祭り",
    PARTY: "飲み会・イベント",
  },
  defaultPaymentInfo: ["サンプル銀行", "さくら支店", "(普通)1234567", "よさこいチーム"].join("\n"),
  festivalRoles: [
    // PERFORMER は以前「演者（踊り子/中旗/道具演出）」だった（分ける前に回答した人は「演者（踊り子）」として表示される）
    { value: "PERFORMER", label: "演者（踊り子）", short: "踊り子" },
    { value: "PERFORMER_PROPS", label: "演者（中旗や道具演出など）", short: "中旗・道具" },
    { value: "BIG_FLAG", label: "専門職（大旗）", short: "大旗" },
    { value: "SINGER_MC", label: "専門職（歌手/MC）", short: "歌手/MC" },
    { value: "SUPPORT", label: "サポート（給水・鳴子拾い等）", short: "サポート" },
    { value: "PHOTO", label: "サポート（撮影）", short: "撮影" },
    { value: "CHEER", label: "応援", short: "応援" },
    { value: "OTHER", label: "その他", short: "その他" },
  ],
  // 年度の主な役割（初回登録で選ぶ）。scripts/demo/update.sql が、デモ用のメンバーにこの value を入れる
  plannedRoles: {
    yearLabel: "2027年度",
    list: [
      { value: "DANCER", label: "踊り子" },
      { value: "FLAG", label: "旗士" },
      { value: "SUPPORT", label: "サポート", note: "道具・給水など" },
      { value: "PHOTO", label: "撮影" },
      { value: "SINGER_MC", label: "MC・歌い手" },
    ],
  },
  categories: {
    asOf: "2027年4月",
    schoolYear: 2027,
    list: [
      { value: "GENERAL", label: "一般" },
      { value: "UNIVERSITY", label: "大学生" },
      { value: "SCHOOL", label: "小中高生" },
      { value: "PRESCHOOL", label: "未就学生" },
    ],
    childPreschool: "PRESCHOOL",
    childSchool: "SCHOOL",
  },
  ownTeamKeyword: "よさこいチーム",
  partialApprovers: ["リーダー", "サブリーダー"],
  terms: {
    version: "demo-1",
    heading: "規約",
    summary: "利用規約",
    versionLabel: "デモ規約（Ver1）",
    title: "よさこいチーム 利用規約",
    documents: [{ title: "よさこいチーム 利用規約", intro: ["これはデモ用の規約です。"], sections: [{ heading: "＜基本のルール＞", body: ["1. 活動に必要な範囲で、個人情報を使います。"] }] }],
    pdfFile: null,
    pdfDownloadName: "よさこいチーム_規約.pdf",
  },
  intro: {
    mainRoleSuggestions: ["踊り子", "中旗", "道具演出", "大旗", "歌い手", "MC", "サポート", "カメラマン", "衣装"],
    examples: { nickname: "ひなた", reason: "友だちに誘われて！", job: "会社員", mainRole: "踊り子", noticeTitle: "よさこい祭り 集合場所のお知らせ" },
  },
  tutorialImages: true,
  loginMethods: ["google"],
  firstAdmin: "firstLogin",
  demoMode: true,
  features: {
    passIssuer: true,
    csvEmail: true,
    birthDateGender: true,
    address: true,
    category: true,
    children: true,
    guests: true,
    roles: true,
    partialDays: true,
    daySchedule: true,
    furiVideo: true,
    fees: true,
  },
};
