import Link from "next/link";
import { notFound } from "next/navigation";
import { FlashMessage } from "@/components/FlashMessage";
import { PageTitle } from "@/components/ui";
import { FuriUploadForm } from "@/components/FuriUploadForm";
import { listFuriVideos } from "@/lib/furiVideoQueries";
import { isStorageConfigured } from "@/lib/storage";
import { formatFileSize } from "@/lib/furiVideo";
import { features } from "@/orgs";

const dateLabel = (d: Date) =>
  new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric" }).format(d);

export default async function AdminFuriPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  if (!features.furiVideo) notFound();
  const { ok, error } = await searchParams;
  const videos = await listFuriVideos();
  const ready = isStorageConfigured();

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <Link href="/admin" className="text-xs font-semibold text-neutral-500">
        ‹ 管理にもどる
      </Link>
      <PageTitle>フリ動画の管理</PageTitle>

      <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="mb-2 text-sm font-bold text-neutral-800">新しい動画を追加する</h2>
        {ready ? (
          <FuriUploadForm />
        ) : (
          <p className="text-sm text-neutral-500">
            動画の保存先（R2）が設定されていません。設定すると、ここから動画を追加できます。
          </p>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-bold text-neutral-800">追加した動画（{videos.length}本）</h2>
        {videos.length === 0 && <p className="text-sm text-neutral-400">まだありません。</p>}
        {videos.map((v, i) => (
          <div key={v.id} className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-3.5 py-3 shadow-sm">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-neutral-900">
                {i === 0 && <span className="mr-1.5 rounded-md bg-orange-500 px-1.5 py-0.5 text-[10px] text-white">最新</span>}
                {v.title}
              </p>
              <p className="text-[11px] text-neutral-400">
                {dateLabel(v.createdAt)} に追加 ・ {formatFileSize(v.fileSize)}
              </p>
            </div>
            <form action="/api/admin/furi/delete" method="POST">
              <input type="hidden" name="id" value={v.id} />
              <button
                type="submit"
                className="shrink-0 rounded-lg border border-red-200 px-2.5 py-1.5 text-[11px] font-bold text-red-600"
              >
                消す
              </button>
            </form>
          </div>
        ))}
        <p className="text-[11px] text-neutral-400">「消す」を押すと、保存先のファイルも消えます（もとに戻せません）。</p>
      </section>
    </div>
  );
}
