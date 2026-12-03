import { MEMBER_CATEGORIES } from "@/lib/memberCategory";

/** メンバー区分の選択（送信される値: memberCategory） */
export function MemberCategorySelect({ defaultValue, required = true }: { defaultValue?: string | null; required?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {MEMBER_CATEGORIES.map((c) => (
        <label
          key={c.value}
          className="flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm font-semibold text-neutral-700 has-[:checked]:border-orange-500 has-[:checked]:bg-orange-50 has-[:checked]:text-orange-800"
        >
          <input
            type="radio"
            name="memberCategory"
            value={c.value}
            required={required}
            defaultChecked={defaultValue === c.value}
            className="h-4 w-4 shrink-0 accent-orange-600"
          />
          {c.label}
        </label>
      ))}
    </div>
  );
}
