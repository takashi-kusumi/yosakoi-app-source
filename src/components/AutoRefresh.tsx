"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** 開いたままでも「いま」「次」が古くならないよう、1分ごとに画面の内容を読み込み直す */
export function AutoRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);
  return null;
}
