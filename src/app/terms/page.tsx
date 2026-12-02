import Link from "next/link";
import { TermsText } from "@/components/TermsText";
import { TERMS_TITLE } from "@/lib/terms";

export const metadata = { title: TERMS_TITLE };

/** 規約（ログインしているメンバーだけが読める。原本PDFも開ける） */
export default function TermsPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <Link href="/me" className="text-sm font-semibold text-neutral-500">
        ‹ 戻る
      </Link>
      <div className="mt-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <TermsText />
      </div>
    </main>
  );
}
