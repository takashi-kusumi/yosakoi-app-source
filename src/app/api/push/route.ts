import { NextRequest, NextResponse } from "next/server";
import { getCurrentMember } from "@/lib/auth";
import { deleteSubscription, isAllowedPushEndpoint, isPushConfigured, saveSubscription } from "@/lib/push";

const str = (v: unknown, max: number) => (typeof v === "string" && v.length > 0 && v.length <= max ? v : null);

/** この端末で通知を受け取る（ブラウザが作った登録情報を保存する）。承認済みのメンバーなら誰でも使える */
export async function POST(request: NextRequest) {
  const member = await getCurrentMember();
  if (!member) return NextResponse.json({ error: "ログインし直してください" }, { status: 401 });
  if (!isPushConfigured()) return NextResponse.json({ error: "通知の設定がまだです" }, { status: 400 });
  const body = await request.json().catch(() => null);
  const endpoint = str(body?.endpoint, 2000);
  const p256dh = str(body?.keys?.p256dh, 200);
  const auth = str(body?.keys?.auth, 100);
  // 送り先は、ブラウザの会社の通知サーバーのURLだけを受け付ける
  if (!endpoint || !isAllowedPushEndpoint(endpoint) || !p256dh || !auth) {
    return NextResponse.json({ error: "登録の情報が正しくありません" }, { status: 400 });
  }
  const ua = request.headers.get("user-agent")?.slice(0, 300) ?? null;
  await saveSubscription(member.id, { endpoint, p256dh, auth }, ua);
  return NextResponse.json({ ok: true });
}

/** この端末の通知をやめる */
export async function DELETE(request: NextRequest) {
  const member = await getCurrentMember();
  if (!member) return NextResponse.json({ error: "ログインし直してください" }, { status: 401 });
  const body = await request.json().catch(() => null);
  const endpoint = str(body?.endpoint, 2000);
  if (endpoint) await deleteSubscription(member.id, endpoint);
  return NextResponse.json({ ok: true });
}
