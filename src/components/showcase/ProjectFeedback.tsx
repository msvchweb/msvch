"use client";
import { useEffect, useRef, useState } from "react";
import {
  REACTIONS,
  type CommentPage,
  type PublicComment,
  type ReactionKind,
  type ReactionSummary,
} from "../../../shared/showcase/protocol";
import { showcaseRequest, ShowcaseApiError } from "@/lib/showcase/client";
import { GuestNameForm, useGuest } from "./GuestNameForm";
import styles from "./showcase.module.css";
const blank = (): ReactionSummary => ({
  counts: { applause: 0, heart: 0, idea: 0, rocket: 0 },
  selected: [],
});
export function ProjectFeedback({
  slug,
  scrollableComments = false,
}: {
  slug: string;
  scrollableComments?: boolean;
}) {
  const { guest } = useGuest();
  const [page, setPage] = useState<CommentPage>({
    items: [],
    nextCursor: null,
  });
  const [reactions, setReactions] = useState<ReactionSummary>(blank);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const request = useRef<{ id: string; body: string } | null>(null);
  const generation = useRef(0);
  const pending = useRef(new Set<ReactionKind>());
  const desired = useRef(new Set<ReactionKind>());
  const committed = useRef(new Set<ReactionKind>());
  const uncertain = useRef(new Set<ReactionKind>());
  const base = `/api/showcase/projects/${encodeURIComponent(slug)}`;
  useEffect(() => {
    const current = ++generation.current;
    const controller = new AbortController();
    Promise.all([
      showcaseRequest<CommentPage>(`${base}/comments`, {
        signal: controller.signal,
      }),
      showcaseRequest<ReactionSummary>(`${base}/reactions`, {
        signal: controller.signal,
      }),
    ])
      .then(([comments, value]) => {
        if (generation.current !== current) return;
        setPage(comments);
        setReactions(value);
        desired.current = new Set(value.selected);
        committed.current = new Set(value.selected);
        setLoaded(true);
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(
            error instanceof Error
              ? error.message
              : "댓글을 불러오지 못했습니다.",
          );
      });
    return () => {
      generation.current = current + 1;
      controller.abort();
    };
  }, [base, guest]);
  async function refresh(append = false) {
    const current = generation.current;
    try {
      const next = await showcaseRequest<CommentPage>(
        `${base}/comments${append && page.nextCursor ? `?cursor=${encodeURIComponent(page.nextCursor)}` : ""}`,
      );
      if (current === generation.current)
        setPage((previous) => ({
          ...next,
          items: append
            ? [
                ...previous.items,
                ...next.items.filter(
                  (item) => !previous.items.some((old) => old.id === item.id),
                ),
              ]
            : next.items,
        }));
    } catch (error) {
      setError(error instanceof Error ? error.message : "다시 시도해 주세요.");
    }
  }
  async function submit() {
    if (
      !guest ||
      busy ||
      !draft.trim() ||
      Array.from(draft.trim()).length > 300
    )
      return;
    const current = generation.current,
      body = draft.trim();
    if (request.current?.body !== body)
      request.current = { id: crypto.randomUUID(), body };
    const id = request.current.id;
    setBusy(true);
    setError("");
    try {
      const saved = await showcaseRequest<PublicComment>(`${base}/comments`, {
        method: "POST",
        body: { clientRequestId: id, body },
      });
      if (current !== generation.current) return;
      setPage((previous) => ({
        ...previous,
        items: [
          saved,
          ...previous.items.filter((item) => item.id !== saved.id),
        ],
      }));
      setDraft((previous) => (previous.trim() === body ? "" : previous));
      request.current = null;
    } catch (error) {
      if (current === generation.current)
        setError(
          error instanceof Error
            ? error.message
            : "댓글 전송을 확인하지 못했습니다. 다시 시도해 주세요.",
        );
    } finally {
      if (current === generation.current) setBusy(false);
    }
  }
  async function react(kind: ReactionKind) {
    if (!guest || !loaded) return;
    if (desired.current.has(kind)) desired.current.delete(kind);
    else desired.current.add(kind);
    setReactions((previous) => ({
      ...previous,
      selected: [...desired.current],
    }));
    if (pending.current.has(kind)) return;
    pending.current.add(kind);
    const current = generation.current;
    setError("");
    try {
      let retries = 0;
      while (
        uncertain.current.has(kind) ||
        desired.current.has(kind) !== committed.current.has(kind)
      ) {
        const active = desired.current.has(kind);
        let response: ReactionSummary;
        try {
          response = await showcaseRequest<ReactionSummary>(
            `${base}/reactions/${kind}`,
            { method: "PUT", body: { active } },
          );
        } catch (error) {
          if (current !== generation.current) return;
          // A failed response does not prove the write failed. Reassert the latest intent once.
          uncertain.current.add(kind);
          if (
            retries++ === 0 &&
            !(error instanceof ShowcaseApiError && error.status < 500)
          )
            continue;
          throw error;
        }
        if (current !== generation.current) return;
        uncertain.current.delete(kind);
        if (active) committed.current.add(kind);
        else committed.current.delete(kind);
        setReactions((previous) => ({
          counts: { ...previous.counts, [kind]: response.counts[kind] },
          selected: [...desired.current],
        }));
      }
    } catch (error) {
      if (current === generation.current) {
        setError(
          `반응 저장을 확인하지 못했습니다. 연결을 확인한 뒤 다시 선택해 주세요.${error instanceof ShowcaseApiError ? ` ${error.message}` : ""}`,
        );
      }
    } finally {
      pending.current.delete(kind);
    }
  }
  return (
    <section className={styles.feedback} aria-label="작품 응원과 댓글">
      <h3>작은 응원이 큰 시작이 돼요</h3>
      <div className={styles.reactions}>
        {(Object.keys(REACTIONS) as ReactionKind[]).map((kind) => (
          <button
            key={kind}
            type="button"
            className={styles.reaction}
            aria-label={`${{ applause: "박수", heart: "하트", idea: "아이디어", rocket: "로켓" }[kind]} ${reactions.counts[kind]}`}
            aria-pressed={reactions.selected.includes(kind)}
            disabled={!guest || !loaded}
            onClick={() => void react(kind)}
          >
            {REACTIONS[kind]}
            <span>{reactions.counts[kind]}</span>
          </button>
        ))}
      </div>
      {!guest ? (
        <GuestNameForm />
      ) : (
        <form
          className={styles.commentForm}
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label htmlFor={`comment-${slug}`} className={styles.smallNotice}>
            {guest.nickname}님의 응원 한마디
          </label>
          <textarea
            id={`comment-${slug}`}
            aria-label="작품에 남길 댓글"
            rows={3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="어떤 점이 인상 깊었나요?"
          />
          <div>
            <span>
              {Array.from(draft).length}/300 · 댓글은 발표회 후에도 남아요
            </span>
            <button
              className={styles.primary}
              disabled={
                busy || !draft.trim() || Array.from(draft.trim()).length > 300
              }
            >
              {busy ? "저장 중…" : "댓글 남기기"}
            </button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div
        className={styles.commentList}
        role={scrollableComments ? "region" : undefined}
        aria-label={scrollableComments ? "방명록 댓글 목록" : undefined}
        tabIndex={scrollableComments ? 0 : undefined}
      >
        {page.items.map((item) => (
          <article className={styles.comment} key={item.id}>
            <div>
              <strong>{item.nickname}</strong>
              <time dateTime={new Date(item.createdAt).toISOString()}>
                {new Date(item.createdAt).toLocaleDateString("ko-KR")}
              </time>
            </div>
            <p>{item.body}</p>
          </article>
        ))}
        {loaded && page.items.length === 0 && (
          <p className={styles.smallNotice}>첫 번째 응원을 남겨 주세요.</p>
        )}
      </div>
      <div className={styles.feedbackTools}>
        <button className={styles.secondary} onClick={() => void refresh()}>
          댓글 새로고침
        </button>
        {page.nextCursor && (
          <button
            className={styles.secondary}
            onClick={() => void refresh(true)}
          >
            댓글 더 보기
          </button>
        )}
      </div>
    </section>
  );
}
