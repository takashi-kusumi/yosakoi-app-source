// フリ動画の決まりごと。サーバー・ブラウザどちらからも読み込める。
export const MAX_FURI_VIDEO_SIZE = 500 * 1024 * 1024; // 500MB（1080pの5分で約300MB）
export const ALLOWED_FURI_TYPES = ["video/mp4", "video/quicktime", "video/webm"] as const;
export const MAX_FURI_TITLE = 60;
export const MAX_FURI_MEMO = 300;

const EXT: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" };

export function furiExtension(mimeType: string): string | null {
  return EXT[mimeType] ?? null;
}

export function newFuriObjectKey(mimeType: string): string {
  return `furi/${crypto.randomUUID()}.${EXT[mimeType] ?? "mp4"}`;
}

/** 容量を「123MB」「1.2GB」の形にする */
export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024 / 1024).toFixed(1)}GB`;
  return `${Math.max(1, Math.round(bytes / 1024 / 1024))}MB`;
}

/** 追加から7日以内なら「新着」 */
export function isRecentFuri(createdAt: Date): boolean {
  return Date.now() - createdAt.getTime() < 7 * 24 * 60 * 60 * 1000;
}
