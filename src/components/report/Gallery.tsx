import type { WeeklyReportView } from "@/lib/report-types";
import styles from "./weekly-report.module.css";

const KIND_LABEL = {
  worksheet: "활동지",
  board: "판서",
  other: "기타",
} as const;

export function Gallery({ gallery }: { gallery: WeeklyReportView["gallery"] }) {
  return (
    <section className={styles.sec}>
      <h2 className={styles.h}>수업 자료</h2>
      <p className={styles.hs}>
        옆으로 넘겨 보세요. 누르면 크게 볼 수 있습니다.
      </p>
      <div className={styles.gal}>
        {gallery.map((item, i) => (
          <figure key={i} className={styles.galFigure}>
            <button
              type="button"
              className={styles.shot}
              data-shot=""
              data-group="gallery"
              data-cap={`${KIND_LABEL[item.kind]} 사진`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.url}
                alt={`${KIND_LABEL[item.kind]} 사진`}
                loading="lazy"
              />
            </button>
            <figcaption className={styles.galCaption}>
              <b className={styles.galCaptionKind}>{KIND_LABEL[item.kind]}</b>
              {item.caption}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
