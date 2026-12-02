"use client";

import { useState } from "react";

/**
 * 日付・時刻の入力欄に「クリア」ボタンを付けたもの。
 * iPhoneのSafariでは、日時の入力欄を一度入れると空に戻しにくいため。
 */
export function ClearableInput({
  type,
  name,
  defaultValue = "",
  className = "",
  clearLabel,
  placeholder,
}: {
  type: "date" | "time" | "datetime-local";
  name: string;
  defaultValue?: string;
  className?: string;
  /** ボタンの文字。省略すると「×」だけの小さなボタンにする（幅の狭い欄向け） */
  clearLabel?: string;
  placeholder?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  return (
    <div className="flex items-center gap-1.5">
      <input
        type={type}
        name={name}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className={`min-w-0 flex-1 ${className}`}
      />
      {value && (
        <button
          type="button"
          onClick={() => setValue("")}
          aria-label={clearLabel ?? "クリア"}
          className={`shrink-0 rounded-lg border border-neutral-200 bg-white text-neutral-500 active:bg-neutral-50 ${
            clearLabel ? "px-2.5 py-2 text-xs font-semibold" : "h-9 w-8 text-base leading-none"
          }`}
        >
          {clearLabel ?? "×"}
        </button>
      )}
    </div>
  );
}
