import type { Gender } from "@/lib/personalInfo";

/** 性別の選択（男・女）。送信される値は gender = MALE / FEMALE */
export function GenderSelect({ defaultValue }: { defaultValue?: Gender | null }) {
  const options: { value: Gender; label: string }[] = [
    { value: "MALE", label: "男" },
    { value: "FEMALE", label: "女" },
  ];
  return (
    <div className="flex gap-2">
      {options.map((o) => (
        <label
          key={o.value}
          className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white py-2.5 text-base font-semibold text-neutral-700 has-[:checked]:border-orange-500 has-[:checked]:bg-orange-50 has-[:checked]:text-orange-800"
        >
          <input
            type="radio"
            name="gender"
            value={o.value}
            required
            defaultChecked={defaultValue === o.value}
            className="h-4 w-4 accent-orange-600"
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}
