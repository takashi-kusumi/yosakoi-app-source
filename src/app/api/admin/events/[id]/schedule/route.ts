import { NextRequest } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { events, eventScheduleRows, eventVenueSlots } from "@/db/schema";
import { sanitizeMapUrl } from "@/lib/mapLink";
import { isChangeWindow } from "@/lib/scheduleChange";
import { features } from "@/orgs";
import { requireAdmin } from "@/lib/auth";
import { newId } from "@/lib/id";
import { redirectWithMessage } from "@/lib/formRedirect";
import { eventDayKeys } from "@/lib/multiday";
import { cleanText, isPerformanceItem, minutesOf, parseSchedule, MAX_SCHEDULE_ROWS } from "@/lib/scheduleParse";

const clean = (v: FormDataEntryValue | null) => cleanText(String(v ?? ""));

/**
 * お祭り当日のしおり（当日スケジュール）の取り込み・修正。管理者だけ。
 * - import: 貼り付けた表で、その日の分を入れ替える
 * - save: 行ごとの修正（開始時刻を直した行には、直す前の時刻を残して「変更あり」と出す）
 * - clear: その日の分を全部消す
 */
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await context.params;
  try {
    await requireAdmin();
  } catch {
    return redirectWithMessage(request, "/dashboard", { error: "管理者のみ操作できます" });
  }
  if (!features.daySchedule) return redirectWithMessage(request, "/admin", { error: "この機能は使えません" });

  const formData = await request.formData();
  const action = String(formData.get("action") ?? "");
  const day = String(formData.get("day") ?? "");

  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!event) return redirectWithMessage(request, "/admin", { error: "予定が見つかりません" });
  const dayKeys = eventDayKeys(event);
  if (!dayKeys.includes(day)) {
    return redirectWithMessage(request, `/admin/events/${eventId}/schedule`, {
      error: "日付が正しくありません。予定の日付が決まっているか確認してください",
    });
  }
  const back = `/admin/events/${eventId}/schedule?day=${day}`;
  const where = and(eq(eventScheduleRows.eventId, eventId), eq(eventScheduleRows.dayKey, day));

  if (action === "import") {
    const { rows, problems } = parseSchedule(String(formData.get("text") ?? ""));
    if (rows.length === 0) {
      return redirectWithMessage(request, back, {
        error: problems[0] ?? "貼り付けた表から、行を読み取れませんでした。しおりの表をコピーして貼り付けてください",
      });
    }
    const now = new Date();
    await db.transaction(async (tx) => {
      await tx.delete(eventScheduleRows).where(where);
      await tx.insert(eventScheduleRows).values(
        rows.map((r, i) => ({
          id: newId(),
          eventId,
          dayKey: day,
          sortOrder: i,
          startText: r.startText || null,
          endText: r.endText || null,
          item: r.item,
          place: r.place || null,
          note: r.note || null,
          isPerformance: r.isPerformance,
          changedFrom: null,
          updatedAt: now,
        }))
      );
    });
    return redirectWithMessage(request, back, {
      ok: `${rows.length}行を取り込みました${problems.length ? `（読み飛ばし ${problems.length}行）` : ""}`,
    });
  }

  const venueWhere = and(eq(eventVenueSlots.eventId, eventId), eq(eventVenueSlots.dayKey, day));

  // 公式の演舞順（PDFを読み取った結果）を保存する。その日の分は入れ替わる
  if (action === "importVenue") {
    let parsed: unknown;
    try {
      parsed = JSON.parse(String(formData.get("slots") ?? ""));
    } catch {
      return redirectWithMessage(request, back, { error: "読み取った内容が正しくありません。もう一度PDFを選んでください" });
    }
    const input = (parsed as { venues?: unknown; slots?: unknown } | null) ?? {};
    const venues = Array.isArray(input.venues) ? input.venues.map((v) => cleanText(String(v)).slice(0, 60)) : [];
    const slotList = Array.isArray(input.slots) ? input.slots : [];
    if (venues.length === 0 || venues.length > 20 || slotList.length === 0 || slotList.length > 2000) {
      return redirectWithMessage(request, back, { error: "読み取った内容が正しくありません。もう一度PDFを選んでください" });
    }
    const values: (typeof eventVenueSlots.$inferInsert)[] = [];
    const times = new Set<number>();
    for (const raw of slotList) {
      const s = raw as { venue?: unknown; timeText?: unknown; team?: unknown };
      const venue = cleanText(String(s.venue ?? "")).slice(0, 60);
      const timeText = cleanText(String(s.timeText ?? ""));
      const team = cleanText(String(s.team ?? "")).slice(0, 100);
      const minutes = minutesOf(timeText);
      if (!venue || !team || minutes === null || !venues.includes(venue)) continue;
      times.add(minutes);
      values.push({
        id: newId(),
        eventId,
        dayKey: day,
        venue,
        venueOrder: venues.indexOf(venue),
        timeText,
        timeOrder: minutes,
        teamName: team,
      });
    }
    if (values.length === 0) {
      return redirectWithMessage(request, back, { error: "読み取った内容が正しくありません。もう一度PDFを選んでください" });
    }
    await db.transaction(async (tx) => {
      await tx.delete(eventVenueSlots).where(venueWhere);
      await tx.insert(eventVenueSlots).values(values);
    });
    return redirectWithMessage(request, back, { ok: `公式の演舞順を取り込みました（${values.length}件）` });
  }

  if (action === "clearVenue") {
    await db.delete(eventVenueSlots).where(venueWhere);
    return redirectWithMessage(request, back, { ok: "この日の公式の演舞順を消しました" });
  }

  if (action === "clear") {
    await db.delete(eventScheduleRows).where(where);
    return redirectWithMessage(request, back, { ok: "この日の当日スケジュールを消しました" });
  }

  if (action === "save") {
    const ids = formData.getAll("rowId").map(String);
    const starts = formData.getAll("start");
    const ends = formData.getAll("end");
    const items = formData.getAll("item");
    const places = formData.getAll("place");
    const notes = formData.getAll("note");
    const mapUrls = formData.getAll("mapUrl");
    const deleted = new Set(formData.getAll("del").map(String));
    const sortByTime = formData.get("sortByTime") === "1";

    const old = await db.select().from(eventScheduleRows).where(where);
    // 「変更あり」にするのは、お祭りの前日の18時以降に直したときだけ
    const inWindow = isChangeWindow(day);
    const oldById = new Map(old.map((r) => [r.id, r]));
    const now = new Date();

    type Next = {
      id: string;
      startText: string | null;
      endText: string | null;
      item: string;
      place: string | null;
      note: string | null;
      changedFrom: string | null;
      placeChangedFrom: string | null;
      mapUrl: string | null;
    };
    const badMapRows: string[] = [];
    let next: Next[] = [];
    ids.forEach((rowId, i) => {
      if (deleted.has(rowId)) return;
      const item = clean(items[i]);
      if (!item) return; // 項目が空の行は無かったことにする（新しい行の空欄もここで消える）
      const startText = clean(starts[i]) || null;
      const prev = oldById.get(rowId);
      let changedFrom = prev?.changedFrom ?? null;
      if (prev && inWindow && (prev.startText ?? null) !== startText) {
        const original = prev.changedFrom ?? prev.startText ?? null;
        changedFrom = original && original !== startText ? original : null;
      }
      const place = clean(places[i]) || null;
      let placeChangedFrom = prev?.placeChangedFrom ?? null;
      if (prev && inWindow && (prev.place ?? null) !== place) {
        const original = prev.placeChangedFrom ?? prev.place ?? null;
        placeChangedFrom = original && original !== place ? original : null;
      }
      const rawMap = clean(mapUrls[i]);
      const mapUrl = sanitizeMapUrl(rawMap);
      if (rawMap && !mapUrl) badMapRows.push(item);
      next.push({
        id: prev ? rowId : newId(),
        startText,
        endText: clean(ends[i]) || null,
        item,
        place,
        note: (clean(notes[i]) !== "地図" && clean(notes[i])) || null,
        changedFrom,
        placeChangedFrom,
        mapUrl,
      });
    });

    if (badMapRows.length > 0) {
      return redirectWithMessage(request, back, {
        error: `Googleマップのリンクが正しくありません（${badMapRows[0]}）。Googleマップの「共有」でコピーした、https:// で始まるリンクを入れてください。保存はしていません`,
      });
    }

    if (next.length > MAX_SCHEDULE_ROWS) {
      return redirectWithMessage(request, back, { error: `行が多すぎます（${MAX_SCHEDULE_ROWS}行まで）` });
    }

    if (sortByTime) {
      // 時刻が空の行は、直前の行と同じ位置に置く（並べ替えで離れ離れにならないように）
      let last = -1;
      const keyed = next.map((r, i) => {
        const m = minutesOf(r.startText) ?? minutesOf(r.endText);
        if (m !== null) last = m;
        return { r, k: last, i };
      });
      keyed.sort((a, b) => a.k - b.k || a.i - b.i);
      next = keyed.map((x) => x.r);
    }

    await db.transaction(async (tx) => {
      await tx.delete(eventScheduleRows).where(where);
      if (next.length > 0) {
        await tx.insert(eventScheduleRows).values(
          next.map((r, i) => ({
            id: r.id,
            eventId,
            dayKey: day,
            sortOrder: i,
            startText: r.startText,
            endText: r.endText,
            item: r.item,
            place: r.place,
            note: r.note,
            isPerformance: isPerformanceItem(r.item),
            changedFrom: r.changedFrom,
            placeChangedFrom: r.placeChangedFrom,
            mapUrl: r.mapUrl,
            // 中身が変わった行だけ更新日時を新しくする（「更新 12:40」の表示に使う）
            updatedAt: (() => {
              const prev = oldById.get(r.id);
              const same =
                prev &&
                prev.startText === r.startText &&
                prev.endText === r.endText &&
                prev.item === r.item &&
                prev.place === r.place &&
                prev.note === r.note &&
                prev.mapUrl === r.mapUrl;
              return same ? prev.updatedAt : now;
            })(),
          }))
        );
      }
    });
    return redirectWithMessage(request, back, { ok: "保存しました" });
  }

  // かんたん変更: 1行だけ、時刻・場所・Googleマップのリンクを直す
  if (action === "quick") {
    const rowId = String(formData.get("rowId") ?? "");
    const all = await db.select().from(eventScheduleRows).where(where).orderBy(asc(eventScheduleRows.sortOrder));
    const prev = all.find((r) => r.id === rowId);
    if (!prev) return redirectWithMessage(request, back, { error: "この行が見つかりません。画面を開き直してください" });

    const startText = clean(formData.get("start")) || null;
    const endText = clean(formData.get("end")) || null;
    const place = clean(formData.get("place")) || null;
    const rawMap = clean(formData.get("mapUrl"));
    const mapUrl = sanitizeMapUrl(rawMap);
    if (rawMap && !mapUrl) {
      return redirectWithMessage(request, back, {
        error: "Googleマップのリンクが正しくありません。Googleマップの「共有」でコピーした、https:// で始まるリンクを入れてください。保存はしていません",
      });
    }

    const inWindow = isChangeWindow(day);
    let changedFrom = prev.changedFrom;
    if (inWindow && (prev.startText ?? null) !== startText) {
      const original = prev.changedFrom ?? prev.startText ?? null;
      changedFrom = original && original !== startText ? original : null;
    }
    let placeChangedFrom = prev.placeChangedFrom;
    if (inWindow && (prev.place ?? null) !== place) {
      const original = prev.placeChangedFrom ?? prev.place ?? null;
      placeChangedFrom = original && original !== place ? original : null;
    }
    const same =
      prev.startText === startText && prev.endText === endText && prev.place === place && prev.mapUrl === mapUrl;
    if (same) return redirectWithMessage(request, back, { ok: "変更はありませんでした" });

    const updated = all.map((r) =>
      r.id === rowId ? { ...r, startText, endText, place, mapUrl, changedFrom, placeChangedFrom } : r
    );
    // 時刻を直したら、開始の早い順に並べ直す（時刻が空の行は、直前の行と同じ位置）
    let last = -1;
    const keyed = updated.map((r, i) => {
      const m = minutesOf(r.startText) ?? minutesOf(r.endText);
      if (m !== null) last = m;
      return { r, k: last, i };
    });
    keyed.sort((a, b) => a.k - b.k || a.i - b.i);
    const now = new Date();
    await db.transaction(async (tx) => {
      for (const [order, { r }] of keyed.entries()) {
        if (r.id === rowId) {
          await tx
            .update(eventScheduleRows)
            .set({ sortOrder: order, startText, endText, place, mapUrl, changedFrom, placeChangedFrom, updatedAt: now })
            .where(eq(eventScheduleRows.id, r.id));
        } else if (r.sortOrder !== order) {
          await tx.update(eventScheduleRows).set({ sortOrder: order }).where(eq(eventScheduleRows.id, r.id));
        }
      }
    });
    return redirectWithMessage(request, back, { ok: `「${prev.item}」を直しました` });
  }

  return redirectWithMessage(request, back, { error: "操作が正しくありません" });
}
