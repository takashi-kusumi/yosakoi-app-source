import "server-only";
import { features } from "@/orgs";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { members, memberPrivateInfo, responses } from "@/db/schema";
import { birthDateFromForm, genderFromForm, type Gender } from "@/lib/personalInfo";
import { normalizeEmail } from "@/lib/profile";
import { clearResponse, saveResponse } from "@/lib/responses";
import { parseRoleValues } from "@/lib/roles";

// ==================== メンバーのお子さん ====================
// お子さんはログインしない。親が自分のプロフィールから登録し（本名・生年月日・性別・メールアドレス）、
// 予定ごとに「一緒に参加するお子さん」を選ぶ。members には isGuest=true・parentId=親 で保存する
// （isGuest にしておくと、未回答の一覧やメンバー名簿などに出てこない）。

export const MAX_CHILDREN = 10;

export type Child = {
  id: string;
  displayName: string;
  email: string | null;
  birthDate: string | null;
  gender: Gender | null;
  isActive: boolean;
};

/** 親ごとのお子さん（登録順） */
export async function getChildrenByParents(parentIds: string[]): Promise<Map<string, Child[]>> {
  const map = new Map<string, Child[]>();
  // お子さんの機能がオフの団体では、いつも空（画面にも、集計にも出ない）
  if (!features.children || parentIds.length === 0) return map;
  const rows = await db
    .select({
      id: members.id,
      parentId: members.parentId,
      displayName: members.displayName,
      email: members.guestEmail,
      isActive: members.isActive,
      birthDate: memberPrivateInfo.birthDate,
      gender: memberPrivateInfo.gender,
    })
    .from(members)
    .leftJoin(memberPrivateInfo, eq(memberPrivateInfo.memberId, members.id))
    .where(inArray(members.parentId, parentIds))
    .orderBy(asc(members.createdAt));
  for (const r of rows) {
    const list = map.get(r.parentId!) ?? [];
    list.push({
      id: r.id,
      displayName: r.displayName,
      email: r.email,
      birthDate: r.birthDate,
      gender: r.gender,
      isActive: r.isActive,
    });
    map.set(r.parentId!, list);
  }
  return map;
}

export async function getChildren(parentId: string): Promise<Child[]> {
  return (await getChildrenByParents([parentId])).get(parentId)?.filter((c) => c.isActive) ?? [];
}

/** お子さんの登録フォームを読み取る。姓・名・生年月日・性別は必須、メールアドレスは任意（親と別のアドレス） */
export function childFromForm(
  formData: FormData,
  parentEmail: string | null
): { value?: { displayName: string; birthDate: string; gender: Gender | null; email: string | null }; error?: string } {
  const clean = (v: FormDataEntryValue | null) => String(v ?? "").replace(/[\s　]+/g, "").slice(0, 15);
  const lastName = clean(formData.get("lastName"));
  const firstName = clean(formData.get("firstName"));
  if (!lastName || !firstName) return { error: "お子さんの姓と名を入力してください" };
  const birthDate = birthDateFromForm(formData);
  if (!birthDate) return { error: "お子さんの生年月日が正しくありません" };
  // 性別は、生年月日・性別を集める団体だけ。メールアドレスは、入館証を使う団体だけ
  const gender = features.birthDateGender ? genderFromForm(formData) : null;
  if (features.birthDateGender && !gender) return { error: "お子さんの性別を選んでください" };
  const email = features.passIssuer ? normalizeEmail(formData.get("email")) : null;
  if (email === undefined) return { error: "お子さんのメールアドレスの形式が正しくありません" };
  if (email && parentEmail && email.toLowerCase() === parentEmail.toLowerCase()) {
    return { error: "お子さんのメールアドレスは、あなたとは別のアドレスを入力してください（入館証の発行に使います）" };
  }
  return { value: { displayName: `${lastName} ${firstName}`, birthDate, gender, email } };
}

/** その予定での、お子さんごとの回答（親と一緒に「参加」「調整中」になっているお子さんだけ） */
export async function getChildResponses(eventId: string, childIds: string[]) {
  if (childIds.length === 0) return new Map<string, { role: string | null; roleOther: string | null; status: string }>();
  const rows = await db
    .select({ memberId: responses.memberId, status: responses.status, role: responses.role, roleOther: responses.roleOther })
    .from(responses)
    .where(and(eq(responses.eventId, eventId), inArray(responses.memberId, childIds)));
  return new Map(
    rows
      .filter((r) => r.status !== "NOT_ATTENDING")
      .map((r) => [r.memberId, { role: r.role, roleOther: r.roleOther, status: r.status as string }])
  );
}

