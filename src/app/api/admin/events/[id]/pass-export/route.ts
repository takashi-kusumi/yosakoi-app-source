import { NextRequest, NextResponse } from "next/server";
import { features } from "@/orgs";
import { getEventWithResponses } from "@/lib/queries";
import { STATUS_LABEL } from "@/lib/labels";
import { resolveAppUrl } from "@/lib/appUrl";
import { attendDaysLabel, eventDayKeys } from "@/lib/multiday";
import { getAttendanceExportAccess } from "@/lib/passIssuer";

function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * 入館証用リスト。この予定に「参加」「調整中」の人だけを、名前（とメールアドレス）で出す。
 * メールアドレスの列は、マスター管理者と入館証発行担当にだけ出す（通常の管理者は名前だけ）。
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const access = features.passIssuer ? await getAttendanceExportAccess() : null;
  if (!access) {
    const appUrl = resolveAppUrl(request.nextUrl.origin);
    const url = new URL("/dashboard", appUrl);
    url.searchParams.set("error", "この操作はできません");
    return NextResponse.redirect(url);
  }
  const { showEmail } = access;

  const { id: eventId } = await context.params;
  const detail = await getEventWithResponses(eventId);
  if (!detail) {
    return NextResponse.json({ error: "イベントが見つかりません" }, { status: 404 });
  }

  const dayKeys = eventDayKeys(detail.event);
  const multiDay = dayKeys.length > 1;
  const statusOrder: Record<string, number> = { ATTENDING: 0, UNDECIDED: 1 };
  const going = detail.answered
    .filter(({ response }) => response.status === "ATTENDING" || response.status === "UNDECIDED")
    .sort((a, b) => statusOrder[a.response.status] - statusOrder[b.response.status]);

  const rows: string[] = [
    [
      "メンバー名",
      ...(showEmail ? ["メールアドレス"] : []),
      "種別",
      "回答",
      ...(multiDay ? ["参加日"] : []),
    ].join(","),
  ];
  for (const { member, response } of going) {
    rows.push(
      [
        csvEscape(member.displayName),
        ...(showEmail ? [csvEscape(member.googleEmail ?? member.guestEmail ?? "")] : []),
        member.isGuest
          ? member.parentId
            ? csvEscape(`子ども（${detail.nameById.get(member.parentId) ?? ""}さんの家族）`)
            : "体験参加"
          : "メンバー",
        csvEscape(STATUS_LABEL[response.status] ?? response.status),
        ...(multiDay
          ? [response.status === "ATTENDING" ? csvEscape(attendDaysLabel(response.attendDays, dayKeys) ?? "全日") : ""]
          : []),
      ].join(",")
    );
  }

  // Excelでの文字化けを避けるためUTF-8 BOMを付与
  const csv = "﻿" + rows.join("\r\n") + "\r\n";
  const safeTitle = detail.event.title.replace(/[\\/:*?"<>|]/g, "_");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pass_${eventId}.csv"; filename*=UTF-8''${encodeURIComponent(
        `${safeTitle}_入館証用`
      )}.csv`,
    },
  });
}
