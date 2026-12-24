"use client";

import { useEffect, useState } from "react";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) out[i] = raw.charCodeAt(i);
  return out;
}

type State =
  | "checking"
  | "unsupported" // このブラウザでは使えない
  | "needsHomeScreen" // iPhone・iPad で、ホーム画面に追加したアプリから開いていない
  | "denied" // 通知を「許可しない」にしている
  | "off"
  | "on";

const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

async function saveToServer(sub: PushSubscription) {
  const res = await fetch("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(sub.toJSON()),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "保存できませんでした");
}

/**
 * この端末への通知の設定（受け取る・テスト・止める）。
 * - line: 管理画面のいちばん下の、目立たない1行
 * - card: プロフィールの設定
 * - banner: お知らせ・アンケートの一覧の案内（まだオンにしていない端末にだけ出す）
 */
export function PushSettingsCard({
  publicKey,
  variant = "line",
  isAdmin = false,
}: {
  publicKey: string;
  variant?: "line" | "card" | "banner";
  isAdmin?: boolean;
}) {
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok?: string; error?: string }>({});

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setState(isIos() && !isStandalone() ? "needsHomeScreen" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        setState("denied");
        return;
      }
      try {
        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          // ブラウザ側に登録が残っていれば、念のためサーバーにも保存し直す
          await saveToServer(sub).catch(() => {});
          setState("on");
        } else {
          setState("off");
        }
      } catch {
        setState("unsupported");
      }
    })();
  }, []);

  async function turnOn() {
    setBusy(true);
    setMessage({});
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) }));
      await saveToServer(sub);
      setState("on");
      setMessage({ ok: "この端末で通知を受け取れるようになりました" });
    } catch (e) {
      setMessage({ error: e instanceof Error ? e.message : "うまくいきませんでした" });
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setMessage({});
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setState("off");
      setMessage({ ok: "この端末の通知を止めました" });
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    setMessage({});
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "送れませんでした");
      setMessage(
        data?.sent > 0
          ? { ok: "テスト通知を送りました。数秒で届きます" }
          : { error: "送れませんでした。もう一度「受け取る」を押してください" }
      );
    } catch (e) {
      setMessage({ error: e instanceof Error ? e.message : "送れませんでした" });
    } finally {
      setBusy(false);
    }
  }

  const homeScreenHelp =
    "iPhone は、ホーム画面に追加したアプリから開くと設定できます（Safari の共有ボタン →「ホーム画面に追加」）。";
  const unsupportedHelp = "このブラウザでは使えません。スマホの Chrome や、ホーム画面に追加したアプリで開いてください。";
  const deniedHelp = "通知が「許可しない」になっています。スマホの「設定」で通知をオンにしてから開き直してください。";
  const result = (
    <>
      {message.ok && <p className="text-xs font-semibold text-emerald-700">✓ {message.ok}</p>}
      {message.error && <p className="text-xs font-semibold text-red-600">! {message.error}</p>}
    </>
  );

  if (variant === "banner") {
    if (state === "on") return message.ok ? <div className="rounded-xl bg-emerald-50 px-4 py-3">{result}</div> : null;
    if (state !== "off" && state !== "needsHomeScreen") return null;
    return (
      <section className="space-y-2 rounded-2xl border border-orange-200 bg-orange-50/60 px-4 py-3">
        <p className="text-xs font-semibold leading-relaxed text-neutral-700">
          🔔 新しいお知らせやアンケートを、スマホの通知で受け取れます。
        </p>
        {state === "off" ? (
          <button
            type="button"
            onClick={turnOn}
            disabled={busy}
            className="w-full rounded-xl bg-orange-600 py-2.5 text-sm font-bold text-white disabled:opacity-40"
          >
            この端末で通知を受け取る
          </button>
        ) : (
          <p className="text-[11px] leading-relaxed text-neutral-500">{homeScreenHelp}</p>
        )}
        {result}
      </section>
    );
  }

  if (variant === "card") {
    const sub = "flex-1 rounded-xl border border-neutral-300 bg-white py-2.5 text-sm font-bold text-neutral-700 disabled:opacity-40";
    return (
      <section id="push" className="space-y-2 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-semibold text-neutral-600">
          🔔 この端末への通知
          {state === "on" && <span className="ml-1.5 font-normal text-emerald-700">受け取り中</span>}
          {state === "off" && <span className="ml-1.5 font-normal text-neutral-400">受け取っていません</span>}
        </p>
        <p className="text-[11px] leading-relaxed text-neutral-400">
          新しいお知らせやアンケート{isAdmin ? "、承認待ちの人" : ""}があると、通知が届きます。スマホやパソコンごとに設定してください。
        </p>
        {state === "off" && (
          <button
            type="button"
            onClick={turnOn}
            disabled={busy}
            className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-bold text-white disabled:opacity-40"
          >
            通知を受け取る
          </button>
        )}
        {state === "on" && (
          <div className="flex gap-2">
            <button type="button" onClick={sendTest} disabled={busy} className={sub}>
              ためしに送る
            </button>
            <button type="button" onClick={turnOff} disabled={busy} className={sub}>
              通知を止める
            </button>
          </div>
        )}
        {(state === "needsHomeScreen" || state === "unsupported" || state === "denied") && (
          <p className="text-xs leading-relaxed text-amber-700">
            {state === "needsHomeScreen" ? homeScreenHelp : state === "unsupported" ? unsupportedHelp : deniedHelp}
          </p>
        )}
        {result}
      </section>
    );
  }

  // 一度設定したら触ることはほとんどないので、管理画面のいちばん下に、目立たない形で置く
  const link = "font-semibold text-neutral-500 underline underline-offset-2 disabled:opacity-40";
  const note = (text: string) => <p className="mt-1 leading-relaxed text-neutral-400">{text}</p>;

  if (state === "checking") return null;

  return (
    <section className="px-1 text-[11px] text-neutral-400">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>🔔 この端末への通知（お知らせ・アンケート・承認待ちの人）:</span>
        {state === "on" && (
          <>
            <span className="font-semibold text-emerald-700">受け取り中</span>
            <button type="button" onClick={sendTest} disabled={busy} className={link}>
              テスト
            </button>
            <button type="button" onClick={turnOff} disabled={busy} className={link}>
              止める
            </button>
          </>
        )}
        {state === "off" && (
          <>
            <span>受け取っていません</span>
            <button type="button" onClick={turnOn} disabled={busy} className={link}>
              受け取る
            </button>
          </>
        )}
        {(state === "needsHomeScreen" || state === "unsupported" || state === "denied") && <span>受け取れません</span>}
      </div>
      {state === "needsHomeScreen" &&
        note(homeScreenHelp)}
      {state === "unsupported" && note(unsupportedHelp)}
      {state === "denied" && note(deniedHelp)}
      {message.ok && <p className="mt-1 font-semibold text-emerald-700">✓ {message.ok}</p>}
      {message.error && <p className="mt-1 font-semibold text-red-600">! {message.error}</p>}
    </section>
  );
}
