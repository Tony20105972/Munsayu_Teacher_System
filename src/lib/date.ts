const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export function formatKoreanDate(date: Date): string {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const weekday = WEEKDAYS[date.getDay()];
  return `${year}년 ${month}월 ${day}일 (${weekday})`;
}

export function todayInSeoul(): Date {
  const seoulWallClock = new Date().toLocaleString("en-US", {
    timeZone: "Asia/Seoul",
  });
  return new Date(seoulWallClock);
}
