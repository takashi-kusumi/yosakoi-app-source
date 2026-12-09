/**
 * 体験参加の方は予定ごと（同じ予定でも追加のたび）に別々の人として記録されるので、
 * 名前とメールアドレスが同じ体験の方を1人にまとめる（出欠CSV・入館証用リスト用）。
 * お子さんと、メンバー、メールアドレスのない体験の方はそのまま。
 * 同じ人の回答が複数あるときは「参加」→「調整中」→「不参加」の順で優先する。
 */
const RANK: Record<string, number> = { ATTENDING: 0, UNDECIDED: 1, NOT_ATTENDING: 2 };

export function dedupeGuestAnswers<
  T extends {
    member: { displayName: string; isGuest: boolean; parentId: string | null; googleEmail: string | null; guestEmail: string | null };
    response: { status: string };
  },
>(answered: T[]): T[] {
  const result: T[] = [];
  const index = new Map<string, number>();
  for (const a of answered) {
    const m = a.member;
    const email = (m.guestEmail ?? m.googleEmail ?? "").trim().toLowerCase();
    if (!m.isGuest || m.parentId || !email) {
      result.push(a);
      continue;
    }
    const key = `${m.displayName.trim()}|${email}`;
    const at = index.get(key);
    if (at === undefined) {
      index.set(key, result.length);
      result.push(a);
    } else if ((RANK[a.response.status] ?? 9) < (RANK[result[at].response.status] ?? 9)) {
      result[at] = a;
    }
  }
  return result;
}
