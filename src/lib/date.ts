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

// defaultEnrollmentStartDate: 명단 올리기로 새로 생기는 수강의 시작일 기본값.
// 반 요일을 알면 그 요일의 가장 최근 날짜(오늘 포함), 새로 만드는 반이라
// 요일이 아직 의미가 없으면(기본값일 뿐) 7일 전으로 둔다 — 둘 다 과거/오늘
// 수업 기록에 학생이 바로 보이게 하기 위해서다.
export function defaultEnrollmentStartDate(
  weekday: number | null,
  today: Date,
): string {
  if (weekday === null) {
    const d = new Date(today);
    d.setDate(d.getDate() - 7);
    return toDateOnly(d);
  }
  return toDateOnly(classDatesAround(weekday, today, 0, 0)[0]!);
}
