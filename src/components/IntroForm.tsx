"use client";

import { useState } from "react";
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
  const [removePhoto, setRemovePhoto] = useState(false);
  const set = (k: keyof IntroView) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setV({ ...v, [k]: k === "joinedYear" ? (e.target.value ? Number(e.target.value) : null) : e.target.value });
  const preview: IntroView = {
    ...v,
    photoUrl: photoData ?? (removePhoto ? null : initial.photoUrl),
  };
  const field = (label: string, note?: string) => (
    <p className="mb-1 text-xs font-semibold text-neutral-600">
      {label}
      {note && <span className="ml-1 font-normal text-neutral-400">{note}</span>}
    </p>
  );

  return (
    <form action="/api/me/intro" method="POST" className="space-y-4">
      <input type="hidden" name="photoData" value={photoData ?? ""} />
      <input type="hidden" name="removePhoto" value={removePhoto && !photoData ? "1" : ""} />

      <section className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <div>
          {field("写真")}
          <PhotoCropper
            currentUrl={removePhoto ? null : initial.photoUrl}
            onChange={(d) => {
              setPhotoData(d);
              if (d) setRemovePhoto(false);
            }}
          />
          {initial.photoUrl && !photoData && !removePhoto && (
            <p className="mt-2 text-center">
              <button type="button" onClick={() => setRemovePhoto(true)} className="text-[11px] text-neutral-400 underline">
                写真を外す
              </button>
            </p>
          )}
        </div>
        <div>
          {field("ニックネーム（必須）", "カードに大きく出ます")}
          <input name="nickname" required maxLength={INTRO_LIMITS.nickname} value={v.nickname} onChange={set("nickname")} placeholder={`例: ${org.intro.examples.nickname}`} className={input} />
          <p className="mt-1 text-[11px] text-neutral-400">名前（{initial.realName}）は登録済みのものが小さく出ます。</p>
        </div>
        <div>
          {field("何年入部ですか？")}
          <select name="joinedYear" value={v.joinedYear ?? ""} onChange={set("joinedYear")} className={input}>
            <option value="">選んでください</option>
            {joinedYearOptions().map((y) => (
              <option key={y} value={y}>
                {y}年
              </option>
            ))}
          </select>
        </div>
        <div>
          {field("入部した理由を教えてください♪")}
          <textarea name="reason" rows={2} maxLength={INTRO_LIMITS.reason} value={v.reason ?? ""} onChange={set("reason")} placeholder={`例: ${org.intro.examples.reason}`} className={input} />
        </div>
        <div>
          {field("お仕事教えてください♪")}
          <input name="job" maxLength={INTRO_LIMITS.job} value={v.job ?? ""} onChange={set("job")} placeholder={`例: ${org.intro.examples.job}`} className={input} />
        </div>
        <div>
          {field("メインの役割は？")}
          <input name="mainRole" list="main-role-list" maxLength={INTRO_LIMITS.mainRole} value={v.mainRole ?? ""} onChange={set("mainRole")} placeholder={`例: ${org.intro.examples.mainRole}`} className={input} />
          <datalist id="main-role-list">
            {MAIN_ROLE_SUGGESTIONS.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </div>
        <div>
          {field("みんなへ一言♪")}
          <textarea name="message" rows={2} maxLength={INTRO_LIMITS.message} value={v.message ?? ""} onChange={set("message")} placeholder="例: よろしくお願いします！" className={input} />
        </div>
      </section>

      <section>
        <p className="mb-2 text-xs font-bold text-neutral-500">プレビュー（メンバー紹介ではこう表示されます）</p>
        <IntroCard intro={{ ...preview, nickname: preview.nickname || "ニックネーム" }} />
      </section>

      <div
        className={`sticky z-10 ${hasBottomNav ? "bottom-[calc(64px+env(safe-area-inset-bottom))]" : "bottom-[calc(12px+env(safe-area-inset-bottom))]"}`}
      >
        <button type="submit" disabled={!v.nickname.trim()} className="w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white shadow-md disabled:opacity-40">
          保存する
        </button>
      </div>
    </form>
  );
}
