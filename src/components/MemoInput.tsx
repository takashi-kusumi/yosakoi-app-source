"use client";

/**
 * 予定の詳細のメモ欄。
 * スマホでメモを書いてキーボードの「完了」（Enter）を押したとき、ブラウザはフォームの最初のボタン
 * （「参加」）で送信してしまう。そうならないよう Enter を自分で処理する:
 * - すでに回答している人: 今の回答のまま、メモだけ保存する（saveSelector のボタンを押したことにする）
 * - まだ回答していない人: 送信せず、キーボードを閉じるだけ（回答ボタンを押したときにメモも保存される）
 */
export function MemoInput({
  id,
  defaultValue,
  saveSelector,
}: {
  id: string;
  defaultValue: string;
  /** Enter で押したことにするボタン（今の回答のボタン）の CSS セレクタ。未回答なら null */
  saveSelector: string | null;
}) {
  return (
    <input
      id={id}
      type="text"
      name="note"
      maxLength={100}
      defaultValue={defaultValue}
      enterKeyHint="done"
      placeholder="例: 30分遅れます / 途中で抜けます"
      onKeyDown={(e) => {
        // 日本語入力の変換確定の Enter は無視する
        if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
        e.preventDefault();
        const form = e.currentTarget.form;
        const button = saveSelector ? form?.querySelector<HTMLButtonElement>(saveSelector) : null;
        if (button) button.click();
        else e.currentTarget.blur();
      }}
      className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm placeholder:text-neutral-300 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
    />
  );
}
