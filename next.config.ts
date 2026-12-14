import type { NextConfig } from "next";

// すべてのページ・APIに付けるセキュリティ用のヘッダー
// - X-Frame-Options / frame-ancestors: 他のサイトの中に埋め込んで、だましてボタンを押させる攻撃（クリックジャッキング）を防ぐ
// - X-Content-Type-Options: 添付ファイルなどを、ブラウザが勝手に別の種類（スクリプトなど）として扱わないようにする
// - Referrer-Policy: 外部リンクを開いたときに、アプリ内のURLを相手のサイトに渡さない
// - Permissions-Policy: 使わないカメラ・マイク・位置情報を無効にする
// - Strict-Transport-Security: 常にHTTPSでつなぐ
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  // 規約のPDF（content/ フォルダ）を、PDFを返すAPIと一緒にデプロイする
  outputFileTracingIncludes: {
    "/api/terms/pdf": ["./content/**"],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // プッシュ通知用のサービスワーカーは、いつも最新のものを使わせる
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
