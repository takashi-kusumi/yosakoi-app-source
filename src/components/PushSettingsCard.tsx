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

/** 管理画面の「この端末で通知を受け取る」 */
export function PushSettingsCard({ publicKey }: { publicKey: string }) {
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
      setMessage({ ok: "この端末の通知をやめました" });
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
          : { error: "送れませんでした。もう一度「通知を受け取る」を押してください" }
      );
    } catch (e) {
      setMessage({ error: e instanceof Error ? e.message : "送れませんでした" });
    } finally {
      setBusy(false);
    }
  }

  const btn = "rounded-lg py-2 text-sm font-bold disabled:opacity-40";

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white px-4 py-3.5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-neutral-800">🔔 この端末で通知を受け取る</p>
        {state === "on" && (
          <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">受け取り中</span>
        )}
      </div>
      <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">
        新しく登録した人（承認待ち）がいるときに、スマホに通知が届きます。使う端末ごとに設定してください。
      </p>

      {state === "checking" && <p className="mt-2.5 text-xs text-neutral-400">確認しています…</p>}

      {state === "needsHomeScreen" && (
        <p className="mt-2.5 rounded-xl bg-sky-50 px-3 py-2.5 text-xs leading-relaxed text-sky-900">
          iPhone では、ホーム画面に追加したアプリから開いたときだけ通知を受け取れます。Safari の共有ボタン（□に↑）→「ホーム画面に追加」を押し、ホーム画面のアイコンから開き直して、この画面でもう一度設定してください。
        </p>
      )}
      {state === "unsupported" && (
        <p className="mt-2.5 rounded-xl bg-neutral-100 px-3 py-2.5 text-xs leading-relaxed text-neutral-600">
          このブラウザでは通知を受け取れません。スマホの Chrome や Safari（iPhone はホーム画面に追加したアプリ）で開いてください。
        </p>
      )}
      {state === "denied" && (
        <p className="mt-2.5 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
          この端末では、通知が「許可しない」になっています。スマホの「設定」でこのアプリ（またはブラウザ）の通知をオンにしてから、開き直してください。
        </p>
      )}

      {state === "off" && (
        <button type="button" onClick={turnOn} disabled={busy} className={`${btn} mt-2.5 w-full bg-neutral-900 text-white`}>
          通知を受け取る
        </button>
      )}
      {state === "on" && (
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button type="button" onClick={sendTest} disabled={busy} className={`${btn} bg-neutral-900 text-white`}>
            テスト通知を送る
          </button>
          <button type="button" onClick={turnOff} disabled={busy} className={`${btn} border border-neutral-300 bg-white text-neutral-700`}>
            通知をやめる
          </button>
        </div>
      )}

      {message.ok && <p className="mt-2 text-xs font-semibold text-emerald-700">✓ {message.ok}</p>}
      {message.error && <p className="mt-2 text-xs font-semibold text-red-600">! {message.error}</p>}
    </section>
  );
}
