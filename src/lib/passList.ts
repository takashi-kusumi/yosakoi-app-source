import "server-only";
import { getEventWithResponses } from "@/lib/queries";
import { dedupeGuestAnswers } from "@/lib/dedupeGuests";
import { STATUS_LABEL } from "@/lib/labels";
import { attendDaysLabel, eventDayKeys } from "@/lib/multiday";
import { splitFullName } from "@/lib/profile";

export type PassListRow = {
  memberId: string;
  name: string;
  /** 姓と名（スペースの無い名前は、全体を姓に入れて名は空） */
  lastName: string;
  firstName: string;
  /** 自己紹介の名前（CSVだけに出す。まだの人は空） */
  nickname: string;
  /** メールアドレス（見せてよい人にだけ渡す。見せない場合は null） */
  email: string | null;
  /** 「メンバー」「子ども（○○さんの家族）」「体験参加」 */
  kind: string;
  status: "ATTENDING" | "UNDECIDED";
  statusLabel: string;
  /** 複数日の予定の参加日（片日参加なら「1日目のみ」など）。参加以外・1日の予定では null */
  days: string | null;
};

export type PassList = {
  event: NonNullable<Awaited<ReturnType<typeof getEventWithResponses>>>["event"];
  multiDay: boolean;
  rows: PassListRow[];
  attendingCount: number;
  undecidedCount: number;
  /** 参加・調整中のうち、お子さん（メンバーの子ども）の人数 */
  childCount: number;
};

/**
 * 入館証用リスト。この予定に「参加」「調整中」の人だけを、参加→調整中の順に並べる。
 * 画面とCSV（/api/admin/events/[id]/pass-export）の両方がこの結果を使う（中身がずれないように）。
 * 「自己紹介の名前」の列はCSVだけに出す（画面のコピーは、貼り付け先の列がずれないように足さない）。
 * メールアドレスは showEmail が true のときだけ入れる。
 */
export async function getPassList(eventId: string, showEmail: boolean): Promise<PassList | null> {
  const detail = await getEventWithResponses(eventId);
  if (!detail) return null;

  const dayKeys = eventDayKeys(detail.event);
  const multiDay = dayKeys.length > 1;
  const statusOrder: Record<string, number> = { ATTENDING: 0, UNDECIDED: 1 };
  const going = dedupeGuestAnswers(detail.answered)
    .filter(({ response }) => response.status === "ATTENDING" || response.status === "UNDECIDED")
    .sort((a, b) => statusOrder[a.response.status] - statusOrder[b.response.status]);

  const rows: PassListRow[] = going.map(({ member, response }) => ({
    memberId: member.id,
    name: member.displayName,
    lastName: splitFullName(member.displayName).last,
    firstName: splitFullName(member.displayName).first,
    nickname: member.nickname ?? "",
    email: showEmail ? (member.googleEmail ?? member.guestEmail ?? "") : null,
    kind: member.isGuest
      ? member.parentId
        ? `子ども（${detail.realNameById.get(member.parentId) ?? ""}さんの家族）`
        : "体験参加"
      : "メンバー",
    status: response.status as "ATTENDING" | "UNDECIDED",
    statusLabel: STATUS_LABEL[response.status] ?? response.status,
    days: multiDay && response.status === "ATTENDING" ? (attendDaysLabel(response.attendDays, dayKeys) ?? "全日") : null,
  }));

  return {
    event: detail.event,
    multiDay,
    rows,
    attendingCount: rows.filter((r) => r.status === "ATTENDING").length,
    undecidedCount: rows.filter((r) => r.status === "UNDECIDED").length,
    childCount: going.filter(({ member }) => !!member.parentId).length,
  };
}
