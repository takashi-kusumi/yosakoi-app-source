// 年度の「主な役割」（初回登録で選んでもらう希望）。お祭りごとの出欠で選ぶ役割（src/lib/roles.ts）とは別に保存する。
// サーバー・クライアントどちらからも使える。
import { org } from "@/orgs";

/** 対象の年度（例: FY27。年度が変わったら src/orgs/ の設定を更新する） */
export const PLANNED_ROLE_YEAR = org.plannedRoles.yearLabel;

/** 主な役割の一覧。値は DB に保存される文字列（団体ごとの設定 src/orgs/ にある） */
export const PLANNED_ROLES = org.plannedRoles.list;

export function plannedRoleLabel(v: string | null | undefined): string | null {
  return PLANNED_ROLES.find((r) => r.value === v)?.label ?? null;
}

export function plannedRoleFromForm(formData: FormData): string | null {
  const v = formData.get("plannedRole");
  return PLANNED_ROLES.find((r) => r.value === v)?.value ?? null;
}
