import Link from "next/link";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import {
  PHOTO_KINDS,
  getFeedbackArchive,
  getPhotoArchive,
  getReportArchive,
  keysToSign,
  listArchiveOptions,
  type ArchiveFilter,
  type PhotoKind,
} from "@/server/archive/queries";
import { createSignedUrls } from "@/server/media/storage";
import {
  KIND_CLASS,
  KIND_LABEL,
  KindBarChart,
  KindLegend,
  WeeklyColumns,
} from "@/components/admin/archive/charts";
import styles from "@/components/admin/admin-table.module.css";
import a from "@/components/admin/archive/archive.module.css";

// 관리자 보관함: 강사가 올린 사진, 승인한 주간 피드백, 보낸 리포트를 한곳에서 본다 (읽기 전용)
type Params = {
  tab?: string;
  group?: string;
  teacher?: string;
  class?: string;
  weeks?: string;
  kinds?: string;
};

const TABS = [
  { key: "photos", label: "사진" },
  { key: "feedback", label: "주간 피드백" },
  { key: "reports", label: "보낸 리포트" },
] as const;

const WEEK_OPTIONS = [
  { value: "4", label: "최근 4주" },
  { value: "8", label: "최근 8주" },
  { value: "12", label: "최근 12주" },
  { value: "0", label: "전체" },
];

const STAGE_LABEL: Record<string, string> = {
  draft: "초고",
  marked: "첨삭",
  final: "고쳐 쓴 글",
};

const UUID = /^[0-9a-f-]{36}$/i;

function href(current: Params, change: Partial<Params>) {
  const next = { ...current, ...change };
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(next)) if (v) q.set(k, v);
  const s = q.toString();
  return `/admin/archive${s ? `?${s}` : ""}`;
}

function dateText(d: string | Date | null) {
  if (!d) return "";
  const s = typeof d === "string" ? d : d.toISOString();
  const [y, m, day] = s.slice(0, 10).split("-");
  return `${y}.${Number(m)}.${Number(day)}`;
}

export default async function AdminArchivePage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const params = await searchParams;
  const tab = TABS.some((t) => t.key === params.tab) ? params.tab! : "photos";
  const group = params.group === "class" ? "class" : "teacher";
  const weeks = WEEK_OPTIONS.some((w) => w.value === params.weeks)
    ? Number(params.weeks)
    : 4;
  const kinds = (params.kinds ?? "")
    .split(",")
    .filter((k): k is PhotoKind =>
      (PHOTO_KINDS as readonly string[]).includes(k),
    );
  const activeKinds = kinds.length > 0 ? kinds : [...PHOTO_KINDS];
  const filter: ArchiveFilter = {
    teacherId:
      params.teacher && UUID.test(params.teacher) ? params.teacher : undefined,
    classId: params.class && UUID.test(params.class) ? params.class : undefined,
    weeks,
  };
  const options = await listArchiveOptions(scope);

  return (
    <section className={a.root}>
      <h1 className={styles.title}>보관함</h1>
      <p className={a.panelNote}>
        강사들이 올린 사진, 승인한 주간 피드백, 학부모에게 보낸 리포트를 모아
        봅니다. 여기서는 보기만 하고 바꾸지 않습니다.
      </p>

      <nav className={a.tabs} aria-label="보관함 종류">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={href(params, { tab: t.key })}
            className={tab === t.key ? a.tabOn : a.tab}
            aria-current={tab === t.key ? "page" : undefined}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <form className={a.filters} action="/admin/archive">
        <input type="hidden" name="tab" value={tab} />
        {tab === "photos" ? (
          <input type="hidden" name="group" value={group} />
        ) : null}
        {params.kinds ? (
          <input type="hidden" name="kinds" value={params.kinds} />
        ) : null}
        <label className={styles.label}>
          강사
          <select
            name="teacher"
            defaultValue={filter.teacherId ?? ""}
            className={styles.input}
          >
            <option value="">전체</option>
            {options.teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.label}>
          반
          <select
            name="class"
            defaultValue={filter.classId ?? ""}
            className={styles.input}
          >
            <option value="">전체</option>
            {options.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.active ? "" : " (숨김)"}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.label}>
          기간
          <select
            name="weeks"
            defaultValue={String(weeks)}
            className={styles.input}
          >
            {WEEK_OPTIONS.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={styles.button}>
          보기
        </button>
      </form>

      {tab === "photos" ? (
        <PhotosTab
          scope={scope}
          filter={filter}
          group={group}
          kinds={kinds}
          activeKinds={activeKinds}
          params={params}
        />
      ) : tab === "feedback" ? (
        <FeedbackTab scope={scope} filter={filter} />
      ) : (
        <ReportsTab scope={scope} filter={filter} />
      )}
    </section>
  );
}

