import { cookies } from "next/headers";
import { NoClassNotice } from "@/components/teacher/NoClassNotice";
import { classDatesAround, toDateOnly, todayInSeoul } from "@/lib/date";
import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { ensureWeek } from "@/server/lessons/queries";
import { listClasses } from "@/server/roster/queries";
import { getPhotosBoard } from "@/server/media/queries";
import { PhotosBoard } from "@/components/teacher/PhotosBoard";
import styles from "@/components/teacher/record-screen.module.css";

export default async function TeacherPhotosPage() {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);

  const classRows = await listClasses(scope);
  const cookieStore = await cookies();
  const cookieClassId = cookieStore.get("cosmo_class")?.value;
  const currentClass =
    classRows.find((c) => c.id === cookieClassId) ?? classRows[0];
  if (!currentClass) {
    return <NoClassNotice title="원고와 사진" />;
  }

  const thisDate = toDateOnly(
    classDatesAround(currentClass.weekday, todayInSeoul(), 0, 0)[0]!,
  );
  const weekId = await ensureWeek(scope, currentClass.id, thisDate);
  const board = await getPhotosBoard(scope, weekId);

  return (
    <section>
      <h1 className={styles.title}>원고와 사진</h1>
      <p className={styles.lead}>
        첨삭본과 수업 자료 사진을 올리면 리포트의 &apos;이번 주 글쓰기&apos;,
        &apos;수업 자료&apos; 구역에 들어갑니다. 휴대폰에서 바로 찍어 올릴 수
        있습니다.
      </p>
      <PhotosBoard board={board} />
    </section>
  );
}
