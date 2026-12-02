import { TERMS_ENACTED_LABEL, TERMS_SECTIONS, TERMS_TITLE } from "@/lib/terms";

/** 利用規約の本文。scroll=true なら枠の中でスクロールさせる（同意画面用） */
export function TermsText({ scroll = false }: { scroll?: boolean }) {
  return (
    <div
      className={`space-y-3 text-[13px] leading-relaxed text-neutral-700 ${
        scroll ? "max-h-72 overflow-y-auto rounded-xl border border-neutral-200 bg-neutral-50 p-3.5" : ""
      }`}
    >
      <p className="text-sm font-bold text-neutral-900">{TERMS_TITLE}</p>
      {TERMS_SECTIONS.map((s) => (
        <section key={s.heading}>
          <h3 className="font-bold text-neutral-800">{s.heading}</h3>
          {s.body.map((p, i) => (
            <p key={i} className="mt-0.5">
              {p}
            </p>
          ))}
        </section>
      ))}
      <p className="text-right text-[11px] text-neutral-400">{TERMS_ENACTED_LABEL}</p>
    </div>
  );
}

/** 同意のチェックボックス（チェックしないと送信できない） */
export function TermsCheckbox({
  checked,
  onChange,
}: {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-2.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-3 text-sm font-semibold text-neutral-800 has-[:checked]:border-orange-300 has-[:checked]:bg-orange-50">
      <input
        type="checkbox"
        name="agreeTerms"
        value="yes"
        required
        {...(onChange ? { checked: !!checked, onChange: (e) => onChange(e.target.checked) } : {})}
        className="mt-0.5 h-4 w-4 shrink-0 accent-orange-600"
      />
      利用規約を読み、内容に同意します
    </label>
  );
}
