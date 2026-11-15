"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { uploadToR2 } from "@/lib/r2/upload-client";
import { showcaseRequest } from "@/lib/showcase/client";
import type {
  ModerationInput,
  ProjectDetail,
  ProjectInput,
  PublicComment,
  CommentPage,
  RoomStatus,
  ShowcaseSettings,
} from "../../../shared/showcase/protocol";
import styles from "./showcase.module.css";
const emptyProject = (boothNumber = 1): ProjectInput => ({
  slug: "",
  boothNumber,
  title: "",
  authorName: "",
  summary: "",
  description: "",
  appUrl: "",
  thumbnailKey: "",
  presentationKey: "",
  presentationUrl: "",
  isPublished: false,
});
export function ShowcaseAdmin() {
  const [projects, setProjects] = useState<ProjectDetail[]>([]);
  const [draft, setDraft] = useState<ProjectInput>(emptyProject);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [comments, setComments] = useState<PublicComment[]>([]);
  const [commentCursor, setCommentCursor] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomStatus | null>(null);
  const [settings, setSettings] = useState<ShowcaseSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const reload = useCallback(async () => {
    try {
      const [works, feedback, state, config] = await Promise.all([
        showcaseRequest<ProjectDetail[]>("/api/admin/showcase/projects"),
        showcaseRequest<CommentPage>("/api/admin/showcase/comments"),
        showcaseRequest<RoomStatus>("/api/admin/showcase/room"),
        showcaseRequest<ShowcaseSettings>("/api/admin/showcase/settings"),
      ]);
      setProjects(works);
      setComments(feedback.items);
      setCommentCursor(feedback.nextCursor);
      setRoom(state);
      setSettings(config);
      setError("");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "전시 정보를 불러오지 못했습니다.",
      );
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  function select(project: ProjectDetail) {
    setSelectedId(project.id);
    setDraft({
      slug: project.slug,
      boothNumber: project.boothNumber,
      title: project.title,
      authorName: project.authorName,
      summary: project.summary,
      description: project.description,
      appUrl: project.appUrl,
      thumbnailKey: project.thumbnailKey,
      presentationKey: project.presentationKey,
      presentationUrl: project.presentationUrl,
      isPublished: project.isPublished,
    });
    setNotice("");
  }
  async function save() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const saved = await showcaseRequest<ProjectDetail>(
        `/api/admin/showcase/projects${selectedId ? `/${selectedId}` : ""}`,
        { method: selectedId ? "PATCH" : "POST", body: draft },
      );
      select(saved);
      await reload();
      setNotice("작품을 저장했습니다.");
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "작품을 저장하지 못했습니다.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function upload(file: File | undefined, kind: "image" | "pdf") {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const uploaded = await uploadToR2({
        file,
        prefix: kind === "image" ? "showcase-images" : "showcase-documents",
      });
      setDraft((previous) => ({
        ...previous,
        ...(kind === "image"
          ? { thumbnailKey: uploaded.key }
          : { presentationKey: uploaded.key, presentationUrl: "" }),
      }));
      setNotice("파일을 올렸습니다. 작품 저장을 눌러 반영해 주세요.");
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "파일을 올리지 못했습니다.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function moderate(input: ModerationInput) {
    setBusy(true);
    try {
      await showcaseRequest("/api/admin/showcase/moderation", {
        method: "POST",
        body: input,
      });
      if (input.action === "comment.hide" || input.action === "comment.restore")
        setComments((previous) =>
          previous.map((comment) =>
            comment.id === input.id
              ? { ...comment, isHidden: input.action === "comment.hide" }
              : comment,
          ),
        );
      else await reload();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "관리 요청이 실패했습니다.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function moreComments() {
    if (!commentCursor || busy) return;
    setBusy(true);
    try {
      const next = await showcaseRequest<CommentPage>(
        `/api/admin/showcase/comments?cursor=${encodeURIComponent(commentCursor)}`,
      );
      setComments((previous) => [
        ...previous,
        ...next.items.filter(
          (item) => !previous.some((comment) => comment.id === item.id),
        ),
      ]);
      setCommentCursor(next.nextCursor);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "댓글을 불러오지 못했습니다.",
      );
    } finally {
      setBusy(false);
    }
  }
  const field = (
    key:
      | "title"
      | "authorName"
      | "slug"
      | "summary"
      | "appUrl"
      | "presentationUrl",
    label: string,
    required = true,
  ) => (
    <label>
      {label}
      <input
        required={required}
        value={draft[key]}
        onChange={(e) =>
          setDraft((previous) => ({ ...previous, [key]: e.target.value }))
        }
      />
    </label>
  );
  return (
    <div className={styles.page}>
      <div className={styles.admin}>
        <div className={styles.sectionHead}>
          <div>
            <p className={styles.eyebrow}>EXHIBITION DESK</p>
            <h1 className={styles.detailTitle}>작은 전시회 관리</h1>
            <p>작품 공개와 관람객의 응원을 관리합니다.</p>
          </div>
          <Link
            className={styles.secondary}
            href="/ai-course/showcase"
            target="_blank"
          >
            전시장 열기 ↗
          </Link>
        </div>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className={styles.smallNotice} role="status">
            {notice}
          </p>
        )}
        <div className={styles.adminGrid}>
          <aside className={styles.adminList}>
            <button
              className={styles.primary}
              disabled={busy || projects.length >= 7}
              onClick={() => {
                setSelectedId(null);
                setDraft(
                  emptyProject(
                    Array.from({ length: 7 }, (_, i) => i + 1).find(
                      (n) => !projects.some((p) => p.boothNumber === n),
                    ) ?? 1,
                  ),
                );
                setNotice("");
              }}
            >
              + 새 작품
            </button>
            {projects.map((project) => (
              <button
                key={project.id}
                className={styles.secondary}
                aria-pressed={selectedId === project.id}
                onClick={() => select(project)}
              >
                {project.boothNumber}. {project.title} ·{" "}
                {project.isPublished ? "공개" : "비공개"}
              </button>
            ))}
            <p className={styles.smallNotice}>
              6~7개 부스에 작품을 배치할 수 있습니다. 제작자 이름은 전시에
              사용할 공개 이름만 입력해 주세요.
            </p>
          </aside>
          <form
            className={styles.adminForm}
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <h2>{selectedId ? "작품 수정" : "작품 등록"}</h2>
            <div className={styles.adminRow}>
              {field("title", "작품명")}
              {field("authorName", "제작자 공개 이름")}
            </div>
            <div className={styles.adminRow}>
              {field("slug", "작품 주소 (영문 소문자·숫자·하이픈)")}
              <label>
                부스 번호
                <select
                  value={draft.boothNumber}
                  onChange={(e) =>
                    setDraft((previous) => ({
                      ...previous,
                      boothNumber: Number(e.target.value),
                    }))
                  }
                >
                  {Array.from({ length: 7 }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1}번 부스
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {field("summary", "한 줄 소개")}
            <label>
              상세 설명
              <textarea
                value={draft.description}
                rows={6}
                required
                onChange={(e) =>
                  setDraft((previous) => ({
                    ...previous,
                    description: e.target.value,
                  }))
                }
              />
            </label>
            {field("appUrl", "웹앱 HTTPS 주소")}
            <label>
              작품 이미지 (JPG·PNG·WebP, 5MB 이하)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={busy}
                onChange={(e) => void upload(e.target.files?.[0], "image")}
              />
            </label>
            {draft.thumbnailKey && (
              <p className={styles.smallNotice}>
                대표 이미지 업로드됨{" "}
                <button
                  type="button"
                  onClick={() =>
                    setDraft((previous) => ({ ...previous, thumbnailKey: "" }))
                  }
                >
                  연결 해제
                </button>
              </p>
            )}
            <label>
              발표 PDF (20MB 이하)
              <input
                type="file"
                accept="application/pdf"
                disabled={busy}
                onChange={(e) => void upload(e.target.files?.[0], "pdf")}
              />
            </label>
            {draft.presentationKey && (
              <p className={styles.smallNotice}>
                발표 PDF 업로드됨{" "}
                <button
                  type="button"
                  onClick={() =>
                    setDraft((previous) => ({
                      ...previous,
                      presentationKey: "",
                    }))
                  }
                >
                  연결 해제
                </button>
              </p>
            )}
            {field("presentationUrl", "또는 발표자료 HTTPS 링크", false)}
            <label className={styles.adminChecks}>
              <input
                type="checkbox"
                checked={draft.isPublished}
                onChange={(e) =>
                  setDraft((previous) => ({
                    ...previous,
                    isPublished: e.target.checked,
                  }))
                }
              />
              작품을 공개합니다
            </label>
            <button className={styles.primary} disabled={busy}>
              {busy ? "처리 중…" : "작품 저장"}
            </button>
          </form>
        </div>
        <section className={styles.moderation}>
          <div className={styles.sectionHead}>
            <h2>전시장 운영</h2>
            <button
              className={styles.secondary}
              disabled={busy}
              onClick={() => void reload()}
            >
              현황 새로고침
            </button>
          </div>
          <label className={styles.adminChecks}>
            <input
              type="checkbox"
              disabled={busy || !settings}
              checked={settings?.realtimeEnabled ?? false}
              onChange={async (e) => {
                const realtimeEnabled = e.target.checked;
                setBusy(true);
                try {
                  setSettings(
                    await showcaseRequest<ShowcaseSettings>(
                      "/api/admin/showcase/settings",
                      { method: "PATCH", body: { realtimeEnabled } },
                    ),
                  );
                  await reload();
                } catch (error) {
                  setError(
                    error instanceof Error
                      ? error.message
                      : "운영 설정을 변경하지 못했습니다.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            />
            실시간 전시장 열기 (끄면 현재 연결도 종료됩니다)
          </label>
          <p className={styles.smallNotice}>
            작품 목록과 댓글은 실시간 공간을 닫아도 이용할 수 있습니다.
          </p>
          <h3>관람객 {room?.players.length ?? 0}명</h3>
          {room?.players.map((player) => (
            <div key={player.connectionId} className={styles.moderationItem}>
              <span>
                {player.nickname}
                {player.mutedUntil > Date.now() ? " · 음소거 중" : ""}
              </span>
              <button
                disabled={busy}
                onClick={() =>
                  void moderate({
                    action:
                      player.mutedUntil > Date.now()
                        ? "player.unmute"
                        : "player.mute",
                    id: player.id,
                  })
                }
              >
                {player.mutedUntil > Date.now() ? "음소거 해제" : "10분 음소거"}
              </button>
            </div>
          ))}
          <h3>최근 전체 채팅</h3>
          {room?.recentChat.map((message) => (
            <div key={message.id} className={styles.moderationItem}>
              <div>
                <strong>{message.nickname}</strong>
                <p>{message.body}</p>
              </div>
              <button
                disabled={busy}
                onClick={() =>
                  void moderate({ action: "chat.hide", id: message.id })
                }
              >
                숨기기
              </button>
            </div>
          ))}
        </section>
        <section className={styles.moderation}>
          <h2>작품 댓글</h2>
          {comments.map((comment) => (
            <div key={comment.id} className={styles.moderationItem}>
              <div>
                <small>
                  {projects.find((p) => p.id === comment.projectId)?.title ??
                    "작품"}{" "}
                  · {comment.nickname}
                </small>
                <p>{comment.body}</p>
                {comment.isHidden && <small>숨긴 댓글</small>}
              </div>
              <button
                disabled={busy}
                onClick={() =>
                  void moderate({
                    action: comment.isHidden
                      ? "comment.restore"
                      : "comment.hide",
                    id: comment.id,
                  })
                }
              >
                {comment.isHidden ? "복원" : "숨기기"}
              </button>
            </div>
          ))}
          {commentCursor && (
            <button
              className={styles.secondary}
              disabled={busy}
              onClick={() => void moreComments()}
            >
              이전 댓글 더 보기
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
