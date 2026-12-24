import { NextResponse } from "next/server";
import { getCurrentMember } from "@/lib/auth";
import { isPushConfigured, sendPushToMembers } from "@/lib/push";

/** 自分の端末に、ためしに通知を送る */
export async function POST() {
  const member = await getCurrentMember();
  if (!member) return NextResponse.json({ error: "ログインし直してください" }, { status: 401 });
  if (!isPushConfigured()) return NextResponse.json({ error: "通知の設定がまだです" }, { status: 400 });
  const sent = await sendPushToMembers([member.id], {
    title: "テスト通知",
    body: "この端末で通知を受け取れます。",
    url: "/dashboard",
  });
  return NextResponse.json({ ok: true, sent });
}
