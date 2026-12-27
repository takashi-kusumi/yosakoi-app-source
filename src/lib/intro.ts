import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { memberIntros, members } from "@/db/schema";
import { INTRO_LIMITS, type IntroView } from "@/lib/introFields";

// 写真は縦長（720×960）のJPEG（Base64）。大きすぎるものは受け付けない
const MAX_PHOTO_BASE64_LENGTH = 1_000_000;

const photoUrl = (memberId: string, updatedAt: Date, hasPhoto: boolean) =>
  hasPhoto ? `/api/members/${memberId}/photo?v=${updatedAt.getTime()}` : null;

const cols = {
  memberId: memberIntros.memberId,
  realName: members.displayName,
  nickname: memberIntros.nickname,
  joinedYear: memberIntros.joinedYear,
  reason: memberIntros.reason,
  job: memberIntros.job,
  mainRole: memberIntros.mainRole,
  message: memberIntros.message,
  hasPhoto: sql<boolean>`${memberIntros.photoBase64} is not null`,
  isHidden: memberIntros.isHidden,
  updatedAt: memberIntros.updatedAt,
  // 承認待ちの人の自己紹介は、承認されるまで本人と管理者にだけ見せる
  isApproved: members.isApproved,
};

type Row = { hasPhoto: boolean; isHidden: boolean; updatedAt: Date; isApproved: boolean } & Omit<IntroView, "photoUrl">;
const toView = (r: Row) => ({ ...r, photoUrl: photoUrl(r.memberId, r.updatedAt, r.hasPhoto) });

/** メンバー紹介の一覧（利用中で承認済みのメンバーだけ。入部年度の新しい順）。写真そのものは読み込まない */
export async function listIntros() {
  const rows = await db
    .select(cols)
    .from(memberIntros)
    .innerJoin(members, eq(members.id, memberIntros.memberId))
    .where(and(eq(members.isActive, true), eq(members.isGuest, false), eq(members.isApproved, true)))
    .orderBy(sql`${memberIntros.joinedYear} desc nulls last`, desc(memberIntros.createdAt));
  return rows.map(toView);
}

export async function getIntro(memberId: string) {
  const [row] = await db
    .select(cols)
    .from(memberIntros)
    .innerJoin(members, eq(members.id, memberIntros.memberId))
    .where(eq(memberIntros.memberId, memberId))
    .limit(1);
  return row ? toView(row) : null;
}

export async function getIntroPhoto(memberId: string): Promise<{ data: Buffer; updatedAt: Date } | null> {
  const [row] = await db
    .select({ photo: memberIntros.photoBase64, updatedAt: memberIntros.updatedAt })
    .from(memberIntros)
    .where(eq(memberIntros.memberId, memberId))
    .limit(1);
  if (!row?.photo) return null;
  return { data: Buffer.from(row.photo, "base64"), updatedAt: row.updatedAt };
}

const text = (v: FormDataEntryValue | null, max: number) => {
  const s = String(v ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
  return s || null;
};

/** 自己紹介フォームを読み取る。写真を含めて、全部の項目が必須（hasPhoto は、すでに写真を保存してあるか） */
export function introFromForm(formData: FormData, hasPhoto: boolean): {
  value?: {
    nickname: string;
    joinedYear: number;
    reason: string;
    job: string;
    mainRole: string;
    message: string;
  };
  /** 新しい写真（Base64）。undefined は変更なし（写真は必須なので、写真だけを外すことはできない） */
  photo?: string;
  error?: string;
} {
  const nickname = text(formData.get("nickname"), INTRO_LIMITS.nickname)?.replace(/\n/g, " ");
  if (!nickname) return { error: "ニックネームを入力してください" };
  const y = Number(formData.get("joinedYear") || 0);
  const joinedYear = Number.isInteger(y) && y >= 2000 && y <= 2100 ? y : null;

  if (!joinedYear) return { error: "入部年度を選んでください" };
  const reason = text(formData.get("reason"), INTRO_LIMITS.reason);
  if (!reason) return { error: "入部した理由を入力してください" };
  const job = text(formData.get("job"), INTRO_LIMITS.job)?.replace(/\n/g, " ");
  if (!job) return { error: "お仕事を入力してください" };
  const mainRole = text(formData.get("mainRole"), INTRO_LIMITS.mainRole)?.replace(/\n/g, " ");
  if (!mainRole) return { error: "メインの役割を入力してください" };
  const message = text(formData.get("message"), INTRO_LIMITS.message);
  if (!message) return { error: "みんなへ一言を入力してください" };

  let photo: string | undefined;
  const data = String(formData.get("photoData") || "");
  if (data) {
    const m = data.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
    if (!m || m[1].length > MAX_PHOTO_BASE64_LENGTH) return { error: "写真を読み込めませんでした。別の写真で試してください" };
    photo = m[1];
  }
  if (!photo && !hasPhoto) return { error: "写真を選んでください" };

  return {
    value: { nickname, joinedYear, reason, job, mainRole, message },
    photo,
  };
}
