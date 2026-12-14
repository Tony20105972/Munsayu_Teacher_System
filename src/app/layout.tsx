import type { Metadata } from "next";
import "./globals.css";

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
