/** お知らせ・アンケートを作るときの「スマホに通知を送る」（送信される値: notify=yes） */
export function PushNotifyCheckbox({ target }: { target: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5">
      <input type="checkbox" name="notify" value="yes" defaultChecked className="mt-0.5 h-4 w-4 shrink-0 accent-orange-600" />
      <span>
        <span className="block text-sm font-semibold text-neutral-700">🔔 スマホに通知を送る</span>
        <span className="mt-0.5 block text-[11px] leading-relaxed text-neutral-500">
          {target}のうち、通知をオンにしている人に届きます。通知にはタイトルだけが出ます。
        </span>
      </span>
    </label>
  );
}
