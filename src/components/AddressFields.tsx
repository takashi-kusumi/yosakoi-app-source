import { MAX_CITY_LENGTH, PREFECTURES } from "@/lib/address";

/** 住まいの都道府県と市区町村の入力欄（送信される値: prefecture / city） */
export function AddressFields({
  defaultPrefecture,
  defaultCity,
  required = false,
}: {
  defaultPrefecture?: string | null;
  defaultCity?: string | null;
  required?: boolean;
}) {
  const field =
    "rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100";
  return (
    <div className="flex gap-2">
      <select
        name="prefecture"
        required={required}
        defaultValue={defaultPrefecture ?? ""}
        aria-label="都道府県"
        className={`${field} w-[7.5rem] shrink-0`}
      >
        <option value="">都道府県</option>
        {PREFECTURES.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>
      <input
        type="text"
        name="city"
        required={required}
        maxLength={MAX_CITY_LENGTH}
        defaultValue={defaultCity ?? ""}
        autoComplete="address-level2"
        placeholder="例: 港区"
        aria-label="市区町村"
        className={`${field} min-w-0 flex-1`}
      />
    </div>
  );
}
