// 住まい（住民票の住所）と勤務地の市区町村（練習場所の団体登録に使う）。サーバー・クライアントどちらからも使える。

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

/** 住まい（home）と勤務地（work）。フォームの項目名と、エラーで使う名前 */
export type AddressKind = "home" | "work";
export const ADDRESS_FIELDS: Record<AddressKind, { prefecture: string; city: string; label: string }> = {
  home: { prefecture: "prefecture", city: "city", label: "お住まい" },
  work: { prefecture: "workPrefecture", city: "workCity", label: "勤務地" },
};

export type Address = { prefecture: string; city: string };

/** フォームの都道府県・市区町村を検証する。どちらかが無い・不正なら null */
export function addressFromForm(formData: FormData, kind: AddressKind = "home"): Address | null {
  const f = ADDRESS_FIELDS[kind];
  const prefecture = String(formData.get(f.prefecture) || "");
  const city = String(formData.get(f.city) || "")
    .replace(/[\s　]+/g, "")
    .slice(0, MAX_CITY_LENGTH);
  if (!(PREFECTURES as readonly string[]).includes(prefecture) || !city) return null;
  return { prefecture, city };
}

/**
 * 任意入力の住所（お住まい・勤務地）を読み取る。
 * - 両方空: { address: null }（入力なし）
 * - 両方入力: { address }
 * - 片方だけ・都道府県が不正: { error }
 */
export function optionalAddressFromForm(
  formData: FormData,
  kind: AddressKind = "home"
): { address?: Address | null; error?: string } {
  const f = ADDRESS_FIELDS[kind];
  const pref = String(formData.get(f.prefecture) || "");
  const city = String(formData.get(f.city) || "").trim();
  if (!pref && !city) return { address: null };
  const address = addressFromForm(formData, kind);
  if (!address) return { error: `${f.label}は、都道府県と市区町村の両方を入力してください` };
  return { address };
}

/** お住まいと勤務地をまとめて読み取り、savePrivateInfo に渡せる形にする（入力が無い項目は含めない） */
export function optionalAddressesFromForm(formData: FormData): {
  values?: { prefecture?: string; city?: string; workPrefecture?: string; workCity?: string };
  error?: string;
} {
  const home = optionalAddressFromForm(formData, "home");
  if (home.error) return { error: home.error };
  const work = optionalAddressFromForm(formData, "work");
  if (work.error) return { error: work.error };
  return {
    values: {
      ...(home.address ?? {}),
      ...(work.address ? { workPrefecture: work.address.prefecture, workCity: work.address.city } : {}),
    },
  };
}

/** 「東京都 港区」 */
export function formatAddress(prefecture: string | null | undefined, city: string | null | undefined): string | null {
  if (!prefecture || !city) return null;
  return `${prefecture} ${city}`;
}
