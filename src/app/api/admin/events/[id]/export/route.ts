import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getEventWithResponses } from "@/lib/queries";
import { STATUS_LABEL, formatDateTime } from "@/lib/labels";
import { resolveAppUrl } from "@/lib/appUrl";
import { attendDaysLabel, eventDayKeys } from "@/lib/multiday";
import { hasRoles, roleLabel } from "@/lib/roles";

function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
  } catch {
    const appUrl = resolveAppUrl(request.nextUrl.origin);
    const url = new URL("/dashboard", appUrl);
    url.searchParams.set("error", "管理者のみ操作できます");
    return NextResponse.redirect(url);
  }

  const { id: eventId } = await context.params;
  const detail = await getEventWithResponses(eventId);
  if (!detail) {
    return NextResponse.json({ error: "イベントが見つかりません" }, { status: 404 });
  }

  // 入館証の発行などに使えるよう、メールアドレス（Googleアカウント）も出力する。
  // 並び順は 参加 → 未定 → 不参加 → 未回答。体験参加者は、追加したときに入力されたメールアドレスを出す（未入力なら空欄）。
  // 複数日の予定（2日間のお祭りなど）は「参加日」の列も出す
  const dayKeys = eventDayKeys(detail.event);
  const multiDay = dayKeys.length > 1;
  // よさこい祭りは「役割」の列も出す
  const showRoles = hasRoles(detail.event);
  const rows: string[] = [
    ["メンバー名", "メールアドレス", "区分", "回答", ...(multiDay ? ["参加日"] : []), ...(showRoles ? ["役割"] : []), "メモ", "回答日時", "代理入力"].join(","),
  ];

  const statusOrder: Record<string, number> = { ATTENDING: 0, UNDECIDED: 1, NOT_ATTENDING: 2 };
  const answered = [...detail.answered].sort(
    (a, b) => (statusOrder[a.response.status] ?? 9) - (statusOrder[b.response.status] ?? 9)
  );

  for (const { member, response } of answered) {
    rows.push(
      [
        csvEscape(member.displayName),
        csvEscape(member.googleEmail ?? member.guestEmail ?? ""),
        member.isGuest
          ? member.parentId
            ? csvEscape(`子ども（${detail.nameById.get(member.parentId) ?? ""}さんの家族）`)
            : "体験参加"
          : "メンバー",
        csvEscape(STATUS_LABEL[response.status] ?? response.status),
        ...(multiDay
          ? [response.status === "ATTENDING" ? (attendDaysLabel(response.attendDays, dayKeys) ?? "全日") : ""]
          : []),
        ...(showRoles ? [csvEscape(response.status === "ATTENDING" ? roleLabel(response.role, response.roleOther) : "")] : []),
        csvEscape(response.note ?? ""),
        csvEscape(formatDateTime(response.respondedAt)),
        response.proxyBy ? "代理入力" : "",
      ].join(",")
    );
  }
  for (const member of detail.unanswered) {
    rows.push(
      [csvEscape(member.displayName), csvEscape(member.googleEmail ?? ""), "メンバー", "未回答", ...(multiDay ? [""] : []), ...(showRoles ? [""] : []), "", "", ""].join(",")
    );
  }

  // Excelでの文字化けを避けるためUTF-8 BOMを付与
  const bom = "﻿";
  const csv = bom + rows.join("\r\n") + "\r\n";

  const safeTitle = detail.event.title.replace(/[\\/:*?"<>|]/g, "_");
  const fallbackName = `event_${eventId}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fallbackName}"; filename*=UTF-8''${encodeURIComponent(
        safeTitle
      )}.csv`,
    },
  });
}
