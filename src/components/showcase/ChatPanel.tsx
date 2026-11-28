"use client";
import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "../../../shared/showcase/protocol";
import styles from "./showcase.module.css";
export function ChatPanel({
  messages,
  connected,
  onSend,
  onSendAccepted,
  delivery,
}: {
  messages: ChatMessage[];
  connected: boolean;
  onSend(id: string, body: string): boolean;
  onSendAccepted?(): void;
  delivery: Record<string, "sent" | "failed">;
}) {
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<{ id: string; body: string } | null>(
    null,
  );
  const [notice, setNotice] = useState("");
  const [timedOut, setTimedOut] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const composing = useRef(false);
  const sent =
    pending &&
    (delivery[pending.id] === "sent" ||
      messages.some((m) => m.clientMessageId === pending.id));
  if (sent && pending) {
    if (draft.trim() === pending.body) setDraft("");
    setPending(null);
    setNotice("전송했습니다.");
  }
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setTimedOut(true), 10000);
    return () => clearTimeout(timer);
  }, [pending]);
  useEffect(() => {
    list.current?.scrollTo?.({ top: list.current.scrollHeight });
  }, [messages]);
  function send() {
    const body = draft.trim();
    if (!body || !connected || Array.from(body).length > 200) return;
    const id =
      pending?.body === body && !sent ? pending.id : crypto.randomUUID();
    if (onSend(id, body)) {
      setPending({ id, body });
      setTimedOut(false);
      setNotice("");
      onSendAccepted?.();
    } else setNotice("연결 상태를 확인한 뒤 다시 보내 주세요.");
  }
  const waiting = Boolean(
    pending &&
    !sent &&
    !timedOut &&
    delivery[pending.id] !== "failed" &&
    connected,
  );
  return (
    <section className={styles.chat} aria-label="전시장 전체 채팅">
      <div className={styles.chatHeading}>
        <span className={styles.statusDot} /> <h2>전시장 이야기</h2>
        <span>전체 공개</span>
      </div>
      <div
        ref={list}
        className={styles.chatMessages}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
      >
        <p className={styles.chatWelcome}>
          작품을 구경하며 인사를 나눠 보세요.
          <br />
          서로의 첫 도전을 응원해 주세요.
        </p>
        {messages.map((message) => (
          <div key={message.id} className={styles.chatMessage}>
            <div>
              <strong>{message.nickname}</strong>
              <time dateTime={new Date(message.createdAt).toISOString()}>
                {new Date(message.createdAt).toLocaleTimeString("ko-KR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </time>
            </div>
            <p>{message.body}</p>
          </div>
        ))}
      </div>
      <form
        className={styles.chatForm}
        onSubmit={(e) => {
          e.preventDefault();
          if (!composing.current && !waiting) send();
        }}
      >
        <label className={styles.srOnly} htmlFor="showcase-chat">
          전체 채팅 메시지
        </label>
        <textarea
          id="showcase-chat"
          value={draft}
          rows={2}
          placeholder={
            connected
              ? "반가운 인사를 건네 보세요"
              : "연결되면 대화를 나눌 수 있어요"
          }
          onChange={(e) => setDraft(e.target.value)}
          onCompositionStart={() => {
            composing.current = true;
          }}
          onCompositionEnd={() => {
            composing.current = false;
          }}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing &&
              !composing.current
            ) {
              e.preventDefault();
              if (!waiting) send();
            }
          }}
        />
        <div className={styles.chatSend}>
          <small>{Array.from(draft).length}/200</small>
          <button
            type="submit"
            disabled={
              !connected ||
              waiting ||
              !draft.trim() ||
              Array.from(draft).length > 200
            }
          >
            {waiting ? "전송 중" : "보내기"}
          </button>
        </div>
        {(notice || pending) && (
          <p role="status" className={styles.smallNotice}>
            {notice ||
              (sent
                ? "전송했습니다. 새 메시지를 입력해 주세요."
                : waiting
                  ? "전송을 확인하고 있어요."
                  : "전송을 확인하지 못했습니다. 같은 내용으로 다시 보낼 수 있어요.")}
          </p>
        )}
      </form>
      <p className={styles.chatRetention}>최근 50개 · 최대 24시간 보관</p>
    </section>
  );
}
