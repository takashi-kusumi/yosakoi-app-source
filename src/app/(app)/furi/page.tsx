import { notFound } from "next/navigation";
import { PageTitle } from "@/components/ui";
import { listFuriVideos } from "@/lib/furiVideoQueries";
import { createDownloadUrl, isStorageConfigured } from "@/lib/storage";
import { formatFileSize } from "@/lib/furiVideo";
import { features } from "@/orgs";

const dateLabel = (d: Date) =>
  new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "numeric", day: "numeric" }).format(d);

export default async function FuriPage() {
  if (!features.furiVideo) notFound();
  const videos = await listFuriVideos();
  const ready = isStorageConfigured();
  const items = ready
    ? await Promise.all(videos.map(async (v) => ({ v, url: await createDownloadUrl(v.objectKey).catch(() => null) })))
    : videos.map((v) => ({ v, url: null as string | null }));

  return (
    <div className="space-y-4">
      <PageTitle>フリ動画</PageTitle>
      {videos.length === 0 && (
        <p className="rounded-2xl border border-neutral-200 bg-white px-4 py-8 text-center text-sm text-neutral-500 shadow-sm">
          まだ動画はありません。追加されると、ここに出ます。
        </p>
      )}
      {items.map(({ v, url }, i) => (
        <section key={v.id} className="space-y-2 rounded-2xl border border-neutral-200 bg-white p-3.5 shadow-sm">
          <div className="flex items-baseline gap-2">
            {i === 0 && <span className="shrink-0 rounded-md bg-orange-500 px-1.5 py-0.5 text-[10px] font-bold text-white">最新</span>}
            <h2 className="min-w-0 flex-1 text-[15px] font-bold leading-snug text-neutral-900">{v.title}</h2>
          </div>
          {url ? (
            <video
              controls
              playsInline
              preload={i === 0 ? "metadata" : "none"}
              src={url}
              className="aspect-video w-full rounded-xl bg-black"
            />
          ) : (
            <p className="rounded-xl bg-neutral-100 px-3 py-6 text-center text-xs text-neutral-500">
              いま、この動画を表示できません。管理者に伝えてください。
            </p>
          )}
          {v.memo && <p className="text-xs leading-relaxed text-neutral-600">{v.memo}</p>}
          <p className="text-[11px] text-neutral-400">
            {dateLabel(v.createdAt)} に追加 ・ {formatFileSize(v.fileSize)}
          </p>
        </section>
      ))}
    </div>
  );
}
