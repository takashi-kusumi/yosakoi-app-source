import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { shownNameSql } from "@/lib/memberName";
import { db } from "@/db";
import {
  events,
  feeCharges,
  feeItems,
  members,
  responses,
  surveyAnswerOptions,
  surveyAnswers,
  surveyOptions,
  surveyQuestions,
  surveyResponses,
  surveys,
  type FeeBreakdownLine,
} from "@/db/schema";
import { getCurrentMember } from "@/lib/auth";
import { newId } from "@/lib/id";
import { features } from "@/orgs";
import { isMasterAdmin } from "@/lib/master";
import { isMultiDay } from "@/lib/multiday";
import { computePerson, feeKindHasEvent, feeKindRoleFromFestival, sumLines, type FeePerson, type FeeRuleSet } from "@/lib/feeRules";

// ==================== 会計担当かどうか ====================

type MemberLike = {
  id: string;
  role: string;
  googleEmail: string | null;
  isActive: boolean;
  isGuest: boolean;
  isTreasurer: boolean;
};

/** 会計担当か。マスター管理者は、設定しなくても常に会計担当としてすべて使える */
export async function isTreasurer(member: MemberLike | null): Promise<boolean> {
  if (!member || !features.fees || !member.isActive || member.isGuest) return false;
  return member.isTreasurer || (await isMasterAdmin(member));
}

/** 会計担当のログイン中メンバー（そうでなければ null） */
export async function getTreasurer() {
  const member = await getCurrentMember();
  return member && (await isTreasurer(member)) ? member : null;
}

// ==================== 請求の対象と金額の計算 ====================

type Charge = typeof feeCharges.$inferSelect;
type MemberRow = typeof members.$inferSelect;
type ResponseRow = typeof responses.$inferSelect;

type Ctx = {
  charge: Charge;
  multiDay: boolean;
  /** 予定への回答（参加の人だけ） */
  attending: Map<string, ResponseRow>;
  /** メンバーごとの、お祭りでの役割（参加・調整中の人。年会費・衣装代は選んだお祭りの回答から） */
  roles: Map<string, string>;
  /** 宿泊する、と答えたメンバー */
  lodging: Set<string>;
  /** 宿泊のアンケートに答えた人（お子さんの分を、親が別に答えているかを見る） */
  lodgingAnswered: Set<string>;
};

async function loadCtx(charge: Charge): Promise<Ctx> {
  let multiDay = false;
  const attending = new Map<string, ResponseRow>();
  const roles = new Map<string, string>();
  if (charge.eventId && feeKindHasEvent(charge.kind)) {
    const [event] = await db.select().from(events).where(eq(events.id, charge.eventId)).limit(1);
    if (event) multiDay = isMultiDay(event);
    const rows = await db
      .select()
      .from(responses)
      .where(and(eq(responses.eventId, charge.eventId), eq(responses.status, "ATTENDING")));
    for (const r of rows) {
      attending.set(r.memberId, r);
      if (r.role) roles.set(r.memberId, r.role);
    }
  } else if (charge.eventId && feeKindRoleFromFestival(charge.kind)) {
    // 年会費・衣装代：選んだお祭りで役割を決めた人（参加・調整中）の役割を使う
    const rows = await db
      .select()
      .from(responses)
      .where(and(eq(responses.eventId, charge.eventId), inArray(responses.status, ["ATTENDING", "UNDECIDED"])));
    for (const r of rows) if (r.role) roles.set(r.memberId, r.role);
  }
  const lodging = new Set<string>();
  if (charge.lodgingOptionId) {
    const rows = await db
      .select({ memberId: surveyResponses.memberId })
      .from(surveyAnswerOptions)
      .innerJoin(surveyAnswers, eq(surveyAnswers.id, surveyAnswerOptions.answerId))
      .innerJoin(surveyResponses, eq(surveyResponses.id, surveyAnswers.responseId))
      .where(eq(surveyAnswerOptions.optionId, charge.lodgingOptionId));
    for (const r of rows) lodging.add(r.memberId);
  }
  const lodgingAnswered = (await lodgingSurveyStatus(charge))?.answered ?? new Set<string>();
  return { charge, multiDay, attending, roles, lodging, lodgingAnswered };
}

export const ruleSetOf = (c: Charge): FeeRuleSet => ({
  prices: c.prices,
  partialAdjust: c.partialAdjust,
  lodgingAmount: c.lodgingAmount,
  hasLodgingQuestion: !!c.lodgingOptionId,
});

/** 対象にできる支払う人（自動で拾う人）。お子さんは親にまとめるので、親のメンバー行を返す */
async function autoPayerIds(ctx: Ctx): Promise<string[]> {
  const { charge } = ctx;
  // 金額のきまり（表）が空の請求は、人を自動では拾わない（選んだ人だけに請求する請求）
  if (!Object.values(charge.prices).some((row) => Object.values(row).some((n) => n > 0))) return [];
  if (charge.kind === "ANNUAL") {
    const rows = await db
      .select({ id: members.id })
      .from(members)
      .where(and(eq(members.isActive, true), eq(members.isGuest, false), eq(members.isApproved, true)))
      .orderBy(asc(members.displayName));
    return rows.map((r) => r.id);
  }
  if (feeKindHasEvent(charge.kind)) {
    const ids = [...ctx.attending.keys()];
    if (ids.length === 0) return [];
    const rows = await db.select().from(members).where(inArray(members.id, ids));
    const payers = new Set<string>();
    for (const m of rows) {
      if (!m.isActive) continue;
      if (m.parentId) payers.add(m.parentId);
      else if (!m.isGuest) payers.add(m.id);
    }
    return [...payers];
  }
  return [];
}

