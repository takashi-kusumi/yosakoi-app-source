import { NextRequest, NextResponse } from "next/server";
import { features } from "@/orgs";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { events, members, responses } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { resolveAppUrl } from "@/lib/appUrl";
import { jstTodayKey } from "@/lib/calendar";
import { VALID_EVENT_TYPES, formatTime } from "@/lib/labels";
import { eventLastDayKey } from "@/lib/multiday";
import { attendDaysLabel, eventDayKeys, formatDayKey } from "@/lib/multiday";
import { hasRoles, roleShortLabel } from "@/lib/roles";
import { getEventSurveyAnswers } from "@/lib/queries";

/**
 * これからの予定をまとめた出欠一覧のCSV（管理者のみ）。
 * 形式: 1行目に予定名、2〜5行目に日付・時間・場所・参加人数、6行目からメンバーごとの回答。
 * 回答の記号: 参加=〇 / 不参加=× / 調整中=△ / 未回答=-
 * よさこい祭りは、参加と調整中を役割つきの言葉で出す（例: 参加(踊り子) / 調整中(サポート)。役割が未選択なら 参加 / 調整中）
 * 予定に紐づくアンケートがあれば、その予定の列のすぐ右に、質問ごとの列を足す（対象なのに未回答なら「（未回答）」）
 * ?type=PRACTICE などで予定の種類を絞り込める。
 */

const MARK: Record<string, string> = { ATTENDING: "〇", NOT_ATTENDING: "×", UNDECIDED: "△" };
const UNANSWERED = "-";

function cell(value: string): string {
  // Excelで数式として解釈されないようにする（=、+、@ で始まる名前や予定名など）
  let v = /^[=+@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(v)) v = `"${v.replace(/"/g, '""')}"`;
  return v;
}

/** 「2026/2/27」（予定の日付。JST） */
function eventDay(d: Date): string {
  return new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "numeric", day: "numeric" }).format(d);
}

