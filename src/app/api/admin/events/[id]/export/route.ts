import { NextRequest, NextResponse } from "next/server";
import { getEventSurveyAnswers, getEventWithResponses } from "@/lib/queries";
import { getPrivateInfos, GENDER_LABEL } from "@/lib/personalInfo";
import { childCategoryFromBirthDate, memberCategoryLabel } from "@/lib/memberCategory";
import { STATUS_LABEL, formatDateTime } from "@/lib/labels";
import { resolveAppUrl } from "@/lib/appUrl";
import { attendDaysLabel, attendsOn, eventDayKeys, formatDayKey } from "@/lib/multiday";
import { FESTIVAL_ROLES, hasRoles, roleLabel } from "@/lib/roles";
import { getAttendanceExportAccess } from "@/lib/passIssuer";
import { dedupeGuestAnswers } from "@/lib/dedupeGuests";
import { features } from "@/orgs";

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
  const access = await getAttendanceExportAccess();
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
  // 同じ体験の方が何度も追加されているときは1人にまとめる
  detail.answered = dedupeGuestAnswers(detail.answered);

  // 入館証の発行や、お祭りの参加費の集金に使う。
  // - メールアドレス（Googleアカウント）。体験参加者は追加したときに入力されたメールアドレス（未入力なら空欄）
  // - メンバー区分（お子さんは生年月日から自動で判定）と性別（演舞の構成づくりに使うので管理者全員に出す。生年月日は出さない）
  // - 複数日の予定は「参加日」、よさこい祭りは「役割」の列も出す
  // - この予定に紐づくアンケートの回答を、質問ごとに列で出す（対象なのに未回答なら「（未回答）」）
  // 並び順は 参加 → 調整中 → 不参加 → 未回答
  const dayKeys = eventDayKeys(detail.event);
  const multiDay = dayKeys.length > 1;
  const showRoles = hasRoles(detail.event);
  // 参加費がある予定は、支払い済みかどうかも出す
  const showFee = detail.event.feeAmount != null;
  const surveysForEvent = await getEventSurveyAnswers(eventId);
  const allIds = [...detail.answered.map((a) => a.member.id), ...detail.unanswered.map((m) => m.id)];
  // 生年月日はお子さんの区分の判定にだけ使う（CSVには出さない）
  const privateInfos = await getPrivateInfos(allIds);

  const surveyHeaders = surveysForEvent.flatMap(({ survey, questions }) =>
    questions.map((q) => csvEscape(`【${survey.title}】${q.questionText}`))
  );
  // よさこい祭りは、表の上に「参加」の人数のサマリーを日ごとに出す（演舞の構成づくり用）。
  // 例: 1日目（1/10(土)）：踊り子 男10名、女5名、専門職（大旗）2名（ほか調整中3名）
  // 男女に分けるのは踊り子だけ。お子さん・体験参加の人も数える
  const summary: string[] = [];
  if (showRoles) {
    const roleOrder = [...FESTIVAL_ROLES.map((r) => r.value as string), ""];
    const roleName = (role: string) => (role ? roleLabel(role, null) : "役割未選択");
    for (const [i, dayKey] of (multiDay ? dayKeys : [null]).entries()) {
      const onDay = detail.answered.filter(({ response }) => !dayKey || attendsOn(response.attendDays, dayKey));
      const attending = onDay.filter(({ response }) => response.status === "ATTENDING");
      const undecided = onDay.filter(({ response }) => response.status === "UNDECIDED").length;
      const parts: string[] = [];
      for (const role of roleOrder) {
        const list = attending.filter(({ response }) =>
          role ? response.role === role : !response.role || !roleOrder.includes(response.role)
        );
        if (list.length === 0) continue;
        if (role === "PERFORMER" && features.birthDateGender) {
          const male = list.filter((a) => privateInfos.get(a.member.id)?.gender === "MALE").length;
          const female = list.filter((a) => privateInfos.get(a.member.id)?.gender === "FEMALE").length;
          const unknown = list.length - male - female;
          parts.push(`踊り子 男${male}名、女${female}名${unknown ? `、性別未登録${unknown}名` : ""}`);
        } else {
          parts.push(`${roleName(role)}${list.length}名`);
        }
      }
      const label = dayKey ? `${i + 1}日目（${formatDayKey(dayKey)}）` : "参加";
      const body = parts.length ? parts.join("、") : "参加0名";
      summary.push(csvEscape(`${label}：${body}${undecided ? `（ほか調整中${undecided}名）` : ""}`));
    }
    summary.push("");
  }

  const rows: string[] = [
    ...summary,
    [
      "メンバー名",
      ...(showEmail ? ["メールアドレス"] : []),
      "種別",
      ...(features.category ? ["メンバー区分"] : []),
      ...(features.birthDateGender ? ["性別"] : []),
      "回答",
      ...(multiDay ? ["参加日"] : []),
      ...(showRoles ? ["役割"] : []),
      "メモ",
      "回答日時",
      "代理入力",
      ...(showFee ? ["参加費の支払い"] : []),
      ...surveyHeaders,
    ].join(","),
  ];

  type Member = (typeof detail.answered)[number]["member"];
  const categoryOf = (m: Member): string => {
    if (m.isGuest) {
      if (!m.parentId) return "";
      return memberCategoryLabel(childCategoryFromBirthDate(privateInfos.get(m.id)?.birthDate)) ?? "要確認";
    }
    return memberCategoryLabel(m.memberCategory) ?? "未登録";
  };
  const genderOf = (m: Member): string => {
    const g = privateInfos.get(m.id)?.gender;
    return g ? GENDER_LABEL[g] : "";
  };
  const surveyCells = (m: Member, isTarget: boolean): string[] =>
    surveysForEvent.flatMap(({ questions, answers, respondedIds }) =>
      questions.map((q) => {
        const a = answers.get(m.id)?.get(q.id);
        if (a !== undefined) return csvEscape(a);
        return isTarget && !m.isGuest && !respondedIds.has(m.id) ? "（未回答）" : "";
      })
    );

  const statusOrder: Record<string, number> = { ATTENDING: 0, UNDECIDED: 1, NOT_ATTENDING: 2 };
  const answered = [...detail.answered].sort(
    (a, b) => (statusOrder[a.response.status] ?? 9) - (statusOrder[b.response.status] ?? 9)
  );

  for (const { member, response } of answered) {
    const going = response.status === "ATTENDING" || response.status === "UNDECIDED";
    rows.push(
      [
        csvEscape(member.displayName),
        ...(showEmail ? [csvEscape(member.googleEmail ?? member.guestEmail ?? "")] : []),
        member.isGuest
          ? member.parentId
            ? csvEscape(`子ども（${detail.nameById.get(member.parentId) ?? ""}さんの家族）`)
            : "体験参加"
          : "メンバー",
        ...(features.category ? [csvEscape(categoryOf(member))] : []),
        ...(features.birthDateGender ? [genderOf(member)] : []),
        csvEscape(STATUS_LABEL[response.status] ?? response.status),
        ...(multiDay
          ? [response.status === "ATTENDING" ? (attendDaysLabel(response.attendDays, dayKeys) ?? "全日") : ""]
          : []),
        // 役割は「参加」と「調整中」で選んである場合に出す
        ...(showRoles ? [csvEscape(going ? roleLabel(response.role, response.roleOther) : "")] : []),
        csvEscape(response.note ?? ""),
        csvEscape(formatDateTime(response.respondedAt)),
        response.proxyBy ? "代理入力" : "",
        ...(showFee ? [response.feePaid ? "支払い済み" : response.status === "ATTENDING" ? "未払い" : ""] : []),
        ...surveyCells(member, going),
      ].join(",")
    );
  }
  for (const member of detail.unanswered) {
    rows.push(
      [
        csvEscape(member.displayName),
        ...(showEmail ? [csvEscape(member.googleEmail ?? "")] : []),
        "メンバー",
        ...(features.category ? [csvEscape(categoryOf(member))] : []),
        ...(features.birthDateGender ? [genderOf(member)] : []),
        "未回答",
        ...(multiDay ? [""] : []),
        ...(showRoles ? [""] : []),
        "",
        "",
        "",
        ...(showFee ? [""] : []),
        ...surveyCells(member, false),
      ].join(",")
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
