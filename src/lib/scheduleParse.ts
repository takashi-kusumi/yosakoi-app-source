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

const TIME_TOKEN = /^\d{1,2}:\d{2}(?:or\d{1,2}:\d{2})?$/;
const PLACE_LIKE = /^[（(]|(?:場|公園|駐車場|会場|ホテル|駅|通り|広場|ホール|館|センター|神社|ステージ前)$/;

/**
 * 空白で区切られた1行（表をそのまま文字として貼り付けたとき）を、5つの列に分ける。
 * 先頭の時刻が1つだけのときは開始とみなす。ただし備考に同じ時刻（「8:30まで」など）があれば、終了とみなす。
 * 項目のあとが1つだけのときは、場所らしければ場所、そうでなければ備考にする。2つ以上のときは、最後を備考、手前を場所にする。
 */
function splitSpaceLine(line: string): string[] {
  const tokens = clean(line).split(" ").filter(Boolean);
  const times: string[] = [];
  while (times.length < 2 && tokens.length > 0 && TIME_TOKEN.test(tokens[0])) times.push(tokens.shift()!);
  let start = "";
  let end = "";
  if (times.length === 2) [start, end] = times;
  else if (times.length === 1) {
    const t = times[0];
    if (tokens.slice(1).some((x) => x.startsWith(t))) end = t;
    else start = t;
  }
  const item = tokens.shift() ?? "";
  let place = "";
  let note = "";
  if (tokens.length === 1) {
    if (PLACE_LIKE.test(tokens[0]) || isPerformanceItem(item) || isGatheringItem(item)) place = tokens[0];
    else note = tokens[0];
  } else if (tokens.length >= 2) {
    note = tokens[tokens.length - 1];
    place = tokens.slice(0, -1).join(" ");
  }
  if (note === "地図") note = "";
  return [start, end, item, place, note];
}

/**
 * 貼り付けた文字を、行ごとに分ける。
 * 列の順番は「開始、終了、イベント項目、場所、備考」。タブ区切り（表のコピー）を基本にして、タブが無ければカンマ区切り、カンマも無ければ空白区切り（表をそのまま文字として貼り付けたとき）として読む。
 */
export function parseSchedule(text: string): ParsedSchedule {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const useTab = lines.some((l) => l.includes("\t"));
  const useComma = !useTab && lines.some((l) => /[,，]/.test(l));
  const rows: ParsedScheduleRow[] = [];
  const problems: string[] = [];

  lines.forEach((line, i) => {
    if (!line.trim()) return;
    if (!useTab && !useComma && isHeaderLine(clean(line).split(" "))) return;
    const cells = (useTab ? line.split("\t") : useComma ? line.split(/[,，]/) : splitSpaceLine(line)).map(clean);
    if (isHeaderLine(cells)) return;
    const [startText = "", endText = "", item = "", place = "", ...rest] = cells;
    // 資料の「地図」はリンクの文字だけが貼り付けられるので、備考には入れない（地図のリンクは取り込んだあとに入れる）
    const note = rest.filter((c) => Boolean(c) && c !== "地図").join(" ");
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
