"use client";

import { useEffect } from "react";

/**
 * 画面を押した場所に、オレンジの輪を出す（デモ用の団体だけ。画面収録でタップの場所が分かるように）。
 * 本番の団体では使わない（src/app/layout.tsx で demoMode のときだけ置く）。
 */
export function TapRipple() {
  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `
      @keyframes demo-tap { from { transform: translate(-50%, -50%) scale(.4); opacity: 1; } to { transform: translate(-50%, -50%) scale(1.3); opacity: 0; } }
      .demo-tap { position: fixed; z-index: 2147483647; pointer-events: none; width: 46px; height: 46px; border-radius: 9999px;
        background: rgba(234, 88, 12, .35); border: 3px solid rgba(234, 88, 12, .9); animation: demo-tap .5s ease-out forwards; }
    `;
    document.head.appendChild(style);
    const onDown = (e: PointerEvent) => {
      const d = document.createElement("div");
      d.className = "demo-tap";
      d.style.left = `${e.clientX}px`;
      d.style.top = `${e.clientY}px`;
      document.body.appendChild(d);
      window.setTimeout(() => d.remove(), 600);
    };
    document.addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", onDown);
      style.remove();
    };
  }, []);
  return null;
}
