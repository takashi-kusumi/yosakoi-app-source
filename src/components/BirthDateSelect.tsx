/**
 * 生年月日の入力（年・月・日の3つのプルダウン）。
 * スマホの日付ピッカーは今日から何十年もさかのぼる必要があるため、プルダウンにしている。
 * 送信されるのは birthYear / birthMonth / birthDay（サーバー側で birthDateFromForm() でまとめる）。
 */
const select =
  "min-w-0 flex-1 rounded-xl border border-neutral-300 bg-white px-2 py-2.5 text-base text-neutral-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100";

export function BirthDateSelect({ defaultValue }: { defaultValue?: string | null }) {
  const [dy, dm, dd] = (defaultValue ?? "").split("-").map((v) => (v ? String(Number(v)) : ""));
  const thisYear = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric" }).format(new Date()));
  const years = Array.from({ length: thisYear - 1930 + 1 }, (_, i) => thisYear - i);

  return (
    <div className="flex items-center gap-1.5">
      <select name="birthYear" required defaultValue={dy ?? ""} aria-label="生まれた年" className={select}>
        <option value="" disabled>
          年
        </option>
        {years.map((y) => (
          <option key={y} value={y}>
            {y}年
          </option>
        ))}
      </select>
      <select name="birthMonth" required defaultValue={dm ?? ""} aria-label="生まれた月" className={`${select} max-w-[5.5rem]`}>
        <option value="" disabled>
          月
        </option>
        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
          <option key={m} value={m}>
            {m}月
          </option>
        ))}
      </select>
      <select name="birthDay" required defaultValue={dd ?? ""} aria-label="生まれた日" className={`${select} max-w-[5.5rem]`}>
        <option value="" disabled>
          日
        </option>
        {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
          <option key={d} value={d}>
            {d}日
          </option>
        ))}
      </select>
    </div>
  );
}
