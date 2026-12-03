// お知らせの添付ファイルの制約。
// Vercelのサーバーレス関数は1リクエストあたりのボディサイズに上限（約4.5MB）があるため、
// 余裕を持って1ファイル4MB・1回の送信で合計4MBまでに制限する。
export const MAX_ATTACHMENT_SIZE = 4 * 1024 * 1024; // 4MB
export const MAX_TOTAL_ATTACHMENTS_SIZE = 4 * 1024 * 1024; // 4MB（1回の送信の合計）

export const ALLOWED_ATTACHMENT_TYPES = ["application/pdf", "image/png", "image/jpeg"];

export const ATTACHMENT_TYPE_ICON: Record<string, string> = {
  "application/pdf": "📄",
  "image/png": "🖼️",
  "image/jpeg": "🖼️",
};

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
}

// ==================== 外部リンクの名前 ====================

export const MAX_EXTERNAL_URL_LABEL_LENGTH = 40;

/** よく使うサービスは、URLから分かりやすい名前を付ける */
const KNOWN_LINK_SITES: { match: (host: string, path: string) => boolean; name: string }[] = [
  { match: (h) => h === "photos.google.com" || h === "photos.app.goo.gl", name: "Googleフォト" },
  { match: (h, p) => h === "forms.gle" || (h === "docs.google.com" && p.startsWith("/forms")), name: "Googleフォーム" },
  { match: (h, p) => h === "docs.google.com" && p.startsWith("/spreadsheets"), name: "Googleスプレッドシート" },
  { match: (h, p) => h === "docs.google.com" && p.startsWith("/presentation"), name: "Googleスライド" },
  { match: (h) => h === "docs.google.com", name: "Googleドキュメント" },
  { match: (h) => h === "drive.google.com", name: "Googleドライブ" },
  { match: (h) => h === "youtube.com" || h === "youtu.be" || h.endsWith(".youtube.com"), name: "YouTube" },
  { match: (h) => h === "instagram.com" || h.endsWith(".instagram.com"), name: "Instagram" },
  { match: (h) => h === "x.com" || h === "twitter.com", name: "X（Twitter）" },
  { match: (h) => h.endsWith("dropbox.com"), name: "Dropbox" },
  { match: (h) => h === "line.me" || h.endsWith(".line.me"), name: "LINE" },
];

/** URLのサイト名（よく使うサービスは日本語名、それ以外はドメイン） */
export function linkSiteName(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    return KNOWN_LINK_SITES.find((s) => s.match(host, u.pathname))?.name ?? host;
  } catch {
    return "リンク";
  }
}

/** 画面に出すリンクの名前。名前が付いていなければ「Googleドライブを開く」のようにする */
export function externalLinkTitle(url: string, label: string | null | undefined): string {
  const l = label?.trim();
  return l || `${linkSiteName(url)}を開く`;
}
