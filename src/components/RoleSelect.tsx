"use client";

import { useState } from "react";
import { FESTIVAL_ROLES, MAX_ROLE_OTHER_LENGTH } from "@/lib/roles";

/**
 * よさこい祭りの役割の選択。「その他」を選んだときだけ記入欄を出す。
 * 送信される値: role（役割）・roleOther（その他の内容）
 */
export function RoleSelect({
  defaultRole,
  defaultOther,
  label = "役割（参加は必須・調整中は任意）",
  required = false,
}: {
  defaultRole?: string | null;
  defaultOther?: string | null;
  label?: string;
  /** true なら、役割を選ばないと「参加」系のボタンで送信できない（調整中・不参加のボタンには formNoValidate を付けること） */
  required?: boolean;
}) {
  const [role, setRole] = useState(defaultRole ?? "");
  return (
    <div className="space-y-2">
      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-neutral-500">{label}</span>
        <select
          name="role"
          required={required}
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100 ${
            role ? "border-neutral-300 text-neutral-800" : required ? "border-amber-300 bg-amber-50/50 text-neutral-500" : "border-neutral-300 text-neutral-500"
          }`}
        >
          <option value="">役割を選んでください</option>
          {FESTIVAL_ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </label>
      {role === "OTHER" && (
        <input
          type="text"
          name="roleOther"
          required={required}
          maxLength={MAX_ROLE_OTHER_LENGTH}
          defaultValue={defaultOther ?? ""}
          placeholder="役割を入力（例: 衣装係）"
          className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm placeholder:text-neutral-300 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
        />
      )}
    </div>
  );
}
