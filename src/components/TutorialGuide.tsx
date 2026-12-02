import type { Slide } from "@/lib/tutorial";

/**
 * 「使い方」ページ用。すべての手順を、スマホ画面のスクリーンショット付きで縦に並べる。
 * （スライドより一覧しやすく、画面を大きく見られる）
 */
export function TutorialGuide({ title, slides, startAt = 1 }: { title?: string; slides: Slide[]; startAt?: number }) {
  return (
    <section className="space-y-3">
      {title && <h2 className="px-1 text-sm font-bold text-neutral-700">{title}</h2>}
      {slides.map((s, i) => (
        <article key={s.id} className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
          <div className="flex items-start gap-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-600 text-xs font-bold text-white">
              {startAt + i}
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold leading-snug text-neutral-900">{s.title}</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-neutral-600">{s.body}</p>
            </div>
          </div>
          <div className="mx-auto mt-3 w-full max-w-[17rem] overflow-hidden rounded-[1.6rem] border-[5px] border-neutral-800 bg-neutral-100 shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.image} alt={s.imageAlt} width={375} height={720} loading="lazy" className="block h-auto w-full" />
          </div>
        </article>
      ))}
    </section>
  );
}
