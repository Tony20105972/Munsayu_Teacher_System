import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // writeClassdayXlsx(src/server/export/xlsx.ts)가 런타임에 변수 경로로
  // workbook.xlsx.readFile(exportConfig.templateFile)를 불러 트레이서가
  // 정적으로 못 찾는다 (QA-E02, BUG-001). 라우트 번들에 양식 파일을 직접 넣는다
  outputFileTracingIncludes: {
    "/t/send/*/export": ["config/cosmo/classday-recipient-template.xlsx"],
  },
  async headers() {
    return [
      {
        source: "/r/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
};

export default nextConfig;
