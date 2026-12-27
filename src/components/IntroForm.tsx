"use client";

import { useRef, useState } from "react";
import { IntroCard } from "@/components/IntroCard";
import { PhotoCropper } from "@/components/PhotoCropper";
import { org } from "@/orgs";
import { INTRO_LIMITS, joinedYearOptions, MAIN_ROLE_SUGGESTIONS, type IntroView } from "@/lib/introFields";

const input =
  "w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-base placeholder:text-neutral-300 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100";

/** 自己紹介の入力（下にカードのプレビューを出す）。hasBottomNav=false は画面下のタブが無い画面（承認待ち）用 */
export function IntroForm({ initial, hasBottomNav = true }: { initial: IntroView; hasBottomNav?: boolean }) {
  const [v, setV] = useState(initial);
  const [photoData, setPhotoData] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const set = (k: keyof IntroView) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setV({ ...v, [k]: k === "joinedYear" ? (e.target.value ? Number(e.target.value) : null) : e.target.value });
    setError(null);
  };
  const preview: IntroView = {
    ...v,
    photoUrl: photoData ?? initial.photoUrl,
  };
  const field = (label: string, note?: string) => (
    <p className="mb-1 text-xs font-semibold text-neutral-600">
      {label}
      {note && <span className="ml-1 font-normal text-neutral-400">{note}</span>}
    </p>
  );

  // 空欄は入力欄の required が止める。ここでは、写真と、空白だけの入力を確かめる（送ってから戻ると、書いた内容が消えるため）
  const check = (e: React.FormEvent<HTMLFormElement>) => {
    const blank = [v.nickname, v.reason, v.job, v.mainRole, v.message].some((s) => !s?.trim());
    const message = !preview.photoUrl ? "写真を選んでください" : blank ? "空白だけの項目があります。全部の項目を入力してください" : null;
    setError(message);
    if (!message) return;
    e.preventDefault();
    if (!preview.photoUrl) photoRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <form action="/api/me/intro" method="POST" onSubmit={check} className="space-y-4">
      <input type="hidden" name="photoData" value={photoData ?? ""} />

      <section className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <div ref={photoRef}>
          {field("写真（必須）")}
          <PhotoCropper
            currentUrl={initial.photoUrl}
            onChange={(d) => {
              setPhotoData(d);
              if (d) setError(null);
            }}
          />
        </div>
        <div>
          {field("ニックネーム（必須）", "カードに大きく出ます")}
          <input name="nickname" required maxLength={INTRO_LIMITS.nickname} value={v.nickname} onChange={set("nickname")} placeholder={`例: ${org.intro.examples.nickname}`} className={input} />
          <p className="mt-1 text-[11px] text-neutral-400">アプリの中では「{v.nickname.trim() || "ニックネーム"}（{initial.realName}）」と出ます。</p>
        </div>
        <div>
          {field("何年度入部ですか？（必須）", "4月〜翌年3月")}
          <select name="joinedYear" required value={v.joinedYear ?? ""} onChange={set("joinedYear")} className={input}>
            <option value="">選んでください</option>
            {joinedYearOptions().map((y) => (
              <option key={y} value={y}>
                {y}年度
              </option>
            ))}
          </select>
        </div>
        <div>
          {field("入部した理由を教えてください♪（必須）")}
          <textarea name="reason" required rows={2} maxLength={INTRO_LIMITS.reason} value={v.reason ?? ""} onChange={set("reason")} placeholder={`例: ${org.intro.examples.reason}`} className={input} />
        </div>
        <div>
          {field("お仕事教えてください♪（必須）")}
          <input name="job" required maxLength={INTRO_LIMITS.job} value={v.job ?? ""} onChange={set("job")} placeholder={`例: ${org.intro.examples.job}`} className={input} />
        </div>
        <div>
          {field("メインの役割は？（必須）")}
          <input name="mainRole" required list="main-role-list" maxLength={INTRO_LIMITS.mainRole} value={v.mainRole ?? ""} onChange={set("mainRole")} placeholder={`例: ${org.intro.examples.mainRole}`} className={input} />
          <datalist id="main-role-list">
            {MAIN_ROLE_SUGGESTIONS.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </div>
        <div>
          {field("みんなへ一言♪（必須）")}
          <textarea name="message" required rows={2} maxLength={INTRO_LIMITS.message} value={v.message ?? ""} onChange={set("message")} placeholder="例: よろしくお願いします！" className={input} />
        </div>
      </section>

      <section>
        <p className="mb-2 text-xs font-bold text-neutral-500">プレビュー（メンバー紹介ではこう表示されます）</p>
        <IntroCard intro={{ ...preview, nickname: preview.nickname || "ニックネーム" }} />
      </section>

      <div
        className={`sticky z-10 ${hasBottomNav ? "bottom-[calc(64px+env(safe-area-inset-bottom))]" : "bottom-[calc(12px+env(safe-area-inset-bottom))]"}`}
      >
        {error && <p role="alert" className="mb-2 rounded-xl bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 shadow-md">{error}</p>}
        <button type="submit" className="w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white shadow-md">
          保存する
        </button>
      </div>
    </form>
  );
}
