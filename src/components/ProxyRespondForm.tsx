import { RoleSelect } from "@/components/RoleSelect";

/** 管理者がメンバーの代わりに回答を入力するフォーム（未回答の人を先頭に並べる） */
export function ProxyRespondForm({
  action,
  options,
  days = [],
  showRoles = false,
}: {
  action: string;
  options: { id: string; displayName: string; currentLabel: string | null }[];
  /** 複数日の予定の各日（"YYYY-MM-DD" と表示名）。2日以上あるときだけ参加日を選べる */
  days?: { key: string; label: string }[];
  /** よさこい祭りなら、役割も選べる */
  showRoles?: boolean;
}) {
  const unanswered = options.filter((o) => !o.currentLabel);
  const answered = options.filter((o) => o.currentLabel);
  return (
    <section id="proxy" className="scroll-mt-20 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-bold text-neutral-800">代理で回答を入力</h2>
      <p className="mt-0.5 text-[11px] text-neutral-400">
        口頭やLINEで出欠を聞いた人の分を、管理者が代わりに入力できます。締切後でも入力できます。参加状況には「管理者が代理入力」と表示されます。
      </p>
      <form action={action} method="POST" className="mt-3 space-y-2">
        <input type="hidden" name="action" value="proxyRespond" />
        <select
          name="memberId"
          required
          defaultValue=""
          className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
        >
          <option value="" disabled>
            メンバーを選択
          </option>
          {unanswered.length > 0 && (
            <optgroup label="未回答">
              {unanswered.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.displayName}
                </option>
              ))}
            </optgroup>
          )}
          {answered.length > 0 && (
            <optgroup label="回答済み（上書きされます）">
              {answered.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.displayName}（今: {o.currentLabel}）
                </option>
              ))}
            </optgroup>
          )}
        </select>
        {showRoles && <RoleSelect label="役割（「参加」のときは必須）" required />}
        {days.length > 1 && (
          <select
            name="proxyDays"
            defaultValue="all"
            aria-label="参加する日"
            className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
          >
            <option value="all">「参加」のとき: 全日参加</option>
            {days.map((d) => (
              <option key={d.key} value={d.key}>
                「参加」のとき: {d.label}のみ参加
              </option>
            ))}
          </select>
        )}
        <input
          type="text"
          name="note"
          maxLength={100}
          placeholder="メモ（任意）例: LINEで連絡あり"
          className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm placeholder:text-neutral-300 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
        />
        <div className="grid grid-cols-3 gap-2">
          <button type="submit" name="status" value="ATTENDING" className="rounded-xl border border-emerald-600 bg-emerald-600 py-2.5 text-sm font-bold text-white">
            参加
          </button>
          <button type="submit" name="status" value="UNDECIDED" formNoValidate className="rounded-xl border border-sky-600 bg-sky-600 py-2.5 text-sm font-bold text-white">
            未定
          </button>
          <button type="submit" name="status" value="NOT_ATTENDING" formNoValidate className="rounded-xl border border-neutral-600 bg-neutral-600 py-2.5 text-sm font-bold text-white">
            不参加
          </button>
        </div>
        <button
          type="submit"
          name="status"
          value="RESET"
          formNoValidate
          className="w-full rounded-xl border border-neutral-200 bg-white py-2 text-xs font-semibold text-neutral-500"
        >
          選んだメンバーの回答を取り消す（未回答に戻す）
        </button>
      </form>
    </section>
  );
}
