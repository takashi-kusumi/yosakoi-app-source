/**
 * 部員が同意する規約。本文・版・原本PDFは、団体ごとの設定（src/orgs/）にある。
 * 改定のしかたは、src/orgs/yosakoi/index.ts の説明を見ること。
 */
import { org } from "@/orgs";
export type { TermsDocument, TermsSection } from "@/orgs/types";

export const TERMS_VERSION = org.terms.version;
export const TERMS_VERSION_LABEL = org.terms.versionLabel;
export const TERMS_TITLE = org.terms.title;
/** 原本PDFを開くURL（ログインしている人だけが開ける）。PDFが無い団体は null */
export const TERMS_PDF_URL: string | null = org.terms.pdfFile ? "/api/terms/pdf" : null;
export const TERMS_DOCUMENTS = org.terms.documents;
