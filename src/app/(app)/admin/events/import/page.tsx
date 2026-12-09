import { FlashMessage } from "@/components/FlashMessage";
import { EVENT_TYPE_LABELS } from "@/lib/labels";
import { BackLink, Card, PageTitle } from "@/components/ui";
import { CsvImportForm } from "@/components/CsvImportForm";
import { IMPORT_COLUMNS, MAX_IMPORT_ROWS } from "@/lib/eventImport";

/** 予定をCSVでまとめて登録する（管理者） */
export default async function ImportEventsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { ok, error } = await searchParams;
  const templateUrl = "/api/admin/events/import/template";

  return (
    <div className="space-y-4">
      <FlashMessage ok={ok} error={error} />
      <BackLink href="/admin" label="管理" />
      <PageTitle>CSVで予定を一括登録</PageTitle>

      <Card>
        <ol className="space-y-2.5 text-sm text-neutral-700">
          <li>
            <span className="font-bold">1. テンプレートをダウンロード</span>
            <p className="mt-0.5 text-xs text-neutral-500">記入例が3行入っています。消してから入力してください。</p>
            <a
              href={templateUrl}
              className="mt-2 block rounded-xl border border-neutral-200 bg-white py-2.5 text-center text-sm font-semibold text-neutral-700 active:bg-neutral-50"
            >
              ⬇ テンプレートCSVをダウンロード
            </a>
          </li>
          <li>
            <span className="font-bold">2. ExcelやGoogleスプレッドシートで入力してCSVで保存</span>
            <p className="mt-0.5 text-xs text-neutral-500">1行が1件の予定です（最大{MAX_IMPORT_ROWS}件）。</p>
          </li>
          <li>
            <span className="font-bold">3. 下でファイルを選び、内容を確認して登録</span>
          </li>
        </ol>
      </Card>

      <CsvImportForm />

      <Card>
        <h2 className="text-sm font-bold text-neutral-800">列の書き方</h2>
        <p className="mt-0.5 text-[11px] text-neutral-400">1行目の見出し: {IMPORT_COLUMNS.join("・")}</p>
        <dl className="mt-2 space-y-1.5 text-xs text-neutral-600">
          <div>
            <dt className="inline font-bold">種類（必須）:</dt> <dd className="inline">{Object.values(EVENT_TYPE_LABELS).join("／")}</dd>
          </div>
          <div>
            <dt className="inline font-bold">タイトル（必須）</dt>
          </div>
          <div>
            <dt className="inline font-bold">開始日:</dt> <dd className="inline">2027/1/9 のように。空なら「日時未定」</dd>
          </div>
          <div>
            <dt className="inline font-bold">最終日:</dt> <dd className="inline">2日以上にまたがる場合だけ（最大7日間）</dd>
          </div>
          <div>
            <dt className="inline font-bold">開始時刻・終了時刻:</dt> <dd className="inline">10:00 のように。開始時刻が空なら「時間未定」</dd>
          </div>
          <div>
            <dt className="inline font-bold">場所・詳細:</dt> <dd className="inline">自由に入力（空でもOK）</dd>
          </div>
          <div>
            <dt className="inline font-bold">参加費:</dt> <dd className="inline">数字だけ（4000 など）。空なら参加費なし</dd>
          </div>
          <div>
            <dt className="inline font-bold">回答締切:</dt> <dd className="inline">2027/1/8 21:00 のように。時刻を省くと23:59</dd>
          </div>
        </dl>
        <p className="mt-2 text-[11px] leading-relaxed text-neutral-400">
          同じ種類・タイトル・開始日時の予定がすでにある行は、二重登録にならないよう飛ばします。登録後は1件ずつ編集・削除できます。
        </p>
      </Card>
    </div>
  );
}
