import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 規約のPDF（content/ フォルダ）を、PDFを返すAPIと一緒にデプロイする
  outputFileTracingIncludes: {
    "/api/terms/pdf": ["./content/**"],
  },
};

export default nextConfig;
