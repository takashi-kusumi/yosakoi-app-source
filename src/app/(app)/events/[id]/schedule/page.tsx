import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { features } from "@/orgs";
import { db } from "@/db";
import { events } from "@/db/schema";
import { getCurrentMember } from "@/lib/auth";
import { getScheduleByDay, jstNowMinutes, pickNowAndNext } from "@/lib/eventSchedule";
import { formatDayKey } from "@/lib/multiday";
import { jstTodayKey } from "@/lib/calendar";
import { formatEventDate, formatDateTime } from "@/lib/labels";
import { ScheduleList } from "@/components/ScheduleList";
import { ScheduleNowNext } from "@/components/ScheduleNowNext";
import { AutoRefresh } from "@/components/AutoRefresh";

export default async function EventSchedulePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ day?: string }>;
}) {
  const { id } = await params;
  const { day: dayParam } = await searchParams;
  const member = await getCurrentMember();
  if (!member) return null;
  if (!features.daySchedule) notFound();

  const [event] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  if (!event) notFound();
  const byDay = await getScheduleByDay(id);
  const dayKeys = [...byDay.keys()];
  if (dayKeys.length === 0) notFound();

  const today = jstTodayKey();
  const day = dayKeys.includes(dayParam ?? "") ? dayParam! : dayKeys.includes(today) ? today : dayKeys[0];
  const rows = byDay.get(day) ?? [];
  const isToday = day === today;
  const current = isToday ? pickNowAndNext(rows, jstNowMinutes()).current : null;
  const updatedAt = rows.reduce<Date | null>((a, r) => (!a || r.updatedAt > a ? r.updatedAt : a), null);

  return (
    <div className="space-y-4">
      {isToday && <AutoRefresh />}
      <Link href={`/events/${id}`} className="text-xs font-semibold text-neutral-500">
        ← 予定にもどる
      </Link>

      <section className="rounded-2xl border border-neutral-200 bg-white px-4 py-3.5 shadow-sm">
        <p className="text-xs font-bold text-neutral-400">当日スケジュール</p>
        <h1 className="text-lg font-bold tracking-tight text-neutral-900">{event.title}</h1>
        <p className="text-xs text-neutral-500">
          {formatEventDate(event.eventDate, event.endDate, event.hasStartTime, event.endDay)}
        </p>
      </section>

      {dayKeys.length > 1 && (
        <nav className="flex gap-2 overflow-x-auto">
          {dayKeys.map((k) => (
            <Link
              key={k}
              href={`/events/${id}/schedule?day=${k}`}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${
                k === day ? "bg-neutral-900 text-white" : "border border-neutral-200 bg-white text-neutral-600"
              }`}
            >
              {formatDayKey(k)}
            </Link>
          ))}
        </nav>
      )}

      {isToday && <ScheduleNowNext rows={rows} />}
      <ScheduleList rows={rows} currentId={current?.id} />
      {updatedAt && <p className="text-right text-[11px] text-neutral-400">最終更新 {formatDateTime(updatedAt)}</p>}
    </div>
  );
}
