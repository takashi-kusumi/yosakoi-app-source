import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { APP_NAME } from "@/lib/brand";
import { AppLogo } from "@/components/AppLogo";

export function TopBar({
  displayName,
  nickname,
  shownName,
  pictureUrl,
  isAdmin,
}: {
  displayName: string;
  nickname: string | null;
  /** 「ニックネーム（姓 名）」。広い画面で出す */
  shownName: string;
  pictureUrl: string | null;
  isAdmin: boolean;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-neutral-200/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-2.5">
        <Link href="/dashboard" className="flex min-w-0 items-center gap-2">
          <AppLogo size={32} />
          <span className="truncate text-[15px] font-bold tracking-tight text-neutral-900">{APP_NAME}</span>
        </Link>
        <Link
          href="/me"
          aria-label="プロフィール"
          className="flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-2.5 hover:bg-neutral-100"
        >
          <Avatar name={displayName} pictureUrl={pictureUrl} size={28} />
          {/* 幅の狭いスマホ（iPhone SEなど）では、チーム名を優先して自分の名前を省略する */}
          {/* スマホでは「ニックネーム（姓 名）」が入りきらないので、ニックネームだけを出す */}
          <span className="max-w-28 truncate text-xs font-semibold text-neutral-700 max-[379px]:hidden sm:hidden">{nickname ?? displayName}</span>
          <span className="hidden max-w-72 truncate text-xs font-semibold text-neutral-700 sm:inline">{shownName}</span>
          {isAdmin && (
            <span className="rounded-full bg-orange-50 px-1.5 py-0.5 text-[10px] font-bold text-orange-700">管理者</span>
          )}
        </Link>
      </div>
    </header>
  );
}
