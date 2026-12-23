import type { OrgConfig } from "../types";
import { YOSAKOI_TERMS_DOCUMENTS } from "./terms";

/**
 * ソフトバンクよさこい部の設定。
 *
 * 規約を改定したときは、次の3つをそろえて更新すること。
 *   1. content/club-terms.pdf を新しいPDFに差し替える
 *   2. src/orgs/yosakoi/terms.ts の文章を新しい内容に直す
 *   3. 下の terms.version を新しい版（改定日）に変える
 * 版が変わると、全員が次にアプリを開いたときに、もう一度同意を求められる。
 * （誤字の修正など、同意し直してもらう必要がない変更なら版は変えなくてよい）
 */
export const yosakoi: OrgConfig = {
  id: "yosakoi",
  name: "ソフトバンクよさこい部",
  shortName: "よさこい部",
  description: "練習とイベントの出欠をかんたんに管理するチームアプリ",
  themeColor: "#c2410c",
  introLogo: "/intro-logo.png",
  eventTypeLabels: {
    PRACTICE: "練習",
    FESTIVAL: "よさこい祭り",
    PARTY: "飲み会・イベント",
  },
  feeCategoryAlias: { SB: "GENERAL" },
  feeCategoryColumnLabels: { GENERAL: "一般" },
  defaultPaymentInfo: ["ソフトバンクヨサコイブ", "みずほ銀行", "本所支店", "(普通)2044753"].join("\n"),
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
  plannedRoles: {
    yearLabel: "FY27",
    list: [
      { value: "DANCER", label: "踊り子" },
      { value: "FLAG", label: "旗士" },
      { value: "SUPPORT", label: "サポ", note: "道具/給水等" },
      { value: "PHOTO", label: "撮影" },
      { value: "MANAGER", label: "マネージャー" },
      { value: "SINGER_MC", label: "MC/歌い手" },
    ],
  },
  categories: {
    asOf: "2027年4月",
    schoolYear: 2027,
    list: [
      { value: "SB", label: "一般（SB社）" },
      { value: "GENERAL", label: "一般（SB社以外）" },
      { value: "UNIVERSITY", label: "大学生" },
      { value: "SCHOOL", label: "小中高生" },
      { value: "PRESCHOOL", label: "未就学生" },
    ],
    childPreschool: "PRESCHOOL",
    childSchool: "SCHOOL",
  },
  ownTeamKeyword: "ソフトバンクよさこい部",
  partialApprovers: ["りか", "のりこ", "くすみん"],
  terms: {
    version: "202604-app",
    heading: "部の規約",
    summary: "行動規範と会費の考え方",
    versionLabel: "行動規範（Ver202604）・会費の考え方（Ver202604）",
    title: "ソフトバンクよさこい部 行動規範・会費の考え方",
    documents: YOSAKOI_TERMS_DOCUMENTS,
    pdfFile: "club-terms.pdf",
    pdfDownloadName: "ソフトバンクよさこい部_規約.pdf",
  },
  intro: {
    mainRoleSuggestions: ["踊り子", "中旗", "道具演出", "大旗", "歌い手", "MC", "サポート", "カメラマン", "衣装"],
    examples: { nickname: "くすみん", reason: "Slackの周知を見て！", job: "ソフトバンク 法人営業", mainRole: "踊り子", noticeTitle: "湘南よさこい祭り 集合場所のお知らせ" },
  },
  tutorialImages: true,
  loginMethods: ["google"],
  firstAdmin: "firstLogin",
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
