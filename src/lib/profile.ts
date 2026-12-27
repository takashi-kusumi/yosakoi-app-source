export const MAX_NAME_LENGTH = 30;

/** CSVの、姓・名のとなりに出す列（自己紹介のニックネーム。まだの人・お子さん・体験者は空欄） */
export const NICKNAME_HEADER = "自己紹介の名前";

/** メールアドレスの入力を整える。空なら null、形式が正しくなければ undefined（エラー） */
export function normalizeEmail(value: FormDataEntryValue | null): string | null | undefined {
  const v = String(value ?? "").trim();
  if (!v) return null;
  if (v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return undefined;
  return v;
}

/**
 * 保存している名前（「姓 名」のようにスペースでつないだもの）を、姓と名に分ける。
 * 最初のスペースで分ける。スペースが無い名前は分けられないので、全体を姓に入れて名は空にする。
 */
export function splitFullName(name: string): { last: string; first: string } {
  const n = name.replace(/[\s　]+/g, " ").trim();
  const i = n.indexOf(" ");
  return i < 0 ? { last: n, first: "" } : { last: n.slice(0, i), first: n.slice(i + 1) };
}

/**
 * 姓と名の2つの入力欄から、保存する名前（「姓 名」）を作る。
 * それぞれの中のスペースは取り除く。どちらかが空なら null。
 */
export function fullNameFromParts(
  last: FormDataEntryValue | null,
  first: FormDataEntryValue | null,
  maxEach = 15
): string | null {
  const clean = (v: FormDataEntryValue | null) => String(v ?? "").replace(/[\s　]+/g, "").slice(0, maxEach);
  const l = clean(last);
  const f = clean(first);
  return l && f ? `${l} ${f}` : null;
}

/** フルネームの入力を整える（前後の空白を除き、連続する空白は1つにまとめる）。不正ならnull */
export function normalizeFullName(value: FormDataEntryValue | null): string | null {
  const name = String(value ?? "")
    .replace(/[\s　]+/g, " ")
    .trim();
  if (name.length < 2 || name.length > MAX_NAME_LENGTH) return null;
  return name;
}
