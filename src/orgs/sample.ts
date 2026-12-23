import type { OrgConfig } from "./types";

/**
 * サンプル団体の設定。新しい団体を足すときは、このファイルをコピーして値を書き換える。
 * 他の団体の初期値は、すべて「必要な機能だけオン」にしてある（生年月日・性別、住まい・勤務地、
 * 入館証、役割、片日参加はオフ。区分・お子さん・体験者はオン）。
 * 動作確認にも使う（環境変数 NEXT_PUBLIC_ORG_ID=sample）。
 */
export const sample: OrgConfig = {
  id: "sample",
  name: "サンプル団体",
  shortName: "サンプル",
  description: "練習とイベントの出欠をかんたんに管理するチームアプリ",
  themeColor: "#0369a1",
  introLogo: "/intro-logo.png",
  eventTypeLabels: {
    PRACTICE: "練習",
    FESTIVAL: "大会",
    PARTY: "飲み会・イベント",
  },
  defaultPaymentInfo: "",
  festivalRoles: [{ value: "OTHER", label: "その他", short: "その他" }],
  plannedRoles: { yearLabel: "2027年度", list: [] },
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
  ownTeamKeyword: "サンプルよさこい",
  partialApprovers: [],
  terms: {
    version: "sample-1",
    heading: "規約",
    summary: "利用規約",
    versionLabel: "サンプル規約（Ver1）",
    title: "サンプル団体 利用規約",
    documents: [
      {
        title: "サンプル団体 利用規約",
        intro: ["これはサンプルの規約です。団体ごとに用意した規約に差し替えてください。"],
        sections: [{ heading: "＜基本のルール＞", body: ["1. 団体の活動に必要な範囲で、個人情報を使います。"] }],
      },
    ],
    pdfFile: null,
    pdfDownloadName: "サンプル団体_規約.pdf",
  },
  intro: {
    mainRoleSuggestions: ["メンバー", "サポート"],
    examples: { nickname: "たろう", reason: "友だちに誘われて！", job: "会社員", mainRole: "メンバー", noticeTitle: "大会の集合場所のお知らせ" },
  },
  tutorialImages: false,
  loginMethods: ["google"],
  firstAdmin: "email",
  features: {
    passIssuer: false,
    csvEmail: false,
    birthDateGender: false,
    address: false,
    category: true,
    children: true,
    guests: true,
    roles: false,
    partialDays: false,
    daySchedule: true,
    furiVideo: true,
    fees: false,
  },
};
