// 住まいの市区町村（練習場所の団体登録に使う）。サーバー・クライアントどちらからも使える。

export const PREFECTURES = [
  "北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県",
  "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県",
  "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県",
  "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県",
  "奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県",
  "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県",
  "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県",
] as const;

export const MAX_CITY_LENGTH = 30;

/** フォームの都道府県・市区町村を検証する。どちらかが無い・不正なら null */
export function addressFromForm(formData: FormData): { prefecture: string; city: string } | null {
  const prefecture = String(formData.get("prefecture") || "");
  const city = String(formData.get("city") || "")
    .replace(/[\s　]+/g, "")
    .slice(0, MAX_CITY_LENGTH);
  if (!(PREFECTURES as readonly string[]).includes(prefecture) || !city) return null;
  return { prefecture, city };
}

/**
 * 任意入力のお住まいを読み取る。
 * - 両方空: { address: null }（入力なし）
 * - 両方入力: { address }
 * - 片方だけ・都道府県が不正: { error }
 */
export function optionalAddressFromForm(formData: FormData): {
  address?: { prefecture: string; city: string } | null;
  error?: string;
} {
  const pref = String(formData.get("prefecture") || "");
  const city = String(formData.get("city") || "").trim();
  if (!pref && !city) return { address: null };
  const address = addressFromForm(formData);
  if (!address) return { error: "お住まいは、都道府県と市区町村の両方を入力してください" };
  return { address };
}

/** 「東京都 港区」 */
export function formatAddress(prefecture: string | null | undefined, city: string | null | undefined): string | null {
  if (!prefecture || !city) return null;
  return `${prefecture} ${city}`;
}
