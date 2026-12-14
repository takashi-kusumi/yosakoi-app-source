import "server-only";
import webpush from "web-push";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { members, pushSubscriptions } from "@/db/schema";
import { newId } from "@/lib/id";

/**
 * プッシュ通知（スマホ・パソコンに届くお知らせ）。
 * 使うには、Vercel の環境変数に VAPID_PUBLIC_KEY と VAPID_PRIVATE_KEY（`npx web-push generate-vapid-keys` で作る鍵の組）を入れる。
 * 入っていなければ、通知の画面は「未設定」と出て、送る処理は何もしない。
 * iPhone は、ホーム画面に追加したアプリから開いたときだけ受け取れる（iOS 16.4 以上）。
 */

export type PushPayload = {
  title: string;
  body: string;
  /** 通知を押したときに開く、アプリの中のページ（例: /admin/members#pending） */
  url: string;
};

export function getVapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY?.trim() || null;
}

export function isPushConfigured(): boolean {
  return !!getVapidPublicKey() && !!process.env.VAPID_PRIVATE_KEY?.trim();
}

/**
 * 通知の送り先として受け付けるのは、ブラウザの会社の通知サーバーだけ。
 * サーバーから任意のURLへ送らせない（社内のアドレスなどへ送らせる攻撃を防ぐ）。
 * - Chrome・Edge（Android 含む）: fcm.googleapis.com
 * - Safari（iPhone・Mac）: web.push.apple.com など *.push.apple.com
 * - Firefox: *.push.services.mozilla.com
 * - Windows の Edge の一部: *.notify.windows.com
 */
const PUSH_HOSTS = ["fcm.googleapis.com"];
const PUSH_HOST_SUFFIXES = [".push.apple.com", ".push.services.mozilla.com", ".notify.windows.com"];

export function isAllowedPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  return PUSH_HOSTS.includes(host) || PUSH_HOST_SUFFIXES.some((s) => host.endsWith(s));
}

let configured = false;
function configure() {
  if (configured) return;
  // 送り主の連絡先（ブラウザの会社が、問題があったときに使う）。mailto: か https: のURL
  // （http: のURLは使えないので、手元の確認などで APP_URL が http: のときは仮の https: のURLにする）
  const usable = (v?: string) => (v && /^(https:|mailto:)/.test(v.trim()) ? v.trim() : null);
  const subject = usable(process.env.VAPID_SUBJECT) ?? usable(process.env.APP_URL) ?? "https://localhost";
  webpush.setVapidDetails(subject, getVapidPublicKey()!, process.env.VAPID_PRIVATE_KEY!.trim());
  configured = true;
}

/** 端末の登録を保存する（同じ端末をもう一度登録したら、上書きする） */
export async function saveSubscription(
  memberId: string,
  sub: { endpoint: string; p256dh: string; auth: string },
  userAgent: string | null
) {
  await db
    .insert(pushSubscriptions)
    .values({ id: newId(), memberId, ...sub, userAgent })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { memberId, p256dh: sub.p256dh, auth: sub.auth, userAgent },
    });
}

export async function deleteSubscription(memberId: string, endpoint: string) {
  await db
    .delete(pushSubscriptions)
    .where(and(eq(pushSubscriptions.memberId, memberId), eq(pushSubscriptions.endpoint, endpoint)));
}

export async function countSubscriptions(memberId: string): Promise<number> {
  const rows = await db
    .select({ id: pushSubscriptions.id })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.memberId, memberId));
  return rows.length;
}

/** 指定した人たちの、登録済みの端末すべてに送る。届かなくなった端末の登録は消す。失敗しても例外は投げない */
export async function sendPushToMembers(memberIds: string[], payload: PushPayload): Promise<number> {
  if (!isPushConfigured() || memberIds.length === 0) return 0;
  configure();
  // 念のため、送る直前にも送り先を確かめる（通知サーバー以外の登録は送らずに消す）
  const all = await db.select().from(pushSubscriptions).where(inArray(pushSubscriptions.memberId, memberIds));
  const subs = all.filter((s) => isAllowedPushEndpoint(s.endpoint));
  const body = JSON.stringify(payload);
  const gone: string[] = all.filter((s) => !isAllowedPushEndpoint(s.endpoint)).map((s) => s.id);
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        // TTL: 端末の電源が切れていても、1日以内につながれば届ける
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
          TTL: 60 * 60 * 24,
        });
        sent++;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        // 404・410 は「この端末はもう受け取らない」の意味なので、登録を消す
        if (status === 404 || status === 410) gone.push(s.id);
        // 送り先のURLは秘密の宛先なので、ログには状態の番号（またはエラーの種類）だけを残す
        else console.error("プッシュ通知を送れませんでした", status ?? (err as Error)?.name ?? "unknown");
      }
    })
  );
  if (gone.length > 0) await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.id, gone));
  return sent;
}

/** 管理者（利用中・承認済み）全員に送る */
export async function sendPushToAdmins(payload: PushPayload): Promise<number> {
  if (!isPushConfigured()) return 0;
  const admins = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.role, "ADMIN"), eq(members.isActive, true), eq(members.isApproved, true)));
  return sendPushToMembers(
    admins.map((a) => a.id),
    payload
  );
}
