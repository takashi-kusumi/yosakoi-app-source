// Googleマップのリンクの扱い。サーバー・ブラウザどちらからも使える。

const ALLOWED_HOSTS = ["google.com", "google.co.jp", "goo.gl", "g.co"];

/** 管理者が貼ったGoogleマップのリンクを確かめる。https で、Googleのリンクだけ通す。だめなら null */
export function sanitizeMapUrl(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  try {
    const u = new URL(v);
    if (u.protocol !== "https:") return null;
    const host = u.hostname.toLowerCase();
    if (!ALLOWED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return null;
    return u.toString().slice(0, 500);
  } catch {
    return null;
  }
}

/** 「Googleマップで開く」の行き先。リンクがあればそれ、なければ場所の名前で検索。どちらも無ければ null */
export function mapHref(row: { mapUrl?: string | null; place?: string | null }): string | null {
  if (row.mapUrl) return row.mapUrl;
  const place = row.place?.trim();
  if (!place) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}
