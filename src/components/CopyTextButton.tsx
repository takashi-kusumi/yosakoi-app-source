"use client";

import { useState } from "react";

/** 表の中身をそのままコピーするボタン（ExcelやGoogleスプレッドシートに貼り付けると表になる） */
export function CopyTextButton({ text, label = "表をコピー" }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "done" | "error">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
    } catch {
      setState("error");
    }
    setTimeout(() => setState("idle"), 2500);
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="rounded-lg border border-neutral-300 bg-white py-2.5 text-center text-sm font-bold text-neutral-800"
    >
      {state === "done" ? "コピーしました" : state === "error" ? "コピーできませんでした" : label}
    </button>
  );
}
