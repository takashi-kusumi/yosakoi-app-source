import "server-only";
import { importPKCS8, SignJWT } from "jose";
import { EVENT_TYPE_LABELS } from "@/lib/labels";

/**
 * Googleカレンダー連携（サービスアカウント方式）。
 * 環境変数:
 *   GOOGLE_CALENDAR_ID            予定を書き込むカレンダーのID（カレンダーの設定 →「カレンダーの統合」に表示）
 *   GOOGLE_SERVICE_ACCOUNT_JSON   サービスアカウントの鍵（JSONファイルの中身をそのまま貼り付け）
 * カレンダー側で、サービスアカウントのメールアドレスに「予定の変更」権限を共有しておく必要がある。
 * 連携は「できるだけ反映する」方針で、失敗してもアプリ側の操作は止めない（呼び出し側でメッセージを出す）。
 */

type ServiceAccount = { client_email: string; private_key: string };

function readServiceAccount(): ServiceAccount | null {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceAccount>;
    if (!parsed.client_email || !parsed.private_key) return null;
    return { client_email: parsed.client_email, private_key: parsed.private_key.replace(/\\n/g, "\n") };
  } catch {
    return null;
  }
}

export function isCalendarSyncConfigured(): boolean {
  return !!process.env.GOOGLE_CALENDAR_ID && !!readServiceAccount();
}

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.token;
  const sa = readServiceAccount();
  if (!sa) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON が正しく設定されていません");

  const key = await importPKCS8(sa.private_key, "RS256");
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/calendar.events" })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(sa.client_email)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(key);

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Googleの認証に失敗しました (${res.status}): ${await res.text()}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

function calendarEventsUrl(eventId?: string) {
  const cal = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID ?? "");
  const base = `https://www.googleapis.com/calendar/v3/calendars/${cal}/events`;
  return eventId ? `${base}/${encodeURIComponent(eventId)}` : base;
}

type SyncableEvent = {
  id: string;
  type: string;
  title: string;
  eventDate: Date | null;
  hasStartTime: boolean;
  endDay: string | null;
  endDate: Date | null;
  location: string | null;
  description: string | null;
  feeAmount: number | null;
  googleCalendarEventId: string | null;
};

