// 公式の演舞順のPDF（縦が時刻、横が会場の表）を読み取る。
// PDFの中の文字の位置から、「どの会場の列に、どの時刻の行で、どのチームが入っているか」を組み直す。
// 画像だけのPDF（文字が入っていないもの）は読み取れない。

export type PdfTextItem = { text: string; x: number; y: number; width: number };

export type VenueSlotParsed = { venue: string; timeText: string; team: string };

export type ParsedVenueGrid = {
  /** PDFの見出しにある日付（「11月28日」など）。無ければ null */
  month: number | null;
  day: number | null;
  venues: string[];
  slots: VenueSlotParsed[];
  /** 読み取った時刻の行の数 */
  rowCount: number;
};

const TIME_RE = /^(\d{1,2}):(\d{2})$/;

/** PDFの文字には、部首の字形（⼤・⽼・⿊など）が混ざる。見た目が同じ普通の漢字にそろえる */
// 普通の変換だと日本の字にならないもの（黒・戸・長）は、先に直す
const RADICAL_FIXES: Record<string, string> = { "\u2FCA": "黒", "\u2F3E": "戸", "\u2ED1": "長" };

export function normalizeTeamText(value: string): string {
  return value
    .replace(/[\u2E80-\u2FDF]/g, (c) => RADICAL_FIXES[c] ?? c.normalize("NFKC"))
    .replace(/\s+/g, " ")
    .trim();
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/** 位置つきの文字の一覧から、表を組み直す（PDFの読み込みとは切り離してあるので、単体で試せる） */
export function parseVenueGridItems(rawItems: PdfTextItem[]): ParsedVenueGrid {
  const items = rawItems
    .map((i) => ({ ...i, text: i.text.trim() }))
    .filter((i) => i.text !== "")
    .map((i) => ({ ...i, cx: i.x + i.width / 2 }));

  // 1. 時刻の列（10:00 など）を見つける。左端でそろっているものだけを時刻の行にする
  const timeCandidates = items.filter((i) => TIME_RE.test(i.text));
  if (timeCandidates.length < 3) throw new Error("時刻の列が見つかりません");
  const timeX = median(timeCandidates.map((i) => i.x));
  const timeRows = timeCandidates
    .filter((i) => Math.abs(i.x - timeX) < 4)
    .sort((a, b) => b.y - a.y); // 上の行から
  if (timeRows.length < 3) throw new Error("時刻の列が見つかりません");
  const pitch = median(timeRows.slice(1).map((r, i) => timeRows[i].y - r.y).filter((d) => d > 0));
  const firstY = timeRows[0].y;
  const lastY = timeRows[timeRows.length - 1].y;

  // 2. 見出し（会場名）の行: 最初の時刻の行のすぐ上にある行
  const above = items.filter((i) => i.y > firstY + pitch * 0.4 && i.x > timeX + 4);
  const lineYs = [...new Set(above.map((i) => Math.round(i.y * 2) / 2))].sort((a, b) => a - b);
  let headerY: number | null = null;
  for (const y of lineYs) {
    if (above.filter((i) => Math.abs(i.y - y) < 1).length >= 2) {
      headerY = y;
      break;
    }
  }
  if (headerY === null) throw new Error("会場の見出しが見つかりません");
  const headerItems = above.filter((i) => Math.abs(i.y - headerY!) < 1).sort((a, b) => a.x - b.x);

  // 隣の文字との間がせまいものは、同じ会場名の続きとして1つにまとめる
  const columns: { name: string; left: number; right: number }[] = [];
  for (const it of headerItems) {
    const last = columns[columns.length - 1];
    if (last && it.x - last.right < 10) {
      last.name += ` ${it.text}`;
      last.right = Math.max(last.right, it.x + it.width);
    } else {
      columns.push({ name: it.text, left: it.x, right: it.x + it.width });
    }
  }
  const venues = columns.map((c) => normalizeTeamText(c.name));
  const centers = columns.map((c) => (c.left + c.right) / 2);

  // 3. 中の文字を、いちばん近い時刻の行と、いちばん近い会場の列に入れる
  const cells = new Map<string, { text: string; x: number; y: number }[]>();
  for (const it of items) {
    if (it.y > firstY + pitch * 0.4 || it.y < lastY - pitch * 0.6) continue; // 見出しより上・表より下は対象外
    if (it.x < timeX + 10) continue; // 時刻の列
    let r = 0;
    let best = Infinity;
    timeRows.forEach((row, idx) => {
      const d = Math.abs(row.y - it.y);
      if (d < best) {
        best = d;
        r = idx;
      }
    });
    if (best > pitch * 0.75) continue;
    let c = 0;
    let bestX = Infinity;
    centers.forEach((cx, idx) => {
      const d = Math.abs(cx - it.cx);
      if (d < bestX) {
        bestX = d;
        c = idx;
      }
    });
    const key = `${r}:${c}`;
    const list = cells.get(key) ?? [];
    list.push({ text: it.text, x: it.x, y: it.y });
    cells.set(key, list);
  }

  const slots: VenueSlotParsed[] = [];
  timeRows.forEach((row, r) => {
    venues.forEach((venue, c) => {
      const list = cells.get(`${r}:${c}`);
      if (!list) return;
      const team = normalizeTeamText(
        list
          .sort((a, b) => (Math.abs(a.y - b.y) > 1 ? b.y - a.y : a.x - b.x))
          .map((l) => l.text)
          .join(" ")
      );
      if (team) slots.push({ venue, timeText: row.text, team });
    });
  });

  // 4. 見出しの日付（「11月28日（土曜日）」）
  let month: number | null = null;
  let day: number | null = null;
  for (const it of items) {
    const m = it.text.match(/(\d{1,2})月(\d{1,2})日/);
    if (m) {
      month = Number(m[1]);
      day = Number(m[2]);
      break;
    }
  }

  return { month, day, venues, slots, rowCount: timeRows.length };
}

/** PDFのファイルを読み取る。文字が入っていないPDFは、読み取れないとして断る */
export async function parseVenueGridPdf(data: Uint8Array): Promise<ParsedVenueGrid> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(data);
  const page = await pdf.getPage(1);
  const content = await page.getTextContent();
  const items: PdfTextItem[] = [];
  for (const it of content.items) {
    if (!("str" in it)) continue;
    items.push({ text: it.str, x: it.transform[4], y: it.transform[5], width: it.width });
  }
  if (items.filter((i) => i.text.trim()).length < 20) {
    throw new Error("PDFに文字が入っていないようです（画像だけのPDFは読み取れません）");
  }
  return parseVenueGridItems(items);
}
