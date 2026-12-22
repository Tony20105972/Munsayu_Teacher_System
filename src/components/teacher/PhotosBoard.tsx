"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  archivePhotoAction,
  deletePhotosAction,
  finalizeUploadAction,
  hidePhotosAction,
  requestUploadTargetsAction,
} from "@/app/(teacher)/t/photos/actions";
import { resizeForUpload } from "./resize-for-upload";
import { ScanCamera } from "./scan/ScanCamera";
import { ScanReview } from "./scan/ScanReview";
import { pagesFromFile, releasePages, type ScanPage } from "./scan/scan-image";
import { useSaveStatus } from "./SaveStatusProvider";
import styles from "./photos-screen.module.css";

type Kind = "correction" | "worksheet" | "board" | "other";
type Stage = "draft" | "marked" | "final";

export type PhotosBoardData = {
  classId: string;
  weekId: string;
  students: { id: string; name: string }[];
  assignmentOptions: { id: string; title: string }[];
  recent: {
    id: string;
    kind: Kind;
    stage: Stage | null;
    studentName: string;
    thumbUrl: string | null;
    displayUrl: string | null;
  }[];
  matrix: {
    studentId: string;
    name: string;
    attendance: "present" | "late" | "absent" | null;
    stages: Stage[];
  }[];
};

const KIND_OPTIONS: { value: Kind; label: string }[] = [
  { value: "correction", label: "첨삭본" },
  { value: "worksheet", label: "활동지" },
  { value: "board", label: "판서" },
  { value: "other", label: "기타" },
];

const STAGE_OPTIONS: { value: Stage; label: string }[] = [
  { value: "draft", label: "1 초고" },
  { value: "marked", label: "2 첨삭" },
  { value: "final", label: "3 고쳐 쓴 글" },
];

const STAGE_LABEL: Record<Stage, string> = {
  draft: "초고",
  marked: "첨삭",
  final: "고쳐 쓴 글",
};

const KIND_LABEL: Record<Kind, string> = {
  correction: "첨삭본",
  worksheet: "활동지",
  board: "판서",
  other: "기타",
};

