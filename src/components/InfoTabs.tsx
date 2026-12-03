import Link from "next/link";

/** 「お知らせ」タブの中の切り替え（お知らせ／アンケート）。数字は未読・未回答の件数 */
export function InfoTabs({ current, notices, surveys }: { current: "notices" | "surveys"; notices: number; surveys: number }) {
  const tab = (key: "notices" | "surveys", href: string, label: string, n: number) => (
    <Link
      href={href}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold ${
        current === key ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500"
      }`}
    >
      {label}
      {n > 0 && (
        <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] leading-none text-white">
          {n > 9 ? "9+" : n}
        </span>
      )}
    </Link>
  );
  return (
    <div className="flex rounded-xl bg-neutral-100 p-1">
      {tab("notices", "/notices", "お知らせ", notices)}
      {tab("surveys", "/surveys", "アンケート", surveys)}
    </div>
  );
}
