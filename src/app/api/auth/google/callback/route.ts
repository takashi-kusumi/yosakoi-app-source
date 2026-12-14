import { NextRequest, NextResponse, after } from "next/server";
import { db } from "@/db";
import { members } from "@/db/schema";
import { eq } from "drizzle-orm";
import { exchangeGoogleCodeForToken, fetchGoogleProfile } from "@/lib/google";
import { resolveAppUrl } from "@/lib/appUrl";
import { createSession } from "@/lib/auth";
import { newId } from "@/lib/id";
import { org, features } from "@/orgs";
import { sendPushToAdmins } from "@/lib/push";

export async function GET(request: NextRequest) {
  const appUrl = resolveAppUrl(request.nextUrl.origin);
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const googleError = searchParams.get("error");
  const savedState = request.cookies.get("google_oauth_state")?.value;

  const fail = (message: string) => {
    const response = NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(message)}`, appUrl)
    );
    response.cookies.delete("google_oauth_state");
    return response;
  };

  if (googleError) {
    return fail(`Googleログインがキャンセルされました (${googleError})`);
  }
  if (!code || !state || !savedState || state !== savedState) {
    return fail("ログイン処理の検証に失敗しました。もう一度お試しください。");
  }

  try {
    const redirectUri = `${appUrl}/api/auth/google/callback`;
    const tokenResult = await exchangeGoogleCodeForToken(code, redirectUri);
    const profile = await fetchGoogleProfile(tokenResult.access_token);

    const [existing] = await db
      .select()
      .from(members)
      .where(eq(members.googleSub, profile.sub))
      .limit(1);

    let member = existing;

    if (!member) {
      // 最初の管理者の決め方は、団体の設定（src/orgs/）で決まる。
      // - firstLogin: まだ管理者が一人もいない場合、最初にログインした人が自動的に管理者になる
      // - email: 環境変数 MASTER_ADMIN_EMAIL のメールアドレスの人だけが、最初の管理者になる
      // それ以外の人は「承認待ち」で入り、管理者が承認するまで、承認待ちの画面と自己紹介の入力しか使えない。
      let becomesAdmin: boolean;
      if (org.firstAdmin === "email") {
        const configured = process.env.MASTER_ADMIN_EMAIL?.trim().toLowerCase();
        if (!configured) {
          return fail("最初の管理者のメールアドレス（MASTER_ADMIN_EMAIL）が設定されていません。運営の方にご連絡ください。");
        }
        becomesAdmin = (profile.email ?? "").toLowerCase() === configured;
      } else {
        const existingAdmins = await db
          .select({ id: members.id })
          .from(members)
          .where(eq(members.role, "ADMIN"))
          .limit(1);
        becomesAdmin = existingAdmins.length === 0;
      }

      const displayName =
        profile.name?.trim() || profile.email?.split("@")[0] || "メンバー";

      const [created] = await db
        .insert(members)
        .values({
          id: newId(),
          googleSub: profile.sub,
          googleEmail: profile.email ?? null,
          displayName,
          pictureUrl: profile.picture,
          role: becomesAdmin ? "ADMIN" : "MEMBER",
          // 最初の管理者だけは承認なしで入れる
          isApproved: becomesAdmin,
          // 最初の管理者は、生年月日などの個人情報も見られる（生年月日を集める団体だけ）
          canViewPersonalInfo: becomesAdmin && features.birthDateGender,
        })
        .returning();
      member = created;
      // 承認待ちの人が来たことを、管理者のスマホに通知する（ログインの表示は待たせない）
      if (!created.isApproved) {
        after(() =>
          sendPushToAdmins({
            title: "承認待ちの人がいます",
            body: `${created.displayName}さんがはじめてログインしました。部員か確認して、承認してください。`,
            url: "/admin/members#pending",
          }).catch((err) => console.error("承認待ちの通知を送れませんでした", err))
        );
      }
    } else if (
      (profile.picture && member.pictureUrl !== profile.picture) ||
      (profile.email ?? null) !== member.googleEmail
    ) {
      const [updated] = await db
        .update(members)
        .set({
          pictureUrl: profile.picture ?? member.pictureUrl,
          googleEmail: profile.email ?? null,
          updatedAt: new Date(),
        })
        .where(eq(members.id, member.id))
        .returning();
      member = updated;
    }

    if (!member.isActive) {
      return fail("アカウントが無効化されています。管理者にご連絡ください。");
    }

    await createSession({ memberId: member.id, role: member.role });
    const response = NextResponse.redirect(new URL(member.isApproved ? "/dashboard" : "/pending", appUrl));
    response.cookies.delete("google_oauth_state");
    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : "ログインに失敗しました";
    return fail(message);
  }
}
