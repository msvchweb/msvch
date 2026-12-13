"use client";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { parseGuideMention, SHOWCASE_GUIDE, SHOWCASE_PASTOR, type ShowcaseGuide } from "../../../shared/showcase/guide";
import type { ChatMessage } from "../../../shared/showcase/protocol";
import styles from "./showcase.module.css";

export interface ChatPanelHandle {
  focusInput(): void;
  askGuide(guide: ShowcaseGuide): void;
}

export function ChatPanel({
  ref,
  messages,
  connected,
  guidePending,
  onSend,
  onSendAccepted,
  delivery,
}: {
  ref?: Ref<ChatPanelHandle>;
  messages: ChatMessage[];
  connected: boolean;
  guidePending?: string;
  onSend(id: string, body: string): boolean;
  onSendAccepted?(): void;
  delivery: Record<string, "sent" | "failed">;
}) {
  const [draft, setDraft] = useState("");
  const mention = parseGuideMention(draft);
  const empty = !draft.trim() || mention?.question === "";
  const [pending, setPending] = useState<{ id: string; body: string } | null>(
    null,
  );
  const [notice, setNotice] = useState("");
  const [timedOut, setTimedOut] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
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
  }, [messages, historyOpen]);
  function send() {
    const body = draft.trim();
    if (empty || !connected || Array.from(body).length > 200) return;
    const id =
      pending?.body === body && !sent ? pending.id : crypto.randomUUID();
    if (onSend(id, body)) {
      if (mention) setHistoryOpen(true);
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
  useImperativeHandle(ref, () => ({
    focusInput() {
      input.current?.focus({ preventScroll: true });
    },
    askGuide(guide) {
      if (!connected || waiting) return;
      setDraft((current) => {
        const previous = parseGuideMention(current);
        if (previous?.guide.id === guide.id && previous.question) return current;
        return `${guide.mention} ${previous?.question ?? current.trimStart()}`;
      });
      setHistoryOpen(true);
      input.current?.focus();
    },
  }), [connected, waiting]);
  return (
    <section className={styles.chat} aria-label="전시장 전체 채팅" data-history-open={historyOpen}>
      <div className={styles.chatHeading}>
        <span className={styles.statusDot} /> <h2>전시장 이야기</h2>
        <span>전체 공개</span>
      </div>
      <div
        ref={list}
        id="showcase-chat-history"
        className={styles.chatMessages}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
      >
        <p className={styles.chatWelcome}>
          작품을 구경하며 인사를 나눠 보세요.
          <br />
          질문 앞에 {SHOWCASE_GUIDE.mention} 또는 {SHOWCASE_PASTOR.mention}을 붙이면 해당 AI가 답해요.
        </p>
        {messages.map((message) => (
          <div key={message.id} className={styles.chatMessage}
            data-guide={message.senderId === SHOWCASE_GUIDE.id || message.senderId === SHOWCASE_PASTOR.id}>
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
        <button
          type="button"
          className={styles.chatHistoryToggle}
          aria-label="대화 내역"
          aria-controls="showcase-chat-history"
          aria-expanded={historyOpen}
          onClick={() => setHistoryOpen((open) => !open)}
        >
          대화
        </button>
        <label className={styles.srOnly} htmlFor="showcase-chat">
          전체 채팅 메시지
        </label>
        <textarea
          ref={input}
          id="showcase-chat"
          value={draft}
          rows={2}
          enterKeyHint="send"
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
              e.stopPropagation();
              if (!e.repeat && !waiting) send();
            }
          }}
        />
        <div className={styles.chatSend}>
          <small data-limit-exceeded={Array.from(draft).length > 200}>{Array.from(draft).length}/200</small>
          <button
            type="submit"
            disabled={
              !connected ||
              waiting ||
              empty ||
              Array.from(draft).length > 200
            }
          >
            {waiting ? "전송 중" : "보내기"}
          </button>
        </div>
        {mention?.guide.id === SHOWCASE_PASTOR.id && !pending ? (
          <p role="status" className={`${styles.smallNotice} ${styles.chatNotice}`}>
            {SHOWCASE_PASTOR.name}와의 대화는 전체 공개됩니다.
          </p>
        ) : (notice || pending || guidePending) && (
          <p role="status" className={`${styles.smallNotice} ${styles.chatNotice}`}>
            {(guidePending && !waiting ? `${guidePending}가 답변을 준비하고 있어요.` : notice) ||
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