export function PhotosBoard({ board }: { board: PhotosBoardData }) {
  const router = useRouter();
  const { run } = useSaveStatus();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [kind, setKind] = useState<Kind>("correction");
  const [stage, setStage] = useState<Stage>("marked");
  const [studentId, setStudentId] = useState<string>(
    board.students[0]?.id ?? "",
  );
  const [assignmentId, setAssignmentId] = useState<string>("");
  const [correctionNotes, setCorrectionNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState<{
    id: string;
    src: string;
    caption: string;
  } | null>(null);
  // 첨삭본, 활동지 스캔: 카메라(자동 테두리, 자동 촬영) → 확인(모서리 고치기) → 올리기
  const [scanMode, setScanMode] = useState<"camera" | "review" | null>(null);
  const [scanPages, setScanPages] = useState<ScanPage[]>([]);
  const [preparing, setPreparing] = useState(false);
  const isDocument = kind === "correction" || kind === "worksheet";

  // 방금 올린 사진 고르기: 여러 장 숨기기, 완전 삭제
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);

  function togglePick(id: string) {
    setPicked((cur) =>
      cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id],
    );
  }

  function stopPicking() {
    setPicking(false);
    setPicked([]);
  }

  function handleBulk(kind: "hide" | "delete", ids: string[]) {
    if (ids.length === 0) return;
    if (
      kind === "delete" &&
      !window.confirm(
        `사진 ${ids.length}장을 완전히 지웁니다. 리포트에 넣은 사진도 빠지고 되돌릴 수 없습니다. 지울까요?`,
      )
    ) {
      return;
    }
    setZoomed(null);
    run(async () => {
      try {
        await (kind === "hide" ? hidePhotosAction : deletePhotosAction)(ids);
      } catch (err) {
        window.alert(
          err instanceof Error ? err.message : "사진을 정리하지 못했습니다",
        );
        throw err;
      }
      stopPicking();
      router.refresh();
    });
  }

  function changeKind(next: Kind) {
    setKind(next);
    if (next !== "correction") {
      setStudentId("");
    } else if (!studentId) {
      setStudentId(board.students[0]?.id ?? "");
    }
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) {
      return;
    }
    const list = [...files];
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (!isDocument) {
      uploadBlobs(list, true);
      return;
    }
    // 종이 사진은 테두리를 찾아 펴고, 올리기 전에 확인 화면을 보여 준다
    setErrorText(null);
    setPreparing(true);
    try {
      const pages: ScanPage[] = [];
      for (const file of list) {
        try {
          pages.push(...(await pagesFromFile(file)));
        } catch {
          // 브라우저가 못 읽는 사진(일부 HEIC)은 자르지 않고 그대로 올린다
          uploadBlobs([file], true);
        }
      }
      if (pages.length > 0) {
        setScanPages((cur) => [...cur, ...pages]);
        setScanMode("review");
      }
    } finally {
      setPreparing(false);
    }
  }

  function closeScan() {
    releasePages(scanPages);
    setScanPages([]);
    setScanMode(null);
  }

  function uploadScanned(pages: ScanPage[]) {
    const blobs = pages.map((p) => p.result);
    releasePages(pages);
    setScanPages([]);
    setScanMode(null);
    uploadBlobs(blobs, false);
  }

  // resize: 고른 원본 사진이면 줄여서 올린다. 스캔한 장은 이미 줄여서 펴 둔 JPEG
  function uploadBlobs(list: Blob[], resize: boolean) {
    setMessage(null);
    setErrorText(null);
    setUploading(true);
    const notes = correctionNotes
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    run(async () => {
      try {
        for (const file of list) {
          const body =
            resize && file instanceof File ? await resizeForUpload(file) : file;
          const [target] = await requestUploadTargetsAction(board.weekId, 1);
          if (!target) {
            throw new Error("업로드 주소를 만들지 못했습니다");
          }
          const put = await fetch(target.url, {
            method: "PUT",
            body,
            headers: { "Content-Type": "image/jpeg" },
          });
          if (!put.ok) {
            throw new Error("사진을 올리지 못했습니다");
          }
          await finalizeUploadAction({
            key: target.key,
            classWeekId: board.weekId,
            studentId: studentId || undefined,
            kind,
            stage: kind === "correction" ? stage : undefined,
            assignmentId: assignmentId || undefined,
            correctionNotes: kind === "correction" ? notes : undefined,
          });
        }
        setMessage(`사진 ${list.length}장을 올렸습니다`);
        router.refresh();
      } catch (err) {
        setErrorText(
          err instanceof Error ? err.message : "사진을 올리지 못했습니다",
        );
        throw err;
      } finally {
        setUploading(false);
      }
    });
  }

  async function handleArchive(assetId: string) {
    setZoomed(null);
    run(async () => {
      await archivePhotoAction(assetId);
      router.refresh();
    });
  }

  return (
    <div>
      <div className={styles.grid2}>
        <div className={styles.card}>
          <h2 className={styles.cardHead}>사진 올리기</h2>

          <label className={styles.label}>자료 종류</label>
          <div className={styles.seg}>
            {KIND_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={
                  kind === opt.value
                    ? `${styles.segBtn} ${styles.segOn}`
                    : styles.segBtn
                }
                onClick={() => changeKind(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {kind === "correction" ? (
            <>
              <label className={styles.label}>첨삭본 단계</label>
              <div className={styles.seg}>
                {STAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={
                      stage === opt.value
                        ? `${styles.segBtn} ${styles.segOn}`
                        : styles.segBtn
                    }
                    onClick={() => setStage(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          ) : null}

          <div className={styles.grid2} style={{ marginTop: 10 }}>
            <div>
              <label className={styles.label} htmlFor="photo-student">
                학생 (반 전체 자료는 비워 두기)
              </label>
              <select
                id="photo-student"
                className={styles.select}
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
              >
                <option value="">반 전체 자료</option>
                {board.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={styles.label} htmlFor="photo-assignment">
                과제
              </label>
              <select
                id="photo-assignment"
                className={styles.select}
                value={assignmentId}
                onChange={(e) => setAssignmentId(e.target.value)}
              >
                <option value="">없음</option>
                {board.assignmentOptions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {kind === "correction" ? (
            <div style={{ marginTop: 10 }}>
              <label className={styles.label} htmlFor="photo-correction-notes">
                첨삭 원문 (한 줄에 하나씩, 리포트에 번호로 들어갑니다)
              </label>
              <textarea
                id="photo-correction-notes"
                className={styles.textarea}
                rows={3}
                value={correctionNotes}
                onChange={(e) => setCorrectionNotes(e.target.value)}
                placeholder={
                  "예) '그러나'로 문장을 시작하지 않기\n주제문을 글 앞에 쓰기"
                }
              />
            </div>
          ) : null}

          <div className={styles.drop}>
            <div className={styles.dropBig}>사진을 여기로 끌어오거나</div>
            <div className={styles.dropRow}>
              {isDocument ? (
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnPrimary}`}
                  disabled={uploading || preparing}
                  onClick={() => setScanMode("camera")}
                >
                  스캔으로 찍기
                </button>
              ) : null}
              <label
                className={
                  isDocument ? styles.btn : `${styles.btn} ${styles.btnPrimary}`
                }
              >
                카메라로 찍기
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  hidden
                  disabled={uploading}
                  onChange={(e) => handleFiles(e.target.files)}
                />
              </label>
              <label className={styles.btn}>
                파일 선택 (여러 장)
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  disabled={uploading}
                  onChange={(e) => handleFiles(e.target.files)}
                />
              </label>
            </div>
            <p className={styles.muted} style={{ marginTop: 10 }}>
              {isDocument
                ? "스캔은 종이 테두리를 찾아 반듯하게 펴고, 손이 멈추면 자동으로 찍습니다. 찍은 사진도 올리기 전에 모서리를 고칠 수 있습니다."
                : "자동으로 바로 세우고 용량을 줄입니다."}{" "}
              원본 사진은 비공개로 보관됩니다.
            </p>
          </div>

          {uploading || preparing ? (
            <p className={styles.muted} style={{ marginTop: 8 }}>
              {preparing ? "사진을 펴는 중..." : "올리는 중..."}
            </p>
          ) : errorText ? (
            <p className={styles.errorText} style={{ marginTop: 8 }}>
              {errorText}
            </p>
          ) : message ? (
            <p className={styles.success} style={{ marginTop: 8 }}>
              {message}
            </p>
          ) : null}

          <div className={styles.warnbox}>
            학생 얼굴, 이름표, 다른 학생의 글이 찍히지 않게 해 주세요. 리포트
            링크로 학부모에게 보입니다.
          </div>

          <div className={styles.disabledRow}>
            <label>
              <input type="checkbox" disabled /> 사진 속 손글씨를 글자로 읽기
            </label>
            <span className={styles.pillNone}>준비 중</span>
          </div>
        </div>

        <div className={styles.card}>
          <h2 className={styles.cardHead}>
            방금 올린 사진{" "}
            <span className={styles.muted}>{board.recent.length}장</span>
            {board.recent.length > 0 && (
              <button
                type="button"
                className={styles.btn}
                style={{ marginLeft: "auto" }}
                onClick={() => (picking ? stopPicking() : setPicking(true))}
              >
                {picking ? "고르기 끝" : "여러 장 고르기"}
              </button>
            )}
          </h2>
          {picking && (
            <div
              className={styles.dropRow}
              style={{ justifyContent: "flex-start", marginBottom: 10 }}
            >
              <button
                type="button"
                className={styles.btn}
                disabled={picked.length === 0}
                onClick={() => handleBulk("hide", picked)}
              >
                선택 숨기기 ({picked.length})
              </button>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnDanger}`}
                disabled={picked.length === 0}
                onClick={() => handleBulk("delete", picked)}
              >
                선택 영구 삭제 ({picked.length})
              </button>
            </div>
          )}
          {board.recent.length === 0 ? (
            <p className={styles.muted}>아직 올린 사진이 없습니다</p>
          ) : (
            <div className={styles.phGrid}>
              {board.recent.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={
                    picked.includes(r.id)
                      ? `${styles.ph} ${styles.phPicked}`
                      : styles.ph
                  }
                  aria-pressed={picking ? picked.includes(r.id) : undefined}
                  onClick={() =>
                    picking
                      ? togglePick(r.id)
                      : r.displayUrl &&
                        setZoomed({
                          id: r.id,
                          src: r.displayUrl,
                          caption: `${r.studentName} ${r.stage ? STAGE_LABEL[r.stage] : KIND_LABEL[r.kind]}`,
                        })
                  }
                >
                  <span className={styles.phTag}>{KIND_LABEL[r.kind]}</span>
                  {r.thumbUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.thumbUrl} alt="" />
                  ) : null}
                  <span className={styles.phCap}>
                    <b>{r.studentName}</b>
                    {r.stage ? STAGE_LABEL[r.stage] : ""}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className={styles.card}>
        <h2 className={styles.cardHead}>
          학생별 첨삭본 현황{" "}
          <span className={styles.muted}>이번 주 고쳐 쓰기 과제</span>
        </h2>
        {board.matrix.length === 0 ? (
          <p className={styles.muted}>담당 학생이 없습니다</p>
        ) : (
          <div className={styles.matrixWrap}>
            <table className={styles.matrix}>
              <thead>
                <tr>
                  <th>학생</th>
                  <th className={styles.center}>1 초고</th>
                  <th className={styles.center}>2 첨삭</th>
                  <th className={styles.center}>3 고쳐 쓴 글</th>
                  <th>상태</th>
                </tr>
              </thead>
              <tbody>
                {board.matrix.map((row) => (
                  <tr key={row.studentId}>
                    <td>
                      <b>{row.name}</b>
                    </td>
                    {(["draft", "marked", "final"] as const).map((s) => (
                      <td key={s} className={styles.center}>
                        {row.stages.includes(s) ? (
                          <span className={styles.okDot}>✓</span>
                        ) : (
                          <span className={styles.noDot} />
                        )}
                      </td>
                    ))}
                    <td>
                      {row.attendance === "absent" ? (
                        <span className={styles.pillNone}>결석</span>
                      ) : row.stages.length === 3 ? (
                        <span className={styles.pillOk}>완료</span>
                      ) : (
                        <span className={styles.pillWait}>
                          {3 - row.stages.length}장 남음
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {scanMode === "camera" ? (
        <ScanCamera
          onCancel={() => setScanMode(scanPages.length > 0 ? "review" : null)}
          onDone={(pages) => {
            setScanPages((cur) => [...cur, ...pages]);
            setScanMode("review");
          }}
        />
      ) : null}
      {scanMode === "review" ? (
        <ScanReview
          pages={scanPages}
          onChange={setScanPages}
          onCancel={closeScan}
          onMore={() => setScanMode("camera")}
          onUpload={uploadScanned}
        />
      ) : null}
      {zoomed ? (
        <div className={styles.modalVeil} onClick={() => setZoomed(null)}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHead}>
              <b>{zoomed.caption}</b>
              <div className={styles.dropRow}>
                <button
                  type="button"
                  className={styles.btn}
                  onClick={() => handleArchive(zoomed.id)}
                >
                  보관(목록에서 숨기기)
                </button>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnDanger}`}
                  onClick={() => handleBulk("delete", [zoomed.id])}
                >
                  영구 삭제
                </button>
                <button
                  type="button"
                  className={styles.btn}
                  onClick={() => setZoomed(null)}
                >
                  닫기
                </button>
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={zoomed.src} alt="" className={styles.modalImg} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
