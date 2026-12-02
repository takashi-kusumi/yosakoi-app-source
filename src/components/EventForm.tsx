import { EVENT_TYPE_OPTIONS } from "@/lib/labels";
import { ClearableInput } from "@/components/ClearableInput";

const inputClass =
  "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100";
const timeClass =
  "w-full rounded-xl border border-neutral-300 px-2 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100";

export function EventForm({
  action,
  submitLabel,
  defaultValues,
  hiddenFields,
}: {
  action: string;
  submitLabel: string;
  defaultValues?: {
    type?: string;
    title?: string;
    eventDay?: string;
    endDay?: string;
    startTime?: string;
    endTime?: string;
    responseDeadlineLocal?: string;
    location?: string;
    description?: string;
    feeAmount?: number | null;
  };
  hiddenFields?: { name: string; value: string }[];
}) {
  return (
    <form
      action={action}
      method="POST"
      className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"
    >
      {hiddenFields?.map((field) => (
        <input key={field.name} type="hidden" name={field.name} value={field.value} />
      ))}

      <div>
        <label className="mb-1 block text-xs font-semibold text-neutral-600">種類</label>
        <select
          name="type"
          required
          defaultValue={defaultValues?.type ?? "PRACTICE"}
          className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
        >
          {EVENT_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-neutral-600">タイトル</label>
        <input
          type="text"
          name="title"
          required
          defaultValue={defaultValues?.title ?? ""}
          placeholder="例: 定期練習"
          className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-neutral-600">開始日</label>
        <ClearableInput type="date" name="eventDay" defaultValue={defaultValues?.eventDay ?? ""} clearLabel="クリア" className={inputClass} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-neutral-600">最終日（2日以上にまたがる場合のみ）</label>
        <ClearableInput type="date" name="endDay" defaultValue={defaultValues?.endDay ?? ""} clearLabel="クリア" className={inputClass} />
        <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">
          2日間のお祭りなどは最終日を入れてください（最大7日間）。「参加」は全日参加の扱いになり、片日だけ参加する人は予定の画面で参加する日を選べます。
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-neutral-600">開始時刻（任意）</label>
          <ClearableInput type="time" name="startTime" defaultValue={defaultValues?.startTime ?? ""} className={timeClass} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-neutral-600">終了時刻（任意）</label>
          <ClearableInput type="time" name="endTime" defaultValue={defaultValues?.endTime ?? ""} className={timeClass} />
        </div>
      </div>
      <p className="-mt-2 text-[11px] leading-relaxed text-neutral-400">
        開始時刻を空にすると「時間未定」と表示されます（終了時刻も付きません）。開始日も空にすると「日時未定」になります。終了時刻は開始日と同じ日の時刻です（開始より前の時刻なら翌日として扱います）。
      </p>

      <div>
        <label className="mb-1 block text-xs font-semibold text-neutral-600">
          場所（任意）
        </label>
        <input
          type="text"
          name="location"
          defaultValue={defaultValues?.location ?? ""}
          placeholder="例: 市民体育館 第2アリーナ"
          className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-neutral-600">
          詳細（任意）
        </label>
        <textarea
          name="description"
          rows={4}
          defaultValue={defaultValues?.description ?? ""}
          placeholder="持ち物・注意事項などの補足"
          className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-neutral-600">回答締切（任意）</label>
        <ClearableInput
          type="datetime-local"
          name="responseDeadline"
          defaultValue={defaultValues?.responseDeadlineLocal ?? ""}
          clearLabel="リセット"
          className={inputClass}
        />
        <p className="mt-1 text-[11px] text-neutral-400">
          設定すると、この日時を過ぎたら自動で回答を受け付けなくなります。ホームには「締切まであと○日」と表示されます。「リセット」を押して保存すると、締切なしに戻ります。
        </p>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-neutral-600">
          参加費（任意・円）
        </label>
        <input
          type="number"
          name="feeAmount"
          min={0}
          defaultValue={defaultValues?.feeAmount ?? ""}
          placeholder="空欄の場合は参加費なし"
          className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
        />
      </div>

      <button
        type="submit"
        className="w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white"
      >
        {submitLabel}
      </button>
    </form>
  );
}