/** 「2026/09/03」（最終更新日。JST） */
function updatedDay(d: Date): string {
  return new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    const url = new URL("/dashboard", resolveAppUrl(request.nextUrl.origin));
    url.searchParams.set("error", "管理者のみ操作できます");
    return NextResponse.redirect(url);
  }

  const typeParam = request.nextUrl.searchParams.get("type") ?? "";
  const type = (VALID_EVENT_TYPES as readonly string[]).includes(typeParam)
    ? (typeParam as (typeof VALID_EVENT_TYPES)[number])
    : null;

  // これからの予定（今日以降。日時未定の予定は最後）
  const todayKey = jstTodayKey();
  const upcoming = (await db.select().from(events).where(type ? eq(events.type, type) : undefined))
    .filter((e) => !e.eventDate || eventLastDayKey(e)! >= todayKey)
    .sort((a, b) => (a.eventDate?.getTime() ?? Infinity) - (b.eventDate?.getTime() ?? Infinity));
  const eventIds = upcoming.map((e) => e.id);

  const allResponses = eventIds.length
    ? await db.select().from(responses).where(inArray(responses.eventId, eventIds))
    : [];
  const byKey = new Map(allResponses.map((r) => [`${r.memberId}:${r.eventId}`, r]));

  const activeMembers = await db
    .select()
    .from(members)
    .where(and(eq(members.isActive, true), eq(members.isGuest, false)))
    .orderBy(asc(members.createdAt));

  // 体験参加者は、どれかの予定に追加されている人だけを最後に並べる
  const respondedIds = [...new Set(allResponses.map((r) => r.memberId))];
  const guests = respondedIds.length
    ? await db
        .select()
        .from(members)
        .where(and(inArray(members.id, respondedIds), eq(members.isGuest, true)))
        .orderBy(asc(members.createdAt))
    : [];

  const attendingCount = (eventId: string) =>
    allResponses.filter((r) => r.eventId === eventId && r.status === "ATTENDING").length;

  // 予定に紐づくアンケート（予定ごと）
  const surveysByEvent = new Map<string, Awaited<ReturnType<typeof getEventSurveyAnswers>>>();
  for (const e of upcoming) {
    const list = await getEventSurveyAnswers(e.id);
    if (list.length) surveysByEvent.set(e.id, list);
  }
  type Col =
    | { kind: "event"; e: (typeof upcoming)[number] }
    | { kind: "question"; e: (typeof upcoming)[number]; title: string; qid: string; answers: Map<string, Map<string, string>>; responded: Set<string> };
  const cols: Col[] = [];
  for (const e of upcoming) {
    cols.push({ kind: "event", e });
    for (const sv of surveysByEvent.get(e.id) ?? []) {
      for (const q of sv.questions) {
        cols.push({ kind: "question", e, title: `【${sv.survey.title}】${q.questionText}`, qid: q.id, answers: sv.answers, responded: sv.respondedIds });
      }
    }
  }

  const blank = features.csvEmail ? ["", "", "", ""] : ["", "", ""];
  const rows: string[][] = [
    ["Name", ...(features.csvEmail ? ["Email"] : []), "最終更新日", "〇計", ...cols.map((c) => cell(c.kind === "event" ? c.e.title : c.title))],
    [
      ...blank,
      ...cols.map((c) => {
        if (c.kind !== "event") return "";
        const e = c.e;
        if (!e.eventDate) return "日時未定";
        // 複数日の予定は「2027/8/28~8/29」
        const days = eventDayKeys(e);
        return days.length > 1 ? `${eventDay(e.eventDate)}~${formatDayKey(days[days.length - 1]).replace(/\(.\)$/, "")}` : eventDay(e.eventDate);
      }),
    ],
    [
      ...blank,
      ...cols.map((c) =>
        c.kind !== "event" || !c.e.eventDate
          ? ""
          : !c.e.hasStartTime
            ? "時間未定"
            : `${formatTime(c.e.eventDate)}~${c.e.endDate ? formatTime(c.e.endDate) : ""}`
      ),
    ],
    [...blank, ...cols.map((c) => (c.kind === "event" ? cell(c.e.location ?? "") : ""))],
    [...blank, ...cols.map((c) => (c.kind === "event" ? `${hasRoles(c.e) ? "参加" : "〇"} ${attendingCount(c.e.id)}` : "アンケート"))],
  ];

  // 体験参加の方は予定ごとに別々に追加されるので、名前とメールアドレスが同じ人は1行にまとめる（お子さんはそのまま）
  const people: { m: (typeof guests)[number]; ids: string[] }[] = activeMembers.map((m) => ({ m, ids: [m.id] }));
  const guestGroups = new Map<string, { m: (typeof guests)[number]; ids: string[] }>();
  for (const g of guests) {
    const email = (g.guestEmail ?? g.googleEmail ?? "").trim().toLowerCase();
    if (g.parentId || !email) {
      people.push({ m: g, ids: [g.id] });
      continue;
    }
    const key = `${g.displayName.trim()}|${email}`;
    const found = guestGroups.get(key);
    if (found) found.ids.push(g.id);
    else {
      const grp = { m: g, ids: [g.id] };
      guestGroups.set(key, grp);
      people.push(grp);
    }
  }
  // 同じ人の記録が複数あるときは、「参加」→「調整中」→「不参加」の順で優先する
  const rank: Record<string, number> = { ATTENDING: 0, UNDECIDED: 1, NOT_ATTENDING: 2 };
  const pickResponse = (ids: string[], eventId: string) =>
    ids
      .map((id) => byKey.get(`${id}:${eventId}`))
      .filter((r): r is NonNullable<typeof r> => !!r)
      .sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9))[0];

  for (const { m, ids } of people) {
    let total = 0;
    let lastUpdated: Date | null = null;
    const marks: string[] = [];
    for (const c of cols) {
      const r = pickResponse(ids, c.e.id);
      if (c.kind === "question") {
        // アンケートの答え。予定に参加・調整中のメンバーで、まだ答えていなければ「（未回答）」
        const a = ids.map((id) => c.answers.get(id)?.get(c.qid)).find((v) => v !== undefined);
        const target = !m.isGuest && (r?.status === "ATTENDING" || r?.status === "UNDECIDED");
        marks.push(a !== undefined ? cell(a) : target && !c.responded.has(m.id) ? "（未回答）" : "");
        continue;
      }
      const e = c.e;
      if (!r) {
        marks.push(m.isGuest ? "" : UNANSWERED);
        continue;
      }
      if (r.status === "ATTENDING") total++;
      if (!lastUpdated || r.respondedAt > lastUpdated) lastUpdated = r.respondedAt;
      // 片日参加は「〇8/28」のように参加日を添える
      const partial = r.status === "ATTENDING" ? attendDaysLabel(r.attendDays, eventDayKeys(e)) : null;
      const day = partial ? partial.replace(/\([^)]*\)/g, "").replace(/のみ$/, "") : "";
      if (hasRoles(e) && (r.status === "ATTENDING" || r.status === "UNDECIDED")) {
        // よさこい祭りは「参加(踊り子)」「調整中(サポート)」のように役割を出す
        const role = roleShortLabel(r.role, r.roleOther);
        marks.push(cell(`${r.status === "ATTENDING" ? "参加" : "調整中"}${role ? `(${role})` : ""}${day}`));
      } else {
        marks.push(day ? `〇${day}` : (MARK[r.status] ?? ""));
      }
    }
    rows.push([
      cell(m.isGuest ? `${m.displayName}（${m.parentId ? "子ども" : "体験"}）` : m.displayName),
      ...(features.csvEmail ? [cell(m.googleEmail ?? m.guestEmail ?? "")] : []),
      lastUpdated ? updatedDay(lastUpdated) : "",
      String(total),
      ...marks,
    ]);
  }

  // Excelでの文字化けを避けるためUTF-8 BOMを付ける
  const csv = "﻿" + rows.map((r) => r.join(",")).join("\r\n") + "\r\n";
  const name = `これからの予定_${todayKey}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="upcoming_${todayKey}.csv"; filename*=UTF-8''${encodeURIComponent(name)}`,
    },
  });
}