/** 予定ごとの、お子さんの参加（参加しているお子さんだけ）。まとめて回答の画面用 */
export async function getChildResponsesForEvents(eventIds: string[], childIds: string[]) {
  const map = new Map<string, Map<string, { role: string | null; roleOther: string | null }>>();
  if (eventIds.length === 0 || childIds.length === 0) return map;
  const rows = await db
    .select({
      eventId: responses.eventId,
      memberId: responses.memberId,
      status: responses.status,
      role: responses.role,
      roleOther: responses.roleOther,
    })
    .from(responses)
    .where(and(inArray(responses.eventId, eventIds), inArray(responses.memberId, childIds)));
  for (const r of rows) {
    if (r.status === "NOT_ATTENDING") continue;
    const m = map.get(r.eventId) ?? new Map();
    m.set(r.memberId, { role: r.role, roleOther: r.roleOther });
    map.set(r.eventId, m);
  }
  return map;
}

export type ChildPlan = { id: string; displayName: string; attend: boolean; role?: { role: string | null; roleOther: string | null } };

/**
 * 「一緒に参加するお子さん」の選択を検証して、お子さんごとの保存内容にする。
 * - よさこい祭り: お子さんごとに役割を選ぶ（親が「参加」なら必須、「調整中」なら任意）
 * - 練習・イベント: 入館証のため、メールアドレスを登録したお子さんだけ選べる
 */
export function planChildren(params: {
  festival: boolean;
  /** 親の回答（「参加」なら役割は必須、「調整中」なら任意） */
  parentStatus: "ATTENDING" | "UNDECIDED";
  children: Child[];
  selectedIds: Set<string>;
  roleValues: (childId: string) => { role: FormDataEntryValue | null; roleOther: FormDataEntryValue | null };
  eventTitle?: string;
}): { plans?: ChildPlan[]; error?: string } {
  const { festival, parentStatus, children, selectedIds, roleValues, eventTitle } = params;
  const prefix = eventTitle ? `「${eventTitle}」: ` : "";
  const plans: ChildPlan[] = [];
  for (const c of children) {
    if (!selectedIds.has(c.id)) {
      plans.push({ id: c.id, displayName: c.displayName, attend: false });
      continue;
    }
    if (!festival && !c.email && features.passIssuer) {
      return {
        error: `${prefix}${c.displayName}さんのメールアドレスが未登録です。プロフィールで登録してください（入館証の発行に使います）`,
      };
    }
    let role: ChildPlan["role"];
    if (festival) {
      const v = roleValues(c.id);
      const parsed = parseRoleValues(v.role, v.roleOther);
      if (parsed.error) return { error: `${prefix}${c.displayName}さん: ${parsed.error}` };
      if (parentStatus === "ATTENDING" && !parsed.role?.role) {
        return { error: `${prefix}${c.displayName}さんの役割を選んでください` };
      }
      role = parsed.role;
    }
    plans.push({ id: c.id, displayName: c.displayName, attend: true, role });
  }
  return { plans };
}

/** お子さんの参加を保存する（回答と参加日は親と同じ）。変わったお子さんの人数を返す */
export async function applyChildPlans(params: {
  eventId: string;
  plans: ChildPlan[];
  /** 親の回答（「参加」か「調整中」） */
  status: "ATTENDING" | "UNDECIDED";
  attendDays: string | null;
  changedBy: string;
}): Promise<number> {
  const { eventId, plans, status, attendDays, changedBy } = params;
  if (plans.length === 0) return 0;
  const current = await getChildResponses(eventId, plans.map((p) => p.id));
  let changed = 0;
  for (const p of plans) {
    const now = current.get(p.id);
    if (p.attend) {
      const same =
        now &&
        now.status === status &&
        (!p.role || (now.role === p.role.role && (now.roleOther ?? null) === p.role.roleOther));
      if (same) continue;
      await saveResponse({
        eventId,
        memberId: p.id,
        status,
        changedBy,
        proxyBy: null,
        attendDays,
        ...(p.role ? { role: p.role } : {}),
      });
      changed++;
    } else if (now) {
      await clearResponse(eventId, p.id);
      changed++;
    }
  }
  return changed;
}
