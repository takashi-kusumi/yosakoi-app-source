"use client";

import { useEffect } from "react";

/** 1日の流れを開いたとき、「いま」（または次）の行が見える位置まで動かす */
export function ScrollToFocus({ targetId }: { targetId: string }) {
  useEffect(() => {
    const el = document.getElementById(targetId);
    if (el) el.scrollIntoView({ block: "center" });
    // 開いたときの1回だけ（1分ごとの自動更新で動かさない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
