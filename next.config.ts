import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // writeClassdayXlsx(src/server/export/xlsx.ts)가 런타임에 변수 경로로
  // workbook.xlsx.readFile(exportConfig.templateFile)를 불러 트레이서가
  // 정적으로 못 찾는다 (QA-E02, BUG-001). 라우트 번들에 양식 파일을 직접 넣는다
  outputFileTracingIncludes: {
    "/t/send/*/export": ["config/cosmo/classday-recipient-template.xlsx"],
  },
  // 개발 서버 기본값은 느린 서버 액션을 함수명+인자+시간으로 터미널에 그대로 찍는다.
  // saveRecordAction/saveFeedbackAction의 인자는 학생 메모/피드백 원문이라
  // 그대로 로그(파일로 리다이렉트하면 디스크)에 남는다 (QA-S05, BUG-013). 끈다
  logging: {
    serverFunctions: false,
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
