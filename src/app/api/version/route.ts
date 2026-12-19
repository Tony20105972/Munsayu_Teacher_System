import { NextResponse } from "next/server";

// 서버 함수 최대 실행 시간 (초). 기본 300초면 멈춘 요청이 5분씩 자리를 잡는다. 이 앱의 요청은 1초 안팎이라 30초면 넉넉하다
export const maxDuration = 30;

export function GET() {
  return NextResponse.json({
    sha: process.env.VERCEL_GIT_COMMIT_SHA ?? "local",
  });
}
