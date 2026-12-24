import { PLANNED_ROLES } from "@/lib/plannedRole";

/** 年度の主な役割の選択（送信される値: plannedRole） */
export function PlannedRoleSelect({ defaultValue }: { defaultValue?: string | null }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {PLANNED_ROLES.map((r) => (
        <label
          key={r.value}
          className="flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm font-semibold text-neutral-700 has-[:checked]:border-orange-500 has-[:checked]:bg-orange-50 has-[:checked]:text-orange-800"
        >
          <input
            type="radio"
            name="plannedRole"
            value={r.value}
            required
            defaultChecked={defaultValue === r.value}
            className="h-4 w-4 shrink-0 accent-orange-600"
          />
          <span className="leading-tight">
            {r.label}
            {r.note && <span className="block text-[11px] font-normal">({r.note})</span>}
          </span>
        </label>
      ))}
    </div>
  );
}
