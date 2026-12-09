// 予定をCSVで一括登録するための読み取りと検証。ブラウザ（確認画面）とサーバー（登録）の両方で同じ処理を使う。
import { EVENT_TYPE_LABELS, VALID_EVENT_TYPES, type EventTypeValue } from "@/lib/labels";
import { MAX_EVENT_DAYS } from "@/lib/multiday";
import { addDaysKey } from "@/lib/recurrence";

export const MAX_IMPORT_ROWS = 100;

/** テンプレートの列（この順番で出力する。読み取りは見出しの名前で探すので、順番が変わっても大丈夫） */
export const IMPORT_COLUMNS = [
  "種類",
  "タイトル",
  "開始日",
  "最終日",
  "開始時刻",
  "終了時刻",
  "場所",
  "詳細",
  "参加費",
  "回答締切",
] as const;

export const IMPORT_TEMPLATE_ROWS = [
  [EVENT_TYPE_LABELS.PRACTICE, "通常練習", "2027/1/9", "", "10:00", "13:00", "代々木体育館", "持ち物: 鳴子・タオル", "", "2027/1/8 21:00"],
  [EVENT_TYPE_LABELS.FESTIVAL, "原宿表参道元氣祭", "2027/8/28", "2027/8/29", "", "", "原宿・表参道", "", "6000", "2027/7/31 23:59"],
  [EVENT_TYPE_LABELS.PARTY, "新年会", "2027/1/23", "", "18:30", "21:00", "新宿", "", "4000", ""],
];

/** 種類の書き方の揺れを吸収する */
const TYPE_ALIASES: Record<string, EventTypeValue> = {
  // 団体ごとの表示名（設定にある名前）をそのまま書いてもよい
  [EVENT_TYPE_LABELS.PRACTICE]: "PRACTICE",
  [EVENT_TYPE_LABELS.FESTIVAL]: "FESTIVAL",
  [EVENT_TYPE_LABELS.PARTY]: "PARTY",
  練習: "PRACTICE",
  祭り: "FESTIVAL",
  お祭り: "FESTIVAL",
  よさこい祭り: "FESTIVAL",
  よさこい: "FESTIVAL",
  飲み会: "PARTY",
  イベント: "PARTY",
  "飲み会・イベント": "PARTY",
  PRACTICE: "PRACTICE",
  FESTIVAL: "FESTIVAL",
  PARTY: "PARTY",
};

/** 登録する1件分（すべて検証済み。日付は "YYYY-MM-DD"、時刻は "HH:mm"） */
export type ImportEvent = {
  type: EventTypeValue;
  title: string;
  day: string | null;
  endDay: string | null;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  description: string | null;
  feeAmount: number | null;
  deadline: string | null; // "YYYY-MM-DDTHH:mm"（JST）
};

export type ImportRow = { line: number; event?: ImportEvent; errors: string[] };

// ==================== CSVの読み取り ====================

/** CSVの文字列を行・列に分ける（ダブルクォートで囲んだ値の中のカンマ・改行にも対応） */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        cell += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += c;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  // 空行は捨てる
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

/** ファイルの中身を文字列にする。Excelの「CSV（コンマ区切り）」はShift_JISのことが多いので、UTF-8で読めなければShift_JISで読む */
export function decodeCsvBytes(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("shift_jis").decode(bytes);
  }
}

// ==================== 値の検証 ====================

const pad = (n: number) => String(n).padStart(2, "0");

