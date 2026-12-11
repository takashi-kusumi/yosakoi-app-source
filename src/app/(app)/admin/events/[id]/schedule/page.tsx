import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { features, org } from "@/orgs";
import { db } from "@/db";
import { events } from "@/db/schema";
import { getCurrentMember } from "@/lib/auth";
import { getOwnFlowsByDay, getScheduleByDay, jstNowMinutes, splitRowsByNow } from "@/lib/eventSchedule";
import { QuickEditCard } from "@/components/QuickEditCard";
import { isGatheringItem } from "@/lib/scheduleParse";
import { eventDayKeys, formatDayKey } from "@/lib/multiday";
import { jstTodayKey } from "@/lib/calendar";
import { formatEventDate } from "@/lib/labels";
import { FlashMessage } from "@/components/FlashMessage";
import { ConfirmSubmitButton } from "@/components/ConfirmSubmitButton";
import { ScheduleImportForm } from "@/components/ScheduleImportForm";
import { VenuePdfImportForm } from "@/components/VenuePdfImportForm";
import { VenueFlowView } from "@/components/VenueFlowView";
import { eventVenueSlots } from "@/db/schema";
import { count } from "drizzle-orm";
import { ScheduleList } from "@/components/ScheduleList";

const input =
  "w-full rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-sm outline-none focus:border-orange-400";
const EMPTY_ROWS = 3;

