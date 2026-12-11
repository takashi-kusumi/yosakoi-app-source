// お祭り当日のしおり（当日スケジュール）の、貼り付けた表の読み取り。サーバー・ブラウザどちらからも使える。
// 資料の表（開始・終了・イベント項目・場所・備考）をコピーして貼り付けると、タブ区切りで届く。

export type ParsedScheduleRow = {
  startText: string;
  endText: string;
  item: string;
  place: string;
  note: string;
  isPerformance: boolean;
};

export type ParsedSchedule = {
  rows: ParsedScheduleRow[];
  /** 読み取れなかった行（行番号つきのやさしい説明） */
  problems: string[];
};

/** 全角の数字・コロンだけ半角にそろえ（時刻を読み取るため）、前後の空白を取る。（）などの記号は資料のまま残す */
export function cleanText(value: string): string {
  return value
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[：]/g, ":")
    .replace(/\s+/g, " ")
    .trim();
}
const clean = cleanText;

/** 項目が「演舞」で始まるなら演舞の行（「演舞（審査）」も含む） */
export function isPerformanceItem(item: string): boolean {
  return clean(item).startsWith("演舞");
}

/** 項目に「集合」と入っていたら集合の行（「集合・点呼」「集合（海老名流し）」など） */
export function isGatheringItem(item: string): boolean {
  return clean(item).includes("集合");
}

/** 「9:30」「17:48or17:54」から、最初に見つかった時刻を「分」にする。見つからなければ null */
export function minutesOf(text: string | null | undefined): number | null {
  if (!text) return null;
  const m = clean(text).match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 29 || min > 59) return null;
  return h * 60 + min;
}

const HEADER_WORDS = ["開始", "終了", "イベント項目", "場所", "備考"];

function isHeaderLine(cells: string[]): boolean {
  const hits = cells.filter((c) => HEADER_WORDS.includes(clean(c))).length;
  return hits >= 3;
}

export const MAX_SCHEDULE_ROWS = 80;

/**
 * 貼り付けた文字を、行ごとに分ける。
 * 列の順番は「開始、終了、イベント項目、場所、備考」。タブ区切り（表のコピー）を基本にして、タブが無ければカンマ区切りとして読む。
 */
export function parseSchedule(text: string): ParsedSchedule {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const useTab = lines.some((l) => l.includes("\t"));
  const rows: ParsedScheduleRow[] = [];
  const problems: string[] = [];

  lines.forEach((line, i) => {
    if (!line.trim()) return;
    const cells = (useTab ? line.split("\t") : line.split(/[,，]/)).map(clean);
    if (isHeaderLine(cells)) return;
    const [startText = "", endText = "", item = "", place = "", ...rest] = cells;
    const note = rest.filter(Boolean).join(" ");
    if (!item) {
      problems.push(`${i + 1}行目: イベント項目（点呼・移動・待機・演舞など）が空なので、読み飛ばしました`);
      return;
    }
    rows.push({ startText, endText, item, place, note, isPerformance: isPerformanceItem(item) });
  });

  if (rows.length > MAX_SCHEDULE_ROWS) {
    problems.push(`行が多すぎます（${MAX_SCHEDULE_ROWS}行まで）。日ごとに分けて貼り付けてください`);
    rows.length = MAX_SCHEDULE_ROWS;
  }
  return { rows, problems };
}
