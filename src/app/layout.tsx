import type { Metadata } from "next";
import "@fontsource/noto-sans-kr/400.css";
import "@fontsource/noto-sans-kr/700.css";
import "@fontsource/noto-sans-kr/900.css";
import "@/styles/tokens.css";
import "./globals.css";

// 서버 함수 최대 실행 시간 (초). 기본 300초면 멈춘 요청이 5분씩 자리를 잡는다. 이 앱의 요청은 1초 안팎이라 30초면 넉넉하다
export const maxDuration = 30;

export const metadata: Metadata = {
  title: "COSMO",
  description: "문해와 사유 강사 관리 플랫폼",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