/** 1人の支払う人（と、お子さん）の金額と内訳 */
async function buildFor(ctx: Ctx, payerId: string): Promise<{ amount: number; breakdown: FeeBreakdownLine[] } | null> {
  const { charge } = ctx;
  const [payer] = await db.select().from(members).where(eq(members.id, payerId)).limit(1);
  if (!payer || payer.isGuest) return null;
  const children: MemberRow[] = features.children
    ? await db
        .select()
        .from(members)
        .where(and(eq(members.parentId, payerId), eq(members.isActive, true)))
        .orderBy(asc(members.createdAt))
    : [];
  const rules = ruleSetOf(charge);
  const byEvent = feeKindHasEvent(charge.kind);
  const persons: FeePerson[] = [];
  const mk = (m: MemberRow, withLodging: boolean): FeePerson => {
    const r = ctx.attending.get(m.id);
    return {
      name: m.displayName,
      category: m.memberCategory,
      role: ctx.roles.get(m.id) ?? null,
      partial: ctx.multiDay && !!r?.attendDays,
      lodging: withLodging,
    };
  };
  const payerLodging = ctx.lodging.has(payer.id);
  if (!byEvent || ctx.attending.has(payer.id) || ![...children].some((c) => ctx.attending.has(c.id))) {
    persons.push(mk(payer, payerLodging));
  }
  for (const c of children) {
    if (byEvent && !ctx.attending.has(c.id)) continue;
    // お子さんの宿泊は、アンケートでお子さんの分も答えていればその答え、なければ親と同じ答えにする
    persons.push(mk(c, ctx.lodgingAnswered.has(c.id) ? ctx.lodging.has(c.id) : payerLodging));
  }
  const breakdown = persons.flatMap((p) => computePerson(rules, p));
  return { amount: Math.max(0, sumLines(breakdown)), breakdown };
}

/** 請求を作った直後に、対象の人の一覧を作る */
export async function createItemsForCharge(charge: Charge): Promise<number> {
  const ctx = await loadCtx(charge);
  const ids = await autoPayerIds(ctx);
  let n = 0;
  for (const id of ids) {
    const b = await buildFor(ctx, id);
    if (!b) continue;
    await db
      .insert(feeItems)
      .values({ id: newId(), chargeId: charge.id, memberId: id, amount: b.amount, breakdown: b.breakdown })
      .onConflictDoNothing();
    n++;
  }
  return n;
}

/** 一覧にまだ入っていない人（請求のあとに登録・参加した人）。名前つき */
export async function pendingCandidates(charge: Charge): Promise<{ id: string; name: string }[]> {
  const ctx = await loadCtx(charge);
  const ids = await autoPayerIds(ctx);
  if (ids.length === 0) return [];
  const have = await db.select({ memberId: feeItems.memberId }).from(feeItems).where(eq(feeItems.chargeId, charge.id));
  const haveSet = new Set(have.map((h) => h.memberId));
  const missing = ids.filter((i) => !haveSet.has(i));
  if (missing.length === 0) return [];
  const rows = await db.select({ id: members.id, name: shownNameSql }).from(members).where(inArray(members.id, missing));
  return rows.sort((a, b) => a.name.localeCompare(b.name, "ja"));
}

/** 人を一覧に追加する（自動で拾った人・手で選んだ人）。追加できた人数を返す */
export async function addMembersToCharge(
  charge: Charge,
  entries: { id: string; amount?: number | null }[],
  /** true: すでに一覧にいる人も、指定した金額に直す（請求を作るとき） */
  overwrite = false
): Promise<number> {
  const ctx = await loadCtx(charge);
  let n = 0;
  for (const { id, amount } of entries) {
    // お子さんを選んだ場合は親にまとめる
    const [m] = await db.select().from(members).where(eq(members.id, id)).limit(1);
    if (!m) continue;
    const payerId = m.parentId ?? m.id;
    const b = await buildFor(ctx, payerId);
    if (!b) continue;
    const manual = amount !== null && amount !== undefined;
    // 金額を直接入れた人は、内訳を「指定の金額」1行にして、手で直した扱いにする
    const payerName = m.parentId ? ((await db.select({ n: members.displayName }).from(members).where(eq(members.id, payerId)).limit(1))[0]?.n ?? "") : m.displayName;
    const breakdown: FeeBreakdownLine[] = manual ? [{ label: payerName || "請求", amount }] : b.breakdown;
    const values = { amount: manual ? amount : b.amount, manualAmount: manual, breakdown };
    const inserted = await db
      .insert(feeItems)
      .values({ id: newId(), chargeId: charge.id, memberId: payerId, ...values })
      .onConflictDoNothing()
      .returning({ id: feeItems.id });
    if (inserted.length === 0 && overwrite && manual) {
      await db
        .update(feeItems)
        .set({ ...values, updatedAt: new Date() })
        .where(and(eq(feeItems.chargeId, charge.id), eq(feeItems.memberId, payerId), eq(feeItems.status, "UNPAID")));
    }
    n += inserted.length;
  }
  return n;
}

