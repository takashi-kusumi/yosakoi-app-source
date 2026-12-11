"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ALLOWED_FURI_TYPES, MAX_FURI_MEMO, MAX_FURI_TITLE, MAX_FURI_VIDEO_SIZE, formatFileSize } from "@/lib/furiVideo";

/** フリ動画のアップロード。ブラウザから保存先へ直接送るので、大きな動画でも途中で切れにくい */
export function FuriUploadForm() {
  const [title, setTitle] = useState("");
  const [memo, setMemo] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  function pick(f: File | null) {
    setError("");
    if (!f) return setFile(null);
    if (!(ALLOWED_FURI_TYPES as readonly string[]).includes(f.type)) {
      setError("動画の形式が合いません（mp4・mov・webm）。iPhoneの場合は、カメラの形式を「互換性優先」にして撮ると、mp4になります。");
      setFile(null);
      return;
    }
    if (f.size > MAX_FURI_VIDEO_SIZE) {
      setError(`動画の容量が大きすぎます（${formatFileSize(f.size)}）。500MBまでです。画質を1080pにして撮り直すか、縮めてください。`);
      setFile(null);
      return;
    }
    setFile(f);
    if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, "").slice(0, MAX_FURI_TITLE));
  }

  function putWithProgress(url: string, f: File): Promise<void> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", url);
      xhr.setRequestHeader("Content-Type", f.type);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) setPercent(Math.round((e.loaded / e.total) * 100));
      };
      xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("アップロードに失敗しました")));
      xhr.onerror = () => reject(new Error("アップロードに失敗しました。通信の状態を確認して、もう一度試してください"));
      xhr.send(f);
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !title.trim() || busy) return;
    setBusy(true);
    setError("");
    setPercent(0);
    try {
      const presign = await fetch("/api/admin/furi/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mimeType: file.type, fileSize: file.size }),
      });
      if (!presign.ok) throw new Error((await presign.json().catch(() => null))?.error ?? "アップロードの準備に失敗しました");
      const { uploadUrl, objectKey } = await presign.json();

      await putWithProgress(uploadUrl, file);

      const done = await fetch("/api/admin/furi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objectKey, title, memo, fileName: file.name, mimeType: file.type }),
      });
      if (!done.ok) throw new Error((await done.json().catch(() => null))?.error ?? "登録に失敗しました");
      router.push(`/admin/furi?ok=${encodeURIComponent(`「${title.trim()}」を追加しました`)}`);
      router.refresh();
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : "アップロードに失敗しました");
    }
  }

  const input = "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-400";

  return (
    <form onSubmit={submit} className="space-y-3">
      <label
        className={`block cursor-pointer rounded-xl border border-dashed px-3 py-4 text-center text-sm font-semibold ${
          busy ? "border-neutral-300 bg-neutral-100 text-neutral-400" : "border-orange-300 bg-orange-50 text-orange-700"
        }`}
      >
        {file ? `${file.name}（${formatFileSize(file.size)}）` : "＋ 動画を選ぶ"}
        <input
          ref={inputRef}
          type="file"
          accept="video/mp4,video/quicktime,video/webm"
          className="hidden"
          disabled={busy}
          onChange={(e) => pick(e.target.files?.[0] ?? null)}
        />
      </label>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={MAX_FURI_TITLE}
        placeholder="タイトル（例: 2026年 新フリ 全体）"
        aria-label="タイトル"
        className={input}
        disabled={busy}
      />
      <textarea
        value={memo}
        onChange={(e) => setMemo(e.target.value)}
        maxLength={MAX_FURI_MEMO}
        rows={2}
        placeholder="ひとこと（あれば。例: 左右反転・ゆっくり版）"
        aria-label="ひとこと"
        className={input}
        disabled={busy}
      />
      {busy && (
        <div>
          <div className="h-2 overflow-hidden rounded-full bg-neutral-200">
            <div className="h-full bg-orange-500 transition-all" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-1 text-xs text-neutral-500">アップロード中… {percent}%（この画面を閉じないでください）</p>
        </div>
      )}
      {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={!file || !title.trim() || busy}
        className="w-full rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-40"
      >
        {busy ? "アップロード中…" : "アップロードして追加する"}
      </button>
      <p className="text-[11px] leading-relaxed text-neutral-400">
        mp4・mov・webm、500MBまで（1080pの5分で約300MB）。追加すると、全員が見られます。
      </p>
    </form>
  );
}
