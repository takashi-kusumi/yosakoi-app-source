import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { features } from "@/orgs";
import { getCurrentMember } from "@/lib/auth";
import { getAttendanceExportAccess } from "@/lib/passIssuer";
import { getPassList } from "@/lib/passList";
import { formatEventDate } from "@/lib/labels";
import { CopyTextButton } from "@/components/CopyTextButton";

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

  // CSVと同じ列（「自己紹介の名前」はCSVだけ。メールアドレスは見せてよい人だけ・参加日は複数日の予定だけ）
  const showEmail = access.showEmail;
  const headers = ["姓", "名", ...(showEmail ? ["メールアドレス"] : []), "種別", "回答", ...(multiDay ? ["参加日"] : [])];
  const cells = (r: (typeof rows)[number]) => [
    r.lastName,
    r.firstName,
    ...(showEmail ? [r.email ?? ""] : []),
    r.kind,
    r.statusLabel,
    ...(multiDay ? [r.days ?? ""] : []),
  ];
  // コピー用はタブ区切り（貼り付けると表になる）
  const clean = (v: string) => v.replace(/[\t\r\n]+/g, " ");
  const copyText = [headers, ...rows.map(cells)].map((line) => line.map(clean).join("\t")).join("\n");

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
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a
            href={`/api/admin/events/${event.id}/pass-export`}
            className="rounded-lg bg-neutral-900 py-2.5 text-center text-sm font-bold text-white"
          >
            CSVをダウンロード
          </a>
          <CopyTextButton text={copyText} />
        </div>
      </section>

      <section className="rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {rows.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-neutral-500">
            参加・調整中の人はまだいません。
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-max border-collapse text-left text-xs">
              <thead>
                <tr className="bg-neutral-50 text-neutral-600">
                  {headers.map((h) => (
                    <th key={h} className="whitespace-nowrap border-b border-neutral-200 px-3 py-2 font-bold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="select-text">
                {rows.map((r) => (
                  <tr key={r.memberId} className="border-b border-neutral-100 last:border-b-0">
                    {cells(r).map((c, i) => (
                      <td key={i} className="whitespace-nowrap px-3 py-2 text-neutral-800">
                        {c}
                        {i === 1 && !c && (
                          <span className="select-none rounded bg-amber-100 px-1 py-0.5 text-[10px] font-semibold text-amber-800">分けられません</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
