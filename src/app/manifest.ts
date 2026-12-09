import type { MetadataRoute } from "next";
import { org } from "@/orgs";

// ホーム画面に追加したときの名前やアイコン。団体ごとの設定（src/orgs/）から作る。
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: org.name,
    short_name: org.shortName,
    description: org.description,
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#f5f5f5",
    theme_color: org.themeColor,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