export default async function AdminSchedulePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string; day?: string }>;
}) {
  const { id } = await params;
  const { ok, error, day: dayParam } = await searchParams;
  const me = await getCurrentMember();
  if (!me) return null;
  if (me.role !== "ADMIN") redirect("/dashboard?error=" + encodeURIComponent("管理者のみ操作できます"));
  if (!features.daySchedule) notFound();

  const [event] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  if (!event) notFound();
  const dayKeys = eventDayKeys(event);
  const [byDay, flowsByDay, slotCounts] = await Promise.all([
    getScheduleByDay(id),
    getOwnFlowsByDay(id),
    db
      .select({ day: eventVenueSlots.dayKey, n: count() })
      .from(eventVenueSlots)
      .where(eq(eventVenueSlots.eventId, id))
      .groupBy(eventVenueSlots.dayKey),
  ]);

  const today = jstTodayKey();
  const day = dayKeys.includes(dayParam ?? "") ? dayParam! : dayKeys.includes(today) ? today : dayKeys[0];
  const rows = day ? (byDay.get(day) ?? []) : [];
  const slotCount = slotCounts.find((c) => c.day === day)?.n ?? 0;
  const dayFlows = flowsByDay.get(day) ?? [];
  const action = `/api/admin/events/${id}/schedule`;
  // かんたん変更に出す行: 当日なら、いまとこれからの予定だけ。当日でなければ全部
  const quickRows = (() => {
    if (rows.length === 0) return [];
    if (day !== today) return rows;
    const split = splitRowsByNow(rows, jstNowMinutes());
    const keep = new Set([...(split.current ? [split.current.id] : []), ...split.upcoming.map((r) => r.id)]);
    return rows.filter((r) => keep.has(r.id));
  })();
  const openIds = new Set(quickRows.filter((r) => isGatheringItem(r.item) || r.isPerformance).slice(0, 2).map((r) => r.id));

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <Link href={`/admin/events/${id}`} className="text-sm font-semibold text-neutral-500">
        ‹ {event.title}
      </Link>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <h1 className="text-lg font-bold tracking-tight text-neutral-900">🗒 当日スケジュール（しおり）</h1>
        <p className="mt-1 text-xs text-neutral-500">
          {event.title}（{formatEventDate(event.eventDate, event.endDate, event.hasStartTime, event.endDay)}）
        </p>
        <p className="mt-2 text-[11px] leading-relaxed text-neutral-500">
          部で作った「しおり」の表（スライドやスプレッドシートの、開始・終了・項目・場所・備考の表）をコピーして貼り付けると、メンバーの画面に出ます。お祭りの当日は、全員のホームの一番上に、「次は何か」とそのあとの予定が出ます（前日の17時から、集合だけ先に出ます）。
        </p>
      </section>

      {dayKeys.length === 0 ? (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          予定の日付がまだ決まっていません。先に、予定の編集で日付を入れてください。
        </p>
      ) : (
        <>
          <nav className="flex gap-2 overflow-x-auto">
            {dayKeys.map((k) => (
              <Link
                key={k}
                href={`/admin/events/${id}/schedule?day=${k}`}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${
                  k === day ? "bg-neutral-900 text-white" : "border border-neutral-200 bg-white text-neutral-600"
                }`}
              >
                {formatDayKey(k)}
                {(byDay.get(k)?.length ?? 0) > 0 && <span className="ml-1 text-[10px] font-semibold">✓</span>}
              </Link>
            ))}
          </nav>

          {rows.length > 0 && (
            <section className="space-y-2 rounded-2xl border-2 border-orange-300 bg-orange-50/50 p-4 shadow-sm">
              <h2 className="text-sm font-bold text-neutral-900">
                🛠 {formatDayKey(day)} の当日の変更{day === today ? "（これからの予定）" : ""}
              </h2>
              <p className="text-[11px] leading-relaxed text-neutral-500">
                直したい行を開いて、時間・場所・Googleマップのリンクを直します。お祭りの前日の18時以降に直した行は、メンバーの画面に「変更あり」と元の内容が出ます（それより前の直しは、ふつうに書き換わるだけです）。
              </p>
              {quickRows.length === 0 ? (
                <p className="text-sm text-neutral-500">これからの予定はありません。</p>
              ) : (
                <div className="space-y-2">
                  {quickRows.map((r) => (
                    <QuickEditCard
                      key={`${r.id}-${r.updatedAt.getTime()}`}
                      action={action}
                      day={day}
                      defaultOpen={openIds.has(r.id)}
                      row={{
                        id: r.id,
                        item: r.item,
                        startText: r.startText,
                        endText: r.endText,
                        place: r.place,
                        mapUrl: r.mapUrl,
                        changedFrom: r.changedFrom,
                        placeChangedFrom: r.placeChangedFrom,
                      }}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          <section className="space-y-2 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-neutral-800">{formatDayKey(day)} のしおりを取り込む</h2>
            <ol className="list-decimal space-y-0.5 pl-4 text-[11px] leading-relaxed text-neutral-500">
              <li>しおりのスライドで、{formatDayKey(day)}の表（開始・終了・イベント項目・場所・備考）を全部選んで、コピーします。</li>
              <li>下の枠に貼り付けます。読み取った結果が、すぐ下に出ます。</li>
              <li>合っていたら「この内容で取り込む」を押します。</li>
            </ol>
            <p className="text-[11px] leading-relaxed text-neutral-400">
              見出しの行があっても大丈夫です。「17:48or17:54」のように決まっていない時刻も、そのまま入ります。取り込んだあとで、1行ずつ直せます。
            </p>
            <ScheduleImportForm eventId={id} day={day} hasRows={rows.length > 0} />
          </section>

          <section className="space-y-2 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-neutral-800">{formatDayKey(day)} の公式の演舞順（PDF）</h2>
            <p className="text-[11px] leading-relaxed text-neutral-500">
              主催者から届いた演舞順のPDF（時刻と会場の表）を選ぶと、「{org.ownTeamKeyword}」の演舞ごとに、同じ会場の前3チーム・後ろ3チームを出せます。
              PDFそのものは保存しません。
            </p>
            {slotCount > 0 && (
              <div className="space-y-2 rounded-xl bg-neutral-50 p-3">
                <p className="text-xs font-bold text-neutral-700">
                  取り込み済み: {slotCount}件（自チームの演舞 {dayFlows.length}回）
                </p>
                {dayFlows.length > 0 && (
                  <details>
                    <summary className="cursor-pointer text-xs font-bold text-orange-700">自チームの演舞の前後のチームを見る</summary>
                    <div className="mt-2 space-y-2">
                      {dayFlows.map((f) => (
                        <VenueFlowView key={`${f.venue}${f.timeText}`} flow={f} />
                      ))}
                    </div>
                  </details>
                )}
                <form action={action} method="POST">
                  <input type="hidden" name="action" value="clearVenue" />
                  <input type="hidden" name="day" value={day} />
                  <ConfirmSubmitButton
                    message={`${formatDayKey(day)}の公式の演舞順を消します。よろしいですか？`}
                    className="text-xs font-semibold text-red-600 underline underline-offset-2"
                  >
                    この日の公式の演舞順を消す
                  </ConfirmSubmitButton>
                </form>
              </div>
            )}
            <VenuePdfImportForm eventId={id} day={day} dayLabel={formatDayKey(day)} hasSlots={slotCount > 0} />
          </section>

          {rows.length > 0 && (
            <>
              <details className="space-y-2 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                <summary className="cursor-pointer text-sm font-bold text-neutral-800">
                  {formatDayKey(day)} の表をまとめて直す（行を足す・消す・全部の項目を直す）
                </summary>
                <p className="text-[11px] leading-relaxed text-neutral-500">
                  開始の時刻や場所を前日の18時以降に直すと、メンバーの画面に「変更あり」と元の内容が出ます。項目に「集合」と入れた行は、ホームの「次の集合」として出ます。項目が「演舞」の行は、備考に「パレード」か「ステージ」と書くと、大きなラベルで出ます。
                  行を足すときは、いちばん下の空の行に書いてください。
                </p>
                <form action={action} method="POST" className="space-y-3">
                  <input type="hidden" name="action" value="save" />
                  <input type="hidden" name="day" value={day} />
                  <ul className="space-y-2">
                    {[...rows, ...Array.from({ length: EMPTY_ROWS }, () => null)].map((r, i) => (
                      <li
                        key={r?.id ?? `new${i}`}
                        className={`space-y-1.5 rounded-xl border p-2.5 ${
                          r?.isPerformance ? "border-orange-200 bg-orange-50/60" : "border-neutral-200 bg-neutral-50/60"
                        }`}
                      >
                        <input type="hidden" name="rowId" value={r?.id ?? `new${i}`} />
                        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5">
                          <input name="start" defaultValue={r?.startText ?? ""} placeholder="開始" aria-label="開始" className={input} />
                          <span className="text-xs text-neutral-400">〜</span>
                          <input name="end" defaultValue={r?.endText ?? ""} placeholder="終了" aria-label="終了" className={input} />
                        </div>
                        <input name="item" defaultValue={r?.item ?? ""} placeholder={r ? "項目（点呼・移動・待機・演舞など）" : "新しい行の項目"} aria-label="項目" className={input} />
                        <input name="place" defaultValue={r?.place ?? ""} placeholder="場所" aria-label="場所" className={input} />
                        <input name="mapUrl" defaultValue={r?.mapUrl ?? ""} placeholder="Googleマップのリンク（あれば）" aria-label="Googleマップのリンク" className={input} />
                        <div className="flex items-center gap-2">
                          <input name="note" defaultValue={r?.note ?? ""} placeholder="備考" aria-label="備考" className={`${input} min-w-0 flex-1`} />
                          {r && (
                            <label className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-red-600">
                              <input type="checkbox" name="del" value={r.id} />
                              削除
                            </label>
                          )}
                        </div>
                        {r?.changedFrom && (
                          <p className="text-[11px] font-bold text-red-600">変更あり（元は {r.changedFrom}）</p>
                        )}
                        {r?.placeChangedFrom && (
                          <p className="text-[11px] font-bold text-red-600">場所の変更あり（元は {r.placeChangedFrom}）</p>
                        )}
                      </li>
                    ))}
                  </ul>
                  <label className="flex items-center gap-2 text-xs text-neutral-600">
                    <input type="checkbox" name="sortByTime" value="1" defaultChecked />
                    保存するとき、開始の早い順に並べ直す
                  </label>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-white shadow-sm active:scale-[0.99]"
                  >
                    保存する
                  </button>
                </form>
              </details>

              <section className="space-y-2">
                <h2 className="text-sm font-bold text-neutral-800">メンバーに見える表示</h2>
                <ScheduleList rows={rows} />
                <form action={action} method="POST" className="pt-1">
                  <input type="hidden" name="action" value="clear" />
                  <input type="hidden" name="day" value={day} />
                  <ConfirmSubmitButton
                    message={`${formatDayKey(day)}の当日スケジュールを全部消します。よろしいですか？`}
                    className="text-xs font-semibold text-red-600 underline underline-offset-2"
                  >
                    この日の表を全部消す
                  </ConfirmSubmitButton>
                </form>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
