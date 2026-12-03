import { ADDRESS_FIELDS, MAX_CITY_LENGTH, PREFECTURES, type AddressKind } from "@/lib/address";

/**
 * 都道府県と市区町村の入力欄。
 * 送信される値: お住まい（kind="home"）は prefecture / city、勤務地（kind="work"）は workPrefecture / workCity
 */
export function AddressFields({
  defaultPrefecture,
  defaultCity,
  required = false,
  kind = "home",
}: {
  defaultPrefecture?: string | null;
  defaultCity?: string | null;
  required?: boolean;
  kind?: AddressKind;
}) {
  const names = ADDRESS_FIELDS[kind];
  const field =
    "rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100";
  return (
    <div className="flex gap-2">
      <select
        name={names.prefecture}
        required={required}
        defaultValue={defaultPrefecture ?? ""}
        aria-label={`${names.label}の都道府県`}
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
        name={names.city}
        required={required}
        maxLength={MAX_CITY_LENGTH}
        defaultValue={defaultCity ?? ""}
        autoComplete={kind === "home" ? "address-level2" : "off"}
        placeholder="例: 港区"
        aria-label={`${names.label}の市区町村`}
        className={`${field} min-w-0 flex-1`}
      />
    </div>
  );
}
