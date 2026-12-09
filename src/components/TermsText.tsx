import { TERMS_DOCUMENTS, TERMS_PDF_URL, TERMS_VERSION_LABEL } from "@/lib/terms";

/** 原本のPDFを新しいタブで開くボタン */
export function TermsPdfButton({ className = "" }: { className?: string }) {
  if (!TERMS_PDF_URL) return null;
  return (
    <a
      href={TERMS_PDF_URL}
      target="_blank"
      rel="noopener"
      className={`flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white py-2.5 text-sm font-semibold text-neutral-700 active:bg-neutral-50 ${className}`}
    >
      📄 PDFで確認する
    </a>
  );
}

/** 規約の本文。scroll=true なら枠の中でスクロールさせる（同意画面用） */
export function TermsText({ scroll = false }: { scroll?: boolean }) {
  return (
    <div className="space-y-2">
      <div
        className={`space-y-5 text-[13px] leading-relaxed text-neutral-700 ${
          scroll ? "max-h-80 overflow-y-auto rounded-xl border border-neutral-200 bg-neutral-50 p-3.5" : ""
        }`}
      >
        {TERMS_DOCUMENTS.map((doc) => (
          <article key={doc.title} className="space-y-2.5">
            <div className="border-b border-neutral-200 pb-1">
              <h2 className="text-[14px] font-bold text-neutral-900">{doc.title}</h2>
              {doc.date && <p className="text-[11px] text-neutral-400">{doc.date}</p>}
            </div>
            {doc.intro?.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            {doc.sections.map((s, i) => (
              <section key={i}>
                {s.chapter && <h3 className="mb-1 mt-3 text-[13px] font-bold text-orange-800">{s.chapter}</h3>}
                {s.heading && <h4 className="font-bold text-neutral-800">{s.heading}</h4>}
                {s.body.map((p, j) => (
                  <p key={j} className="mt-0.5">
                    {p}
                  </p>
                ))}
              </section>
            ))}
            <p className="text-right text-[11px] text-neutral-400">以上</p>
          </article>
        ))}
      </div>
      <TermsPdfButton />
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
      <span>
        {TERMS_VERSION_LABEL}に同意します
        <span className="mt-1 block text-[11px] font-normal leading-relaxed text-neutral-500">
          ※学生・生徒・未成年の方は、親権者の同意を得てからチェックしてください
        </span>
      </span>
    </label>
  );
}
