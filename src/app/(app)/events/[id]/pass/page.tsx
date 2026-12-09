import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { features } from "@/orgs";
import { getCurrentMember } from "@/lib/auth";
import { getAttendanceExportAccess } from "@/lib/passIssuer";
import { getPassList } from "@/lib/passList";
import { formatEventDate } from "@/lib/labels";

export default async function PassListPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const member = await getCurrentMember();
  if (!member) return null;
  if (!features.passIssuer) notFound();

  const access = await getAttendanceExportAccess();
  if (!access) redirect("/dashboard?error=" + encodeURIComponent("この操作はできません"));

  const list = await getPassList(id, access.showEmail);
  if (!list) notFound();
  const { event, rows, multiDay, attendingCount, undecidedCount, childCount } = list;

  return (
    <div className="space-y-4">
      <Link href={`/events/${event.id}`} className="text-xs font-semibold text-neutral-500">
        ← 予定にもどる
      </Link>

      <section className="rounded-2xl border border-sky-200 bg-sky-50/60 px-4 py-3.5">
        <p className="text-sm font-bold text-neutral-800">🎫 入館証用リスト</p>
        <p className="mt-1 text-base font-bold text-neutral-900">{event.title}</p>
        <p className="text-xs text-neutral-500">{formatEventDate(event.eventDate, event.endDate, event.hasStartTime, event.endDay)}</p>
        <p className="mt-2 text-sm text-neutral-800">
          参加 <b>{attendingCount}</b>人 ／ 調整中 <b>{undecidedCount}</b>人
        </p>
        <p className="text-xs text-neutral-600">
          合計 {rows.length}人（大人 {rows.length - childCount}・お子さん {childCount}）
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-neutral-500">
          個人情報です。入館証の発行以外には使わず、取り扱いに注意してください。
        </p>
        <a
          href={`/api/admin/events/${event.id}/pass-export`}
          className="mt-3 block rounded-lg bg-neutral-900 py-2.5 text-center text-sm font-bold text-white"
        >
          CSVをダウンロード
        </a>
      </section>

      <section className="rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {rows.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-neutral-500">
            参加・調整中の人はまだいません。
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {rows.map((r) => (
              <li key={r.memberId} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="break-words text-sm font-bold text-neutral-900">{r.name}</p>
                  {r.email !== null && r.email !== "" && (
                    <p className="break-all text-[11px] text-neutral-500">{r.email}</p>
                  )}
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    {r.kind}
                    {multiDay && r.days ? `・${r.days}` : ""}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    r.status === "ATTENDING" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {r.statusLabel}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