/** JSTの "YYYY-MM-DD"（終日の予定用） */
function jstDay(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** "YYYY-MM-DD" の翌日（Googleカレンダーの終日予定の end は「最終日の翌日」を指定する） */
function nextDay(key: string): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function buildBody(event: SyncableEvent, appUrl: string) {
  const start = event.eventDate!;
  // 終了時刻が無い予定は、カレンダー上は1時間の予定として登録する
  const end = event.endDate ?? new Date(start.getTime() + 60 * 60 * 1000);
  const lines = [
    event.description ?? "",
    event.feeAmount != null ? `参加費: ${event.feeAmount.toLocaleString()}円` : "",
    `出欠の回答はこちら: ${appUrl}/events/${event.id}`,
  ].filter(Boolean);
  return {
    summary: `【${EVENT_TYPE_LABELS[event.type] ?? "予定"}】${event.title}`,
    location: event.location ?? undefined,
    description: lines.join("\n\n"),
    // 開始時刻が未定の予定は「終日」の予定として登録する
    // 複数日の予定（2日間のお祭りなど）は、初日〜最終日の「終日」の予定として登録する
    ...(event.endDay && event.endDay > jstDay(start)
      ? { start: { date: jstDay(start) }, end: { date: nextDay(event.endDay) } }
      : event.hasStartTime
      ? {
          start: { dateTime: start.toISOString(), timeZone: "Asia/Tokyo" },
          end: { dateTime: end.toISOString(), timeZone: "Asia/Tokyo" },
        }
      : { start: { date: jstDay(start) }, end: { date: jstDay(new Date(start.getTime() + 24 * 60 * 60 * 1000)) } }),
  };
}

async function deleteRemote(googleEventId: string, token: string) {
  const res = await fetch(calendarEventsUrl(googleEventId), {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  // 既にカレンダー側で消されている場合（404/410）は成功扱い
  if (!res.ok && res.status !== 404 && res.status !== 410) {
    throw new Error(`Googleカレンダーの予定の削除に失敗しました (${res.status})`);
  }
}

export type SyncResult =
  | { status: "skipped" }
  | { status: "ok"; googleCalendarEventId: string | null }
  | { status: "error"; message: string };

/**
 * 予定をGoogleカレンダーに反映する（作成・更新）。日時未定の予定はカレンダーから外す。
 * 戻り値の googleCalendarEventId を events テーブルに保存すること。
 */
export async function syncEventToCalendar(event: SyncableEvent, appUrl: string): Promise<SyncResult> {
  if (!isCalendarSyncConfigured()) return { status: "skipped" };
  try {
    const token = await getAccessToken();

    if (!event.eventDate) {
      if (event.googleCalendarEventId) await deleteRemote(event.googleCalendarEventId, token);
      return { status: "ok", googleCalendarEventId: null };
    }

    const body = JSON.stringify(buildBody(event, appUrl));
    const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

    if (event.googleCalendarEventId) {
      // PATCH（部分更新）だと、時刻ありの予定を「終日」に変えたときに、カレンダー側に残った時刻と
      // 新しい日付が混ざって 400 エラーになる。PUT（全体を置き換え）で更新する
      const res = await fetch(calendarEventsUrl(event.googleCalendarEventId), {
        method: "PUT",
        headers,
        body,
        cache: "no-store",
      });
      if (res.ok) return { status: "ok", googleCalendarEventId: event.googleCalendarEventId };
      // カレンダー側で予定が消されていた場合は、作り直す
      if (res.status !== 404 && res.status !== 410) {
        throw new Error(`Googleカレンダーの予定の更新に失敗しました (${res.status}): ${await res.text()}`);
      }
    }

    const res = await fetch(calendarEventsUrl(), { method: "POST", headers, body, cache: "no-store" });
    if (!res.ok) throw new Error(`Googleカレンダーへの登録に失敗しました (${res.status}): ${await res.text()}`);
    const created = (await res.json()) as { id: string };
    return { status: "ok", googleCalendarEventId: created.id };
  } catch (err) {
    console.error("[googleCalendar] sync failed", err);
    return { status: "error", message: err instanceof Error ? err.message : String(err) };
  }
}

export async function removeEventFromCalendar(googleEventId: string | null): Promise<SyncResult> {
  if (!googleEventId || !isCalendarSyncConfigured()) return { status: "skipped" };
  try {
    await deleteRemote(googleEventId, await getAccessToken());
    return { status: "ok", googleCalendarEventId: null };
  } catch (err) {
    console.error("[googleCalendar] delete failed", err);
    return { status: "error", message: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Google APIのエラー内容から、管理者向けの原因と対処を推測して返す。
 * （連携の設定ミスはほぼこのどれかに当てはまる）
 */
export function explainCalendarError(message: string): string {
  if (/accessNotConfigured|has not been used|SERVICE_DISABLED|is disabled/i.test(message)) {
    return "Google Cloudで「Google Calendar API」が有効になっていません。APIとサービス →ライブラリから有効にしてください。";
  }
  if (/invalid_grant|invalid_client|Invalid JWT|unauthorized_client|PKCS8|private key|GOOGLE_SERVICE_ACCOUNT_JSON/i.test(message)) {
    return "サービスアカウントの鍵（GOOGLE_SERVICE_ACCOUNT_JSON）が正しく貼り付けられていない可能性があります。JSONの中身を{から}まで全部貼り直してください。";
  }
  if (/\(404\)|notFound|Not Found/i.test(message)) {
    return "カレンダーが見つかりません。GOOGLE_CALENDAR_ID が正しいか、そのカレンダーをサービスアカウントのメールアドレスに共有しているか確認してください。";
  }
  if (/\(403\)|forbidden|requiredAccessLevel|insufficient/i.test(message)) {
    return "カレンダーへの書き込み権限がありません。サービスアカウントへの共有の権限を「予定の変更」にしてください。";
  }
  return `原因不明のエラーです: ${message.slice(0, 200)}`;
}

/** 予定の作成・更新後に呼ぶ: カレンダーへ反映し、IDをDBに保存する。失敗時はメッセージの補足文を返す */
export const CALENDAR_ERROR_NOTE = "（Googleカレンダーへの反映に失敗しました。管理画面の「カレンダーに再反映」をお試しください）";

/** 1件の予定の反映に失敗したときの補足文（原因の推測も付ける） */
export function calendarErrorNote(message: string): string {
  return `（Googleカレンダーへの反映に失敗しました。${explainCalendarError(message)}）`;
}