/** 未払い・金額を直していない人の金額を、今のきまりと出欠・アンケートで計算し直す。直した人数を返す */
export async function recalcCharge(charge: Charge): Promise<number> {
  const ctx = await loadCtx(charge);
  const items = await db
    .select()
    .from(feeItems)
    .where(and(eq(feeItems.chargeId, charge.id), eq(feeItems.status, "UNPAID"), eq(feeItems.manualAmount, false)));
  let n = 0;
  for (const it of items) {
    const b = await buildFor(ctx, it.memberId);
    if (!b) continue;
    if (b.amount !== it.amount || JSON.stringify(b.breakdown) !== JSON.stringify(it.breakdown)) {
      await db
        .update(feeItems)
        .set({ amount: b.amount, breakdown: b.breakdown, updatedAt: new Date() })
        .where(eq(feeItems.id, it.id));
      n++;
    }
  }
  return n;
}

// ==================== 一覧の取り出し ====================

export type ChargeSummary = {
  charge: Charge;
  total: number;
  paid: number;
  unpaid: number;
  /** 未払いのうち、メンバーが「払いました」を押して確認待ちの件数 */
  waiting: number;
  paidAmount: number;
  unpaidAmount: number;
};

export async function listChargeSummaries(): Promise<ChargeSummary[]> {
  const charges = await db.select().from(feeCharges).orderBy(asc(feeCharges.createdAt));
  const items = charges.length
    ? await db
        .select({ chargeId: feeItems.chargeId, status: feeItems.status, amount: feeItems.amount, reportedAt: feeItems.reportedAt })
        .from(feeItems)
        .where(
          inArray(
            feeItems.chargeId,
            charges.map((c) => c.id)
          )
        )
    : [];
  return charges
    .map((charge) => {
      const mine = items.filter((i) => i.chargeId === charge.id && i.status !== "EXCLUDED" && i.status !== "WAIVED");
      const paidItems = mine.filter((i) => i.status === "PAID");
      const unpaidItems = mine.filter((i) => i.status === "UNPAID");
      return {
        charge,
        total: mine.length,
        paid: paidItems.length,
        unpaid: unpaidItems.length,
        waiting: unpaidItems.filter((i) => i.reportedAt).length,
        paidAmount: paidItems.reduce((a, i) => a + i.amount, 0),
        unpaidAmount: unpaidItems.reduce((a, i) => a + i.amount, 0),
      };
    })
    .reverse();
}

/** 会計担当のホームのカード用：未払いの件数と、そのうち確認待ち（払いました、と連絡があった）の件数 */
export async function treasurerCounts(): Promise<{ unpaid: number; waiting: number }> {
  const rows = await db.select({ reportedAt: feeItems.reportedAt }).from(feeItems).where(eq(feeItems.status, "UNPAID"));
  return { unpaid: rows.length, waiting: rows.filter((r) => r.reportedAt).length };
}

/** メンバー本人の請求（お子さんの分は親の分にまとまっている） */
export async function myFeeItems(memberId: string) {
  return db
    .select({ item: feeItems, charge: feeCharges })
    .from(feeItems)
    .innerJoin(feeCharges, eq(feeCharges.id, feeItems.chargeId))
    .where(and(eq(feeItems.memberId, memberId), inArray(feeItems.status, ["UNPAID", "PAID"])))
    .orderBy(asc(feeCharges.createdAt));
}

/** 宿泊のアンケートに、答えたメンバー。宿泊の金額を使わない請求は null */
export async function lodgingSurveyStatus(
  charge: Charge
): Promise<{ surveyId: string; surveyTitle: string; answered: Set<string> } | null> {
  if (!charge.lodgingOptionId) return null;
  const [q] = await db
    .select({ questionId: surveyQuestions.id, surveyId: surveys.id, surveyTitle: surveys.title })
    .from(surveyOptions)
    .innerJoin(surveyQuestions, eq(surveyQuestions.id, surveyOptions.questionId))
    .innerJoin(surveys, eq(surveys.id, surveyQuestions.surveyId))
    .where(eq(surveyOptions.id, charge.lodgingOptionId))
    .limit(1);
  if (!q) return null;
  const rows = await db
    .select({ memberId: surveyResponses.memberId })
    .from(surveyAnswers)
    .innerJoin(surveyResponses, eq(surveyResponses.id, surveyAnswers.responseId))
    .where(eq(surveyAnswers.questionId, q.questionId));
  return { surveyId: q.surveyId, surveyTitle: q.surveyTitle, answered: new Set(rows.map((r) => r.memberId)) };
}