type Scope = Awaited<ReturnType<typeof scopeFor>>;

async function PhotosTab({
  scope,
  filter,
  group,
  kinds,
  activeKinds,
  params,
}: {
  scope: Scope;
  filter: ArchiveFilter;
  group: "teacher" | "class";
  kinds: PhotoKind[];
  activeKinds: PhotoKind[];
  params: Params;
}) {
  const data = await getPhotoArchive(scope, { ...filter, group, kinds });
  const urls = await createSignedUrls(keysToSign(data.groups));
  const totalWeekly = data.axis.map((_, i) =>
    data.groups.reduce((s, g) => s + g.weekly[i]!, 0),
  );
  const groupWord = group === "teacher" ? "강사" : "반";

  function kindHref(k: PhotoKind) {
    const on = new Set(kinds.length > 0 ? kinds : PHOTO_KINDS);
    if (on.has(k)) on.delete(k);
    else on.add(k);
    const list = PHOTO_KINDS.filter((x) => on.has(x));
    return href(params, {
      kinds:
        list.length === 0 || list.length === PHOTO_KINDS.length
          ? ""
          : list.join(","),
    });
  }

  return (
    <>
      <div className={a.toggles}>
        <span className={a.toggleLabel}>묶기</span>
        <Link
          href={href(params, { group: "teacher" })}
          className={group === "teacher" ? a.chipOn : a.chip}
          aria-pressed={group === "teacher"}
        >
          강사별
        </Link>
        <Link
          href={href(params, { group: "class" })}
          className={group === "class" ? a.chipOn : a.chip}
          aria-pressed={group === "class"}
        >
          반별
        </Link>
        <span className={a.toggleLabel} style={{ marginLeft: 12 }}>
          종류
        </span>
        {PHOTO_KINDS.map((k) => {
          const on = activeKinds.includes(k);
          return (
            <Link
              key={k}
              href={kindHref(k)}
              className={`${a.chip} ${on ? "" : a.chipOff}`}
              aria-pressed={on}
            >
              <span className={`${a.swatch} ${KIND_CLASS[k]}`} />
              {KIND_LABEL[k]}
            </Link>
          );
        })}
      </div>

      <div className={a.panel}>
        <div className={a.stats}>
          <span>
            <b>{data.total}</b>장
          </span>
          {activeKinds.map((k) => (
            <span key={k}>
              {KIND_LABEL[k]} {data.totals[k]}
            </span>
          ))}
          <span>
            {groupWord} {data.groups.length}
            {group === "teacher" ? "명" : "개"}
          </span>
        </div>
        {data.truncated ? (
          <p className={a.panelNote}>
            사진이 많아 최근 2,000장만 셌습니다. 기간이나 강사, 반으로 좁혀
            보세요.
          </p>
        ) : null}
        {data.groups.length === 0 ? (
          <p className={a.panelNote}>이 조건에 맞는 사진이 없습니다.</p>
        ) : (
          <>
            <h2 className={a.panelTitle}>{groupWord}별 사진 수</h2>
            <KindLegend kinds={activeKinds} />
            <KindBarChart rows={data.groups} kinds={activeKinds} />
            <h2 className={a.panelTitle} style={{ marginTop: 20 }}>
              주별 사진 수 (수업 날짜 기준)
            </h2>
            <WeeklyColumns axis={data.axis} values={totalWeekly} label="전체" />
          </>
        )}
      </div>

      {data.groups.map((g, gi) => (
        <details key={g.key} className={a.group} open={gi === 0}>
          <summary className={a.groupHead}>
            <span className={a.groupName}>{g.label}</span>
            <span className={a.groupCounts}>
              <span>
                <b>{g.total}</b>장
              </span>
              {activeKinds
                .filter((k) => g.byKind[k] > 0)
                .map((k) => (
                  <span key={k}>
                    <span className={`${a.swatch} ${KIND_CLASS[k]}`} />
                    {KIND_LABEL[k]} {g.byKind[k]}
                  </span>
                ))}
            </span>
            <WeeklyColumns
              axis={data.axis}
              values={g.weekly}
              label={g.label}
              compact
            />
          </summary>
          <div className={a.groupBody}>
            <div className={a.photoGrid}>
              {g.photos.map((p) => {
                const thumb = urls[p.thumbKey];
                const display = urls[p.displayKey];
                return (
                  <a
                    key={p.id}
                    href={display ?? "#"}
                    target="_blank"
                    rel="noreferrer"
                    className={a.photo}
                  >
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt="" loading="lazy" />
                    ) : null}
                    <span className={a.photoCap}>
                      {p.studentName ?? "반 전체"}{" "}
                      {p.stage ? STAGE_LABEL[p.stage] : KIND_LABEL[p.kind]}
                      <small>
                        {dateText(p.date)}{" "}
                        {group === "teacher"
                          ? p.className
                          : (p.teacherName ?? "")}
                      </small>
                    </span>
                  </a>
                );
              })}
            </div>
            {g.total > g.photos.length ? (
              <p className={a.more}>
                최근 {g.photos.length}장만 보입니다.{" "}
                <Link
                  href={href(
                    params,
                    group === "teacher" ? { teacher: g.key } : { class: g.key },
                  )}
                >
                  {g.label}만 보기
                </Link>
              </p>
            ) : null}
          </div>
        </details>
      ))}
    </>
  );
}

