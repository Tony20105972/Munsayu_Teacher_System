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

export function weekLabel(date: Date): string {
  const month = date.getMonth() + 1;
  const week = Math.ceil(date.getDate() / 7);
  return `${month}월 ${week}주차`;
}

export function toDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function classDatesAround(
  weekday: number,
  today: Date,
  back = 8,
  ahead = 1,
): Date[] {
  const diffToAnchor = (today.getDay() - weekday + 7) % 7;
  const anchor = new Date(today);
  anchor.setDate(anchor.getDate() - diffToAnchor);

  const dates: Date[] = [];
  for (let i = -back; i <= ahead; i++) {
    const date = new Date(anchor);
    date.setDate(date.getDate() + i * 7);
    dates.push(date);
  }
  return dates;
}