/** 「2027/1/9」「2027-01-09」「2027年1月9日」→ "2027-01-09"。空なら null、読めなければ undefined */
export function parseDay(value: string): string | null | undefined {
  const v = value.trim();
  if (!v) return null;
  const m = v.match(/^(\d{4})[\/\-年.](\d{1,2})[\/\-月.](\d{1,2})日?(?:\s.*)?$/);
  if (!m) return undefined;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const key = `${y}-${pad(mo)}-${pad(d)}`;
  const date = new Date(`${key}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== key) return undefined;
  return key;
}

/** 「10:00」「9:30」「10:00:00」「10時」→ "10:00"。空なら null、読めなければ undefined */
export function parseTime(value: string): string | null | undefined {
  const v = value.trim();
  if (!v) return null;
  const m = v.match(/^(\d{1,2})(?::|時)(\d{2})?(?::\d{2})?分?$/) ?? v.match(/^(\d{1,2})時$/);
  if (!m) return undefined;
  const h = Number(m[1]);
  const mi = Number(m[2] ?? "0");
  if (h > 23 || mi > 59) return undefined;
  return `${pad(h)}:${pad(mi)}`;
}

/** 回答締切「2027/1/8 21:00」→ "2027-01-08T21:00"（時刻が無ければ 23:59）。空なら null、読めなければ undefined */
export function parseDeadline(value: string): string | null | undefined {
  const v = value.trim();
  if (!v) return null;
  const [datePart, ...rest] = v.split(/\s+/);
  const day = parseDay(datePart);
  if (!day) return undefined;
  const time = rest.length ? parseTime(rest.join("")) : "23:59";
  if (!time) return undefined;
  return `${day}T${time}`;
}

/** 参加費「4000」「4,000」「4,000円」→ 4000。空なら null、読めなければ undefined */
export function parseFee(value: string): number | null | undefined {
  const v = value.trim().replace(/[,，円¥￥\s]/g, "");
  if (!v) return null;
  if (!/^\d+$/.test(v)) return undefined;
  return Number(v);
}

/** 見出し行と、2行目以降の各行を検証する */
export function validateImport(rows: string[][]): { rows: ImportRow[]; error?: string } {
  if (rows.length === 0) return { rows: [], error: "CSVが空です" };
  const header = rows[0].map((h) => h.trim().replace(/^﻿/, ""));
  const col = (name: string) => header.indexOf(name);
  if (col("種類") < 0 || col("タイトル") < 0) {
    return { rows: [], error: "1行目に「種類」「タイトル」などの見出しが必要です。テンプレートのCSVを使ってください" };
  }
  const body = rows.slice(1);
  if (body.length === 0) return { rows: [], error: "予定の行がありません（2行目から入力してください）" };
  if (body.length > MAX_IMPORT_ROWS) {
    return { rows: [], error: `一度に登録できるのは${MAX_IMPORT_ROWS}件までです（${body.length}件あります）` };
  }

  const result = body.map((r, i): ImportRow => {
    const get = (name: string) => (col(name) >= 0 ? (r[col(name)] ?? "").trim() : "");
    const errors: string[] = [];

    const type = TYPE_ALIASES[get("種類")];
    if (!type) errors.push(`種類「${get("種類")}」が分かりません（${Object.values(EVENT_TYPE_LABELS).join("／")}）`);
    const title = get("タイトル").slice(0, 100);
    if (!title) errors.push("タイトルが空です");

    const day = parseDay(get("開始日"));
    if (day === undefined) errors.push(`開始日「${get("開始日")}」が読めません（例: 2027/1/9）`);
    let endDay = parseDay(get("最終日"));
    if (endDay === undefined) errors.push(`最終日「${get("最終日")}」が読めません`);
    if (endDay && !day) errors.push("最終日を入れるときは開始日も必要です");
    if (endDay && day && endDay <= day) endDay = null; // 開始日と同じ・前なら1日だけの予定
    if (endDay && day && endDay > addDaysKey(day, MAX_EVENT_DAYS - 1)) errors.push(`最終日は開始日から${MAX_EVENT_DAYS}日以内にしてください`);

    const startTime = parseTime(get("開始時刻"));
    if (startTime === undefined) errors.push(`開始時刻「${get("開始時刻")}」が読めません（例: 10:00）`);
    const endTime = parseTime(get("終了時刻"));
    if (endTime === undefined) errors.push(`終了時刻「${get("終了時刻")}」が読めません（例: 13:00）`);
    if (startTime && !day) errors.push("開始時刻を入れるときは開始日も必要です");

    const feeAmount = parseFee(get("参加費"));
    if (feeAmount === undefined) errors.push(`参加費「${get("参加費")}」が読めません（数字だけ）`);
    const deadline = parseDeadline(get("回答締切"));
    if (deadline === undefined) errors.push(`回答締切「${get("回答締切")}」が読めません（例: 2027/1/8 21:00）`);

    if (errors.length) return { line: i + 2, errors };
    return {
      line: i + 2,
      errors,
      event: {
        type: type!,
        title,
        day: day ?? null,
        endDay: endDay ?? null,
        startTime: startTime ?? null,
        // 開始時刻が無い予定には終了時刻を付けない
        endTime: startTime ? (endTime ?? null) : null,
        location: get("場所").slice(0, 200) || null,
        description: get("詳細").slice(0, 2000) || null,
        feeAmount: feeAmount ?? null,
        deadline: deadline ?? null,
      },
    };
  });
  return { rows: result };
}

/** 確認画面の表示用 */
export function importTypeLabel(type: EventTypeValue): string {
  return EVENT_TYPE_LABELS[type] ?? type;
}

export function isValidImportEvent(e: unknown): e is ImportEvent {
  const x = e as ImportEvent;
  return !!x && (VALID_EVENT_TYPES as readonly string[]).includes(x.type) && typeof x.title === "string" && !!x.title;
}

/** テンプレートCSVの中身（Excelで文字化けしないようBOM付き） */
export function importTemplateCsv(): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return "﻿" + [IMPORT_COLUMNS as readonly string[], ...IMPORT_TEMPLATE_ROWS].map((r) => r.map(esc).join(",")).join("\r\n") + "\r\n";
}
