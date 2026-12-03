"use client";

import { useEffect, useRef, useState } from "react";

// 自己紹介カードの写真は縦長（3:4）。画面上の枠と、保存する画像の大きさ（px）
const VIEW_W = 210;
const VIEW_H = 280;
const OUT_W = 720;
const OUT_H = 960;

/**
 * 写真を選んで、写す範囲（位置と大きさ）を決める。元の写真の大きさに制限はなく、
 * スマホの中で 720×960 の JPEG（画質85%・150KB前後）に縮めてから送る。
 * 指（マウス）でドラッグして位置を、スライダーで拡大を調整する。
 * 決めた内容は onChange で JPEG の data URL として返す（写真を選び直すまで、調整のたびに作り直す）。
 */
export function PhotoCropper({
  currentUrl,
  onChange,
}: {
  currentUrl: string | null;
  onChange: (dataUrl: string | null) => void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // 枠いっぱいに写真が入る倍率（cover）
  const base = img ? Math.max(VIEW_W / img.naturalWidth, VIEW_H / img.naturalHeight) : 1;
  const scale = base * zoom;
  const w = img ? img.naturalWidth * scale : 0;
  const h = img ? img.naturalHeight * scale : 0;
  // 枠に隙間ができないよう、動かせる範囲を制限する
  const clamp = (p: { x: number; y: number }) => ({
    x: Math.min(Math.max(p.x, (VIEW_W - w) / 2), (w - VIEW_W) / 2),
    y: Math.min(Math.max(p.y, (VIEW_H - h) / 2), (h - VIEW_H) / 2),
  });
  const c = clamp(pos);

  useEffect(() => {
    if (!img) return;
    const canvas = document.createElement("canvas");
    canvas.width = OUT_W;
    canvas.height = OUT_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const k = OUT_W / VIEW_W;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, OUT_W, OUT_H);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, ((VIEW_W - w) / 2 + c.x) * k, ((VIEW_H - h) / 2 + c.y) * k, w * k, h * k);
    onChange(canvas.toDataURL("image/jpeg", 0.85));
  }, [img, zoom, c.x, c.y]); // eslint-disable-line react-hooks/exhaustive-deps

  function pick(file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const el = new Image();
    el.onload = () => {
      setImg(el);
      setZoom(1);
      setPos({ x: 0, y: 0 });
    };
    el.src = url;
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className="relative touch-none overflow-hidden rounded-2xl border-4 border-sky-400 bg-sky-50"
        style={{ width: VIEW_W, height: VIEW_H }}
        onPointerDown={(e) => {
          if (!img) return;
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, px: c.x, py: c.y };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          setPos(clamp({ x: drag.current.px + e.clientX - drag.current.x, y: drag.current.py + e.clientY - drag.current.y }));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={img.src}
            alt="選んだ写真"
            draggable={false}
            className="pointer-events-none absolute max-w-none select-none"
            style={{ width: w, height: h, left: (VIEW_W - w) / 2 + c.x, top: (VIEW_H - h) / 2 + c.y }}
          />
        ) : currentUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={currentUrl} alt="今の写真" className="h-full w-full object-cover" />
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex h-full w-full flex-col items-center justify-center text-sm font-semibold text-sky-700"
          >
            <span className="text-4xl">📷</span>
            写真を選ぶ
          </button>
        )}
      </div>
      {img && (
        <label className="flex w-full max-w-[260px] items-center gap-2 text-xs text-neutral-500">
          <span>小</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="flex-1 accent-sky-600"
            aria-label="写真の大きさ"
          />
          <span>大</span>
        </label>
      )}
      {img && <p className="-mt-1 text-[11px] text-neutral-400">写真をドラッグして位置を合わせられます</p>}
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      {(img || currentUrl) && (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-600"
        >
          別の写真を選ぶ
        </button>
      )}
    </div>
  );
}