async function FeedbackTab({
  scope,
  filter,
}: {
  scope: Scope;
  filter: ArchiveFilter;
}) {
  const rows = await getFeedbackArchive(scope, filter);
  if (rows.length === 0) {
    return (
      <p className={a.panelNote}>이 조건에 맞는 승인된 피드백이 없습니다.</p>
    );
  }
  const byClass = new Map<string, typeof rows>();
  for (const r of rows) {
    const list = byClass.get(r.className) ?? [];
    list.push(r);
    byClass.set(r.className, list);
  }
  return (
    <>
      <p className={a.panelNote}>
        학부모에게 나간(승인된) 주간 피드백 {rows.length}건입니다. 최근
        500건까지 보입니다.
      </p>
      {[...byClass.entries()].map(([className, list], i) => (
        <details key={className} className={a.group} open={i === 0}>
          <summary className={a.groupHead}>
            <span className={a.groupName}>{className}</span>
            <span className={a.groupCounts}>{list.length}건</span>
          </summary>
          <div className={a.groupBody}>
            {list.map((r) => (
              <div key={r.id} className={a.feedback}>
                <div className={a.feedbackMeta}>
                  {dateText(r.date)} 수업, {r.studentName}, 작성{" "}
                  {r.teacherName ?? "삭제된 직원"}, 승인{" "}
                  {dateText(r.approvedAt)}
                </div>
                {r.strength ? (
                  <p className={a.feedbackPart}>
                    <b>잘한 점</b>
                    {r.strength}
                  </p>
                ) : null}
                {r.improve ? (
                  <p className={a.feedbackPart}>
                    <b>보완할 점</b>
                    {r.improve}
                  </p>
                ) : null}
                {r.comment ? (
                  <p className={a.feedbackPart}>
                    <b>코멘트</b>
                    {r.comment}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </details>
      ))}
    </>
  );
}

async function ReportsTab({
  scope,
  filter,
}: {
  scope: Scope;
  filter: ArchiveFilter;
}) {
  const rows = await getReportArchive(scope, filter);
  if (rows.length === 0) {
    return (
      <p className={a.panelNote}>이 조건에 맞는 보낸 리포트가 없습니다.</p>
    );
  }
  const opened = rows.filter((r) => (r.viewCount ?? 0) > 0).length;
  return (
    <>
      <div className={a.panel}>
        <div className={a.stats}>
          <span>
            <b>{rows.length}</b>건 보냄
          </span>
          <span>
            <b>{opened}</b>건 열람
          </span>
          <span>
            <b>{rows.length ? Math.round((opened / rows.length) * 100) : 0}</b>%
            열람
          </span>
        </div>
      </div>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>보낸 날</th>
              <th>학생</th>
              <th>반, 수업일</th>
              <th>종류</th>
              <th>보낸 강사</th>
              <th>상태</th>
              <th>마지막 열람</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const revoked = Boolean(r.revokedAt);
              const expired = r.expired;
              const views = r.viewCount ?? 0;
              return (
                <tr key={r.id}>
                  <td>{dateText(r.createdAt)}</td>
                  <td>{r.studentName}</td>
                  <td>
                    {r.className ?? ""}
                    {r.weekDate ? ` ${dateText(r.weekDate)}` : ""}
                  </td>
                  <td>{r.targetType === "monthly" ? "월간" : "주간"}</td>
                  <td>{r.teacherName ?? "삭제된 직원"}</td>
                  <td>
                    <span
                      className={`${a.status} ${views > 0 && !revoked ? a.statusOk : a.statusMuted}`}
                    >
                      {revoked
                        ? "취소됨"
                        : expired
                          ? `만료 (열람 ${views}회)`
                          : views > 0
                            ? `열람 ${views}회`
                            : "아직 안 열림"}
                    </span>
                  </td>
                  <td>{r.lastViewedAt ? dateText(r.lastViewedAt) : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
