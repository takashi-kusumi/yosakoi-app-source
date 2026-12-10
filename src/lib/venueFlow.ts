// 公式の演舞順の表から、自チームの演舞ごとに「同じ会場の前3チーム・後ろ3チーム」を求める。
// サーバー・ブラウザどちらからも使える（取り込み前の確認画面でも同じ計算をする）。

import { minutesOf } from "./scheduleParse";

export type SlotLike = { venue: string; timeText: string; team: string };

export type FlowEntry = { timeText: string; team: string };

export type OwnFlow = {
  venue: string;
  timeText: string;
  minutes: number;
  team: string;
  /** 前のチーム（古い順。最大3つ） */
  before: FlowEntry[];
  /** 後ろのチーム（早い順。最大3つ） */
  after: FlowEntry[];
};

export const FLOW_SIDE_COUNT = 3;

/** 自チームのセル（チーム名に keyword が入っているもの）ごとに、同じ会場の前後のチームを並べる */
export function computeOwnFlows(slots: SlotLike[], keyword: string): OwnFlow[] {
  const key = keyword.trim();
  if (!key) return [];
  const byVenue = new Map<string, (SlotLike & { minutes: number })[]>();
  for (const s of slots) {
    const minutes = minutesOf(s.timeText);
    if (minutes === null) continue;
    const list = byVenue.get(s.venue) ?? [];
    list.push({ ...s, minutes });
    byVenue.set(s.venue, list);
  }
  const flows: OwnFlow[] = [];
  for (const [venue, list] of byVenue) {
    list.sort((a, b) => a.minutes - b.minutes);
    list.forEach((s, i) => {
      if (!s.team.includes(key)) return;
      flows.push({
        venue,
        timeText: s.timeText,
        minutes: s.minutes,
        team: s.team,
        before: list.slice(Math.max(0, i - FLOW_SIDE_COUNT), i).map(({ timeText, team }) => ({ timeText, team })),
        after: list.slice(i + 1, i + 1 + FLOW_SIDE_COUNT).map(({ timeText, team }) => ({ timeText, team })),
      });
    });
  }
  return flows.sort((a, b) => a.minutes - b.minutes);
}

/**
 * しおりの演舞の行に合う流れを探す（開始時刻が同じもの）。
 * 開始時刻を直した行は、直す前の時刻（公式の表の時刻）で探す。
 */
export function flowForRow(
  flows: OwnFlow[],
  row: { startText: string | null; changedFrom: string | null }
): OwnFlow | null {
  const m = minutesOf(row.changedFrom ?? row.startText);
  if (m === null) return null;
  return flows.find((f) => f.minutes === m) ?? null;
}
