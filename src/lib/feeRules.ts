// 会費の決まりごと（サーバー・ブラウザどちらからも使える。画面の言葉と、金額の計算）
import { org } from "@/orgs";
import type { FeeBreakdownLine, FeePrices } from "@/db/schema";

export const FEE_KINDS = [
  { value: "ANNUAL", label: "年会費", hasEvent: false },
  { value: "FESTIVAL", label: "お祭りの参加費", hasEvent: true },
  { value: "PARTY", label: "飲み会の会費", hasEvent: true },
  { value: "COSTUME", label: "衣装代", hasEvent: false },
  { value: "OTHER", label: "その他（自由に書く）", hasEvent: false },
] as const;

export type FeeKind = (typeof FEE_KINDS)[number]["value"];

export const feeKindLabel = (v: string) => (v === "OTHER" ? "その他" : (FEE_KINDS.find((k) => k.value === v)?.label ?? v));
/** 金額のきまり（表）を使う種類か。「その他」は、人ごとに金額を入れる */
export const feeKindHasPriceTable = (v: string) => v !== "OTHER";
export const isFeeKind = (v: unknown): v is FeeKind => FEE_KINDS.some((k) => k.value === v);
export const feeKindHasEvent = (v: string) => FEE_KINDS.find((k) => k.value === v)?.hasEvent ?? false;

/** 役割で金額が変わる種類（お祭り・年会費・衣装代） */
export const feeKindUsesRole = (v: string) => v === "FESTIVAL" || v === "ANNUAL" || v === "COSTUME";
/** 年会費・衣装代は、選んだお祭りでの役割を見て金額を決める（お祭りを選ばなければ役割なし扱い） */
export const feeKindRoleFromFestival = (v: string) => v === "ANNUAL" || v === "COSTUME";

/** 役割が決まっていない（または役割を使わない請求の）行の名前 */
export const NO_ROLE_KEY = "_";

export const FEE_STATUS_LABELS: Record<string, string> = {
  UNPAID: "未払い",
  PAID: "支払い済み",
  WAIVED: "免除",
  EXCLUDED: "対象外",
};

export const FEE_METHODS = [
  { value: "BANK", label: "銀行" },
  { value: "PAYPAY", label: "PayPay" },
  { value: "CASH", label: "現金" },
] as const;

export const feeMethodLabel = (v: string | null | undefined) => FEE_METHODS.find((m) => m.value === v)?.label ?? "";

export const MAX_FEE_AMOUNT = 1_000_000;

export const yen = (n: number) => `${n.toLocaleString("ja-JP")}円`;

/** 会費の金額表の列（同じ金額として扱う区分は、1つの列にまとめる） */
export function feeCategoryColumns(): { value: string; label: string }[] {
  const alias = org.feeCategoryAlias ?? {};
  return org.categories.list
    .filter((c) => !(c.value in alias))
    .map((c) => ({ value: c.value, label: org.feeCategoryColumnLabels?.[c.value] ?? c.label }));
}

/** 金額表で使う列の値（SB社の一般 → 一般） */
export const feeCategoryKey = (c: string) => org.feeCategoryAlias?.[c] ?? c;

/** 金額のきまりに出す役割の行（お祭りだけ。それ以外は「役割なし」の1行） */
export function priceRoleRows(kind: string): { key: string; label: string }[] {
  if (feeKindUsesRole(kind) && org.features.roles) {
    return [
      ...org.festivalRoles.map((r) => ({ key: r.value, label: r.short })),
      { key: NO_ROLE_KEY, label: "役割を選んでいない人" },
    ];
  }
  return [{ key: NO_ROLE_KEY, label: "全員" }];
}

/** 金額表のうち、数値として正しいものだけを取り出す（空欄は未入力＝0円） */
export function cleanPrices(input: unknown, kind: string): FeePrices {
  const rows = priceRoleRows(kind).map((r) => r.key);
  const cats = feeCategoryColumns().map((c) => c.value);
  const out: FeePrices = {};
  if (!input || typeof input !== "object") return out;
  for (const role of rows) {
    const row = (input as Record<string, unknown>)[role];
    if (!row || typeof row !== "object") continue;
    for (const cat of cats) {
      const v = (row as Record<string, unknown>)[cat];
      const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
      if (Number.isInteger(n) && n >= 0 && n <= MAX_FEE_AMOUNT) {
        (out[role] ??= {})[cat] = n;
      }
    }
  }
  return out;
}

export type FeeRuleSet = {
  prices: FeePrices;
  partialAdjust: number;
  lodgingAmount: number;
  hasLodgingQuestion: boolean;
};

export type FeePerson = {
  name: string;
  category: string | null;
  role: string | null;
  partial: boolean;
  lodging: boolean;
};

const roleShort = (role: string | null) => (role ? (org.festivalRoles.find((r) => r.value === role)?.short ?? null) : null);
const catLabel = (c: string | null) => org.categories.list.find((x) => x.value === c)?.label ?? null;

/** 1人分の金額と内訳を、金額のきまりから計算する */
export function computePerson(rules: FeeRuleSet, p: FeePerson): FeeBreakdownLine[] {
  const lines: FeeBreakdownLine[] = [];
  const roleKey = p.role && rules.prices[p.role] ? p.role : NO_ROLE_KEY;
  const parts = [roleShort(p.role), catLabel(p.category)].filter(Boolean).join("・");
  const label = parts ? `${p.name}（${parts}）` : p.name;
  if (!p.category) {
    lines.push({ label, amount: 0, warn: "区分が未設定です" });
  } else {
    const row = rules.prices[roleKey];
    // 同じ金額として扱う区分は、まとめた列の金額を使う。昔の請求で区分ごとに入れた金額があれば、それを優先する
    const price = row?.[p.category] ?? row?.[feeCategoryKey(p.category)];
    if (price === undefined) {
      lines.push({ label, amount: 0, warn: "金額のきまりにありません" });
    } else {
      lines.push({ label, amount: price });
    }
  }
  if (p.partial && rules.partialAdjust !== 0) {
    lines.push({ label: `${p.name}：片日だけ参加`, amount: rules.partialAdjust });
  }
  if (p.lodging && rules.lodgingAmount !== 0) {
    lines.push({ label: `${p.name}：宿泊`, amount: rules.lodgingAmount });
  }
  return lines;
}

export const sumLines = (lines: FeeBreakdownLine[]) => lines.reduce((a, l) => a + l.amount, 0);
