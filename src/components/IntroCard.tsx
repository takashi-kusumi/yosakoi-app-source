import "@fontsource/m-plus-rounded-1c/800.css";
import type { IntroView } from "@/lib/introFields";
import { org } from "@/orgs";

// 自己紹介カード（選手名鑑ふう）: 写真を大きく、ニックネームを写真に重ね、入部年度・役割はバッジ、一言は吹き出し
const ROUNDED = "'M PLUS Rounded 1c', 'Hiragino Maru Gothic ProN', 'Hiragino Sans', sans-serif";

/** 「踊り子・MC」「踊り子、MC」などを、バッジ用に分ける */
function splitRoles(role: string | null): string[] {
  return (role ?? "")
    .split(/[、,，・/／]/)
    .map((r) => r.trim())
    .filter(Boolean)
    .slice(0, 8);
}

/** 写真が無いときの代わり（ニックネームの1文字目） */
function NoPhoto({ nickname, className = "" }: { nickname: string; className?: string }) {
  return (
    <div
      className={`flex items-center justify-center bg-gradient-to-br from-sky-300 to-indigo-500 text-white ${className}`}
      style={{ fontFamily: ROUNDED, fontWeight: 800 }}
      aria-hidden
    >
      <span className="text-[3em] opacity-90">{nickname.slice(0, 1)}</span>
    </div>
  );
}

/** 自己紹介カード（詳細表示・入力中のプレビュー用） */
export function IntroCard({ intro }: { intro: IntroView }) {
  const roles = splitRoles(intro.mainRole);
  const rows = [
    { k: "入部理由", v: intro.reason },
    { k: "お仕事", v: intro.job },
  ].filter((r) => r.v);
  return (
    <div className="overflow-hidden rounded-[22px] border border-neutral-200 bg-white shadow-[0_6px_24px_rgba(30,58,95,0.12)]">
      <div className="relative aspect-[3/4] w-full">
        {intro.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={intro.photoUrl} alt={`${intro.nickname}さんの写真`} className="h-full w-full object-cover" />
        ) : (
          <NoPhoto nickname={intro.nickname} className="h-full w-full text-[40px]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent from-45% to-[rgba(16,24,40,0.8)]" />
        {intro.joinedYear && (
          <span className="absolute left-3.5 top-3.5 rounded-full bg-orange-600 px-3 py-1 text-xs font-extrabold tracking-wide text-white">
            {intro.joinedYear}年度入部
          </span>
        )}
        <span className="absolute right-3 top-2.5 flex h-[58px] w-11 items-center justify-center rounded-[10px] bg-white/90">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={org.introLogo} alt={org.name} className="w-[26px]" />
        </span>
        <div className="absolute bottom-3.5 left-4.5 right-4 text-white">
          <p
            className="break-words text-[40px] leading-[1.1] tracking-[0.08em] [text-shadow:0_2px_8px_rgba(0,0,0,0.3)]"
            style={{ fontFamily: ROUNDED, fontWeight: 800 }}
          >
            {intro.nickname}
          </p>
          <p className="mt-0.5 text-xs tracking-[0.15em] opacity-90">{intro.realName}</p>
        </div>
      </div>

      <div className="px-4.5 pb-4.5 pt-4">
        {roles.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {roles.map((r) => (
              <span key={r} className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-extrabold text-orange-700">
                {r}
              </span>
            ))}
          </div>
        )}
        {rows.map((r) => (
          <div key={r.k} className="flex gap-2.5 border-t border-neutral-100 py-2">
            <span className="w-16 shrink-0 pt-0.5 text-[11px] font-extrabold text-slate-500">{r.k}</span>
            <span className="whitespace-pre-wrap break-words text-[13.5px] leading-relaxed text-neutral-900">{r.v}</span>
          </div>
        ))}
        {intro.message && (
          // みんなへ一言は、やわらかい黄色の吹き出し（淡い黄色の地に、黄色の枠）
          <div className="relative mt-3 rounded-2xl border-2 border-yellow-400 bg-yellow-50 px-3.5 py-3 text-[#3B2F0A]">
            <span className="absolute -top-[7px] left-6 h-3 w-3 rotate-45 border-l-2 border-t-2 border-yellow-400 bg-yellow-50" />
            <p className="text-[11px] font-bold text-amber-700">みんなへ一言</p>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{intro.message}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/** 一覧用の小さなカード（写真にニックネームを重ねる。3列で並べて、たくさん一度に見られるようにする） */
export function IntroTile({ intro, hidden = false }: { intro: IntroView; hidden?: boolean }) {
  // 役割は全部出す（「代表/MC」なら「代表・MC」）
  const role = splitRoles(intro.mainRole).join("・");
  return (
    <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-neutral-200 shadow-sm">
      {intro.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={intro.photoUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <NoPhoto nickname={intro.nickname} className="h-full w-full text-[22px]" />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent from-50% to-[rgba(16,24,40,0.82)]" />
      {intro.joinedYear && (
        <span className="absolute left-1.5 top-1.5 rounded-full bg-orange-600/95 px-1.5 py-0.5 text-[9px] font-extrabold leading-none text-white">
          {intro.joinedYear}
        </span>
      )}
      {hidden && (
        <span className="absolute right-1.5 top-1.5 rounded-full bg-neutral-800/80 px-1.5 py-0.5 text-[9px] font-bold text-white">
          非表示
        </span>
      )}
      <div className="absolute inset-x-1.5 bottom-1.5 text-white">
        <p className="truncate text-[15px] leading-tight [text-shadow:0_1px_4px_rgba(0,0,0,0.4)]" style={{ fontFamily: ROUNDED, fontWeight: 800 }}>
          {intro.nickname}
        </p>
        {role && <p className="line-clamp-2 break-words text-[9.5px] font-semibold leading-tight opacity-90">{role}</p>}
      </div>
    </div>
  );
}
