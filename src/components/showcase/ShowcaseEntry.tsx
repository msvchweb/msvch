"use client";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BOOTHS, WORLD } from "../../../shared/showcase/map";
import { parseGuideMention, SHOWCASE_GUIDE, SHOWCASE_PASTOR } from "../../../shared/showcase/guide";
import { ShowcaseTheme } from "./ShowcaseTheme";
import { ShowcaseHeader } from "./ShowcaseHeader";
import {
  assetUrl,
  type ChatMessage,
  type PlayerState,
  type ProjectDetail,
  type ServerMessage,
} from "../../../shared/showcase/protocol";
import {
  connectRoom,
  type ConnectionStatus,
  type RoomConnection,
} from "@/lib/showcase/realtime-client";
import { showcaseRequest, ShowcaseApiError } from "@/lib/showcase/client";
import { GuestNameForm, GuestProvider, useGuest } from "./GuestNameForm";
import { ChatPanel, type ChatPanelHandle } from "./ChatPanel";
import { ProjectFeedback } from "./ProjectFeedback";
import { ProjectPanel } from "./ProjectPanel";
import { ProjectPreview } from "./ProjectPreview";
import { Modal } from "./Modal";
import styles from "./showcase.module.css";
const Game = dynamic(() => import("./ShowcaseGame"), {
  ssr: false,
  loading: () => (
    <p className={styles.gameHint}>작은 전시장을 준비하고 있어요…</p>
  ),
});
export function ProjectCards({
  projects,
  onSelect,
}: {
  projects: ProjectDetail[];
  onSelect?: (slug: string) => void;
}) {
  const publishedBooths = new Set(projects.map((project) => project.boothNumber));
  const pendingBooths = BOOTHS.filter((booth) => !publishedBooths.has(booth.number));
  return (
    <>
      <div className={styles.cards}>
        {projects.map((project) => (
          <Link
            key={project.id}
            className={`${styles.card} card`}
            href={`/ai-course/showcase/${project.slug}`}
            onClick={(event) => {
              if (
                onSelect &&
                !event.metaKey &&
                !event.ctrlKey &&
                !event.shiftKey
              ) {
                event.preventDefault();
                onSelect(project.slug);
              }
            }}
          >
            <div
              className={styles.cardArt}
            >
              {project.thumbnailKey ? (
                <Image
                  src={assetUrl(project.thumbnailKey)}
                  alt={`${project.title} 미리보기`}
                  width={600}
                  height={360}
                />
              ) : (
                <span className={styles.cardPlaceholder} aria-hidden>
                  {String(project.boothNumber).padStart(2, "0")}
                </span>
              )}
              <span className={styles.cardNumber}>
                BOOTH {String(project.boothNumber).padStart(2, "0")}
              </span>
            </div>
            <div className={styles.cardBody}>
              <h3>{project.title}</h3>
              <p>{project.summary}</p>
              <div className={styles.cardFoot}>
                <span>{project.authorName}</span>
                <span>작품 만나기 ↗</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
      {pendingBooths.length > 0 && (
        <ul className={styles.pendingBooths} aria-label="준비 중인 작품">
          {pendingBooths.map((booth) => (
            <li key={booth.number}>
              <span>{String(booth.number).padStart(2, "0")}번</span>
              <strong>{booth.exhibitor}</strong>
              <span>작품 준비 중</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
function MapPreview({ projects, onEnter, ready }: {
  projects: ProjectDetail[];
  onEnter(): void;
  ready: boolean;
}) {
  return (
    <div className={`${styles.preview} bg-grain`} data-visual data-enter-media>
      <div className={`${styles.previewWindow} ui app-frame`}>
        <div className={styles.previewBar}>
          <span className={styles.previewWindowDots} aria-hidden><i /><i /><i /></span>
          <span>우리의 작은 전시회</span>
          <span className={styles.previewMode}>전시장 지도</span>
        </div>
        <div className={styles.previewMap} aria-label="실제 2D 전시장 부스 배치">
          <div className={styles.mapWordmark} aria-hidden><span>OUR FIRST</span><span>WEB APPS.</span></div>
          {BOOTHS.map(booth => {
            const project = projects.find(p => p.boothNumber === booth.number);
            const content = <><span className={styles.boothNumber}>{String(booth.number).padStart(2, "0")}</span><span>{project?.title ?? booth.exhibitor}</span></>;
            const style = { left: `${booth.x / WORLD.width * 100}%`, top: `${booth.y / WORLD.height * 100}%` };
            return project ? (
              <Link key={booth.number} className={styles.previewBooth} style={style} href={`/ai-course/showcase/${project.slug}`} aria-label={`${project.title} 작품 보기`}>{content}</Link>
            ) : <div key={booth.number} className={styles.previewBooth} style={style}>{content}</div>;
          })}
          <span className={styles.mapEntrance}>↑ 입구</span>
        </div>
      </div>
      <div className={`${styles.previewJoin} ui`}>
        <span className={styles.joinIcon} aria-hidden>↗</span>
        <div><strong>이름 하나면, 입장 완료.</strong><p>캐릭터를 골라 함께 걸어 보세요.</p></div>
        <button onClick={onEnter} disabled={!ready} aria-label="캐릭터 고르고 입장하기">↗</button>
      </div>
    </div>
  );
}
function Exhibition({ projects }: { projects: ProjectDetail[] }) {
  const { guest, ready } = useGuest();
  const [entered, setEntered] = useState(false);
  const [entryOpen, setEntryOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [guidePending, setGuidePending] = useState<Record<string, string>>({});
  const [listOpen, setListOpen] = useState(false);
  const [selected, setSelected] = useState<{
    project: ProjectDetail;
    view: "details" | "guestbook";
  } | null>(null);
  const [players, setPlayers] = useState<PlayerState[]>([]);
  const [selfId, setSelfId] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [delivery, setDelivery] = useState<Record<string, "sent" | "failed">>(
    {},
  );
  const [bubble, setBubble] = useState<ChatMessage | null>(null);
  const [guideAnnouncement, setGuideAnnouncement] = useState<ChatMessage | null>(null);
  const [previewSlug, setPreviewSlug] = useState<string | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [statusText, setStatusText] = useState("");
  const [error, setError] = useState("");
  const [gameError, setGameError] = useState(false);
  const roomPage = useRef<HTMLElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const chatPanel = useRef<ChatPanelHandle>(null);
  const guideQuestions = useRef(new Map<string, string>());
  const previewElement = useRef<HTMLElement>(null);
  const connection = useRef<RoomConnection | null>(null);
  const self = useRef("");
  const selection = useRef<{
    generation: number;
    controller?: AbortController;
  }>({ generation: 0 });
  function focusWorld() {
    world.current?.focus({ preventScroll: true });
  }
  function cancelSelection() {
    selection.current.generation++;
    selection.current.controller?.abort();
  }
  function closeSelectedProject() {
    cancelSelection();
    setSelected(null);
  }
  useEffect(
    () => () => {
      selection.current.generation++;
      selection.current.controller?.abort();
    },
    [],
  );
  useEffect(() => {
    const page = roomPage.current;
    const viewport = window.visualViewport;
    if (!entered || !page || !viewport) return;
    const syncViewport = () => {
      page.style.setProperty("--room-viewport-height", `${viewport.height}px`);
      page.style.setProperty("--room-viewport-top", `${viewport.offsetTop}px`);
    };
    syncViewport();
    viewport.addEventListener("resize", syncViewport);
    viewport.addEventListener("scroll", syncViewport);
    return () => {
      viewport.removeEventListener("resize", syncViewport);
      viewport.removeEventListener("scroll", syncViewport);
    };
  }, [entered]);
  useEffect(() => {
    if (!guideAnnouncement) return;
    const timeout = setTimeout(() => setGuideAnnouncement(null), 6000);
    return () => clearTimeout(timeout);
  }, [guideAnnouncement]);
  useEffect(() => {
    if (!entered) return;
    const questions = guideQuestions.current;
    const guideController = new AbortController();
    const signal = guideController.signal;
    function requestGuideReply(clientMessageId: string) {
      const name = questions.get(clientMessageId);
      if (!name) return;
      questions.delete(clientMessageId);
      setGuidePending((pending) => ({ ...pending, [clientMessageId]: name }));
      void showcaseRequest("/api/showcase/guide-chat", {
        method: "POST",
        body: { clientMessageId },
        signal,
        timeoutMs: 35_000,
      }).catch((failure: unknown) => {
        if (!signal.aborted)
          setError(failure instanceof ShowcaseApiError
            ? failure.message
            : `${name}의 답변이 지연되고 있어요. 잠시 후 다시 물어봐 주세요.`);
      }).finally(() => {
        if (!signal.aborted) setGuidePending((pending) => {
          const next = { ...pending };
          delete next[clientMessageId];
          return next;
        });
      });
    }
    function onEvent(event: ServerMessage) {
      if (event.type === "room.snapshot") {
        self.current = event.selfId;
        setSelfId(event.selfId);
        setPlayers(event.players);
        setMessages(event.recentChat);
        setGuideAnnouncement(null);
      }
      if (event.type === "players.patch")
        setPlayers((previous) => {
          const all = new Map(
            previous
              .filter((p) => !event.removed.includes(p.connectionId))
              .map((p) => [p.id, p]),
          );
          for (const player of event.players) {
            const old = all.get(player.id);
            if (
              !old ||
              old.connectionId !== player.connectionId ||
              player.seq >= old.seq
            )
              all.set(player.id, player);
          }
          return [...all.values()];
        });
      if (event.type === "chat.message") {
        setMessages((previous) =>
          [
            ...previous.filter((m) => m.id !== event.message.id),
            event.message,
          ].slice(-50),
        );
        if ((event.announcement && event.message.senderId === SHOWCASE_GUIDE.id) ||
            event.message.senderId === SHOWCASE_PASTOR.id) {
          setGuideAnnouncement(event.message);
        } else {
          setDelivery((previous) => ({
            ...previous,
            [event.message.clientMessageId]: "sent",
          }));
          setBubble(event.message);
        }
        if (event.message.senderId === self.current)
          requestGuideReply(event.message.clientMessageId);
      }
      if (event.type === "chat.ack") {
        requestGuideReply(event.clientMessageId);
        setDelivery((previous) => ({
          ...previous,
          [event.clientMessageId]: "sent",
        }));
      }
      if (event.type === "chat.removed") {
        setMessages((previous) => previous.filter((m) => m.id !== event.id));
        setGuideAnnouncement((current) => current?.id === event.id ? null : current);
      }
      if (event.type === "error") {
        setError(event.message);
        if (event.clientMessageId) {
          questions.delete(event.clientMessageId);
          setDelivery((previous) => ({
            ...previous,
            [event.clientMessageId!]: "failed",
          }));
        }
      }
    }
    const room = connectRoom({
      onEvent,
      onStatus: (next, text) => {
        setStatus(next);
        setStatusText(text);
        if (next !== "connected") {
          setGuideAnnouncement(null);
          setPlayers((previous) =>
            previous.filter((p) => p.id === self.current),
          );
        }
      },
    });
    connection.current = room;
    const expiry = setInterval(
      () =>
        setMessages((previous) =>
          previous.filter((m) => m.createdAt > Date.now() - 86400000),
        ),
      60000,
    );
    return () => {
      guideController.abort();
      questions.clear();
      clearInterval(expiry);
      room.close();
      connection.current = null;
    };
  }, [entered]);
  async function selectProject(slug: string) {
    cancelSelection();
    const current = selection.current.generation;
    const controller = new AbortController();
    selection.current.controller = controller;
    setError("");
    try {
      const project = await showcaseRequest<ProjectDetail>(
        `/api/showcase/projects/${encodeURIComponent(slug)}`,
        { signal: controller.signal },
      );
      if (current !== selection.current.generation) return;
      setListOpen(false);
      setSelected({ project, view: "details" });
    } catch (error) {
      if (current !== selection.current.generation || controller.signal.aborted)
        return;
      const cached = projects.find((project) => project.slug === slug);
      if (
        cached &&
        (!(error instanceof ShowcaseApiError) || error.status >= 500)
      ) {
        setListOpen(false);
        setSelected({ project: cached, view: "details" });
        setError(
          "연결이 원활하지 않아 미리 불러온 작품을 보여드립니다. 웹앱 링크는 이용할 수 있습니다.",
        );
        return;
      }
      setError(
        error instanceof Error ? error.message : "작품을 열지 못했습니다.",
      );
    }
  }
  function enter() {
    if (guest) setEntered(true);
    else setEntryOpen(true);
  }
  const preview =
    previewSlug && !selected && !listOpen && !gameError && status === "connected"
      ? projects.find((project) => project.slug === previewSlug && project.isPublished)
      : undefined;
  const previewBooth = preview && BOOTHS.find((booth) => booth.number === preview.boothNumber);
  const roomNeedsReentry = ["full", "closed", "replaced"].includes(status);
  return (
    <div className={styles.page} data-showcase-page>
      <ShowcaseTheme view={entered ? "world" : "entry"} />
      {!entered ? (
        <>
          <a className={styles.skipLink} href="#showcase-works">출품작으로 바로 가기</a>
          <ShowcaseHeader />
          <main>
          {/* software · cool-grey-cobalt · Geist · collage · sky · grain · letters-assemble */}
          <section className={`${styles.hero} hero hero--collage`} data-enter>
            <div className="wrap">
            <div className={`${styles.heroInner} hero-text grid`}>
              <div className={`${styles.heroCopy} hero-copy`}>
                <p className={styles.eyebrow}>AI COURSE / SHOWCASE</p>
                <h1>AI 수강생의<br />첫 웹앱 전시회<span className={styles.headingDot}>.</span></h1>
                <p className={styles.lead}>7명이 AI와 함께 만든 첫 웹앱. 전시장을 걷고, 직접 써 보고, 만든 사람에게 한마디를 남겨 주세요.</p>
                <div className={styles.heroActions}>
                  <button className={`${styles.primary} btn`} onClick={enter} disabled={!ready}>전시장 입장 <span aria-hidden>↗</span></button>
                  <a href="#showcase-works" className={styles.backLink}>출품작 둘러보기 <span aria-hidden>↓</span></a>
                </div>
                <div className={styles.meta}><span><i className={styles.smallDot} /> 회원가입 없이 참여</span><span>12월 말–1월 초 발표 예정</span></div>
              </div>
              <MapPreview projects={projects} onEnter={enter} ready={ready} />
            </div>
            </div>
          </section>
          <section id="showcase-works" className={`${styles.collection} ground-inverse`} data-screens={projects.length > 3 ? 2 : 1}>
            <div className="wrap">
              <div className={styles.sectionHead}>
                <div><p className={styles.eyebrow}>THE COLLECTION</p><h2>수강생의 출품작</h2><span className={styles.workCount}>{BOOTHS.length}개 부스</span></div>
                <p>각자의 아이디어에서 시작한 웹앱.<br />작품을 열면 소개와 실행 링크를 볼 수 있어요.</p>
              </div>
              <ProjectCards projects={projects} />
            </div>
          </section>
          </main>
          <footer className={`${styles.closing} closing footer--statement`}>
            <div className={`${styles.closingInner} wrap`}>
              <section className={`${styles.closingCta} closing__cta`} data-moment="letters-assemble" data-moment-opts='{"heading":"h2","spread":0.4}'>
              <p className={styles.eyebrow}>AFTER YOU EXPLORE</p>
              <h2 className="mo-la__type">작품에 남기는<br />당신의 한마디.</h2>
              <div className={styles.closingAction}>
                <p>마음에 든 아이디어, 써 보고 떠오른 생각.<br />댓글과 이모티콘으로 만든 사람에게 전해 주세요.</p>
                <button className={`${styles.primary} btn`} onClick={enter} disabled={!ready}>작품에 응원 남기기 <span aria-hidden>↗</span></button>
              </div>
              </section>
              <div className={styles.footer}><span>우리의 작은 전시회</span><span>AI COURSE · 2026—2027</span><Link href="/ai-course">AI 강의 소개 ↗</Link></div>
            </div>
          </footer>
        </>
      ) : (
        <main ref={roomPage} className={styles.worldPage}>
          <header className={styles.worldHeader}>
            <h1>
              <span className={styles.worldMark} aria-hidden>●</span> 우리의 작은 전시회
            </h1>
            <div className={styles.worldTools}>
              <span>
                <i className={styles.statusDot} />{" "}
                {status === "connected"
                  ? `${players.length}명 함께 관람 중`
                  : "연결 확인 중"}
              </span>
              <button
                onClick={() => {
                  cancelSelection();
                  setListOpen(true);
                }}
              >
                작품 목록
              </button>
              <button onClick={() => setProfileOpen(true)}>내 캐릭터</button>
              <button
                onClick={() => {
                  setEntered(false);
                  setGuideAnnouncement(null);
                  closeSelectedProject();
                  setListOpen(false);
                  setPlayers([]);
                  setPreviewSlug(null);
                  setError("");
                  setGuidePending({});
                }}
              >
                나가기
              </button>
            </div>
          </header>
          {status !== "connected" && (
            <div className={styles.connectionBanner} role="status">
              <span>{statusText}</span>
              {roomNeedsReentry && (
                <button
                  onClick={() => {
                    setError("");
                    connection.current?.reconnect();
                  }}
                >
                  다시 입장
                </button>
              )}
            </div>
          )}
          {error && (
            <div className={styles.connectionBanner} role="alert">
              <span>{error}</span>
              <button onClick={() => setError("")}>닫기</button>
            </div>
          )}
          <div className={styles.worldLayout}>
            <div
              ref={world}
              className={styles.world}
              role="region"
              aria-label="전시장 조작 화면"
              tabIndex={-1}
            >
              {gameError ? (
                <div className={styles.empty}>
                  <p>이 기기에서는 전시장 화면을 열지 못했어요.</p>
                  <button
                    className={styles.primary}
                    onClick={() => setListOpen(true)}
                  >
                    작품 목록으로 보기
                  </button>
                </div>
              ) : (
                <Game
                  projects={projects}
                  players={players}
                  selfId={selfId}
                  enabled={!selected && !listOpen && !profileOpen && status === "connected"}
                  previewBoothNumber={previewBooth?.number}
                  previewElement={previewElement}
                  bubble={bubble}
                  guideAnnouncement={guideAnnouncement}
                  onMove={(message) => {
                    connection.current?.send(message);
                  }}
                  onProjectSelect={setPreviewSlug}
                  onOpenChat={() => chatPanel.current?.focusInput()}
                  onTalkToGuide={(guide) => {
                    if (guide.id === SHOWCASE_PASTOR.id && previewBooth?.number === 1)
                      setPreviewSlug(null);
                    chatPanel.current?.askGuide(guide);
                  }}
                  onNearbyChange={setPreviewSlug}
                  onError={() => setGameError(true)}
                />
              )}
              {preview && previewBooth ? (
                <ProjectPreview
                  key={preview.slug}
                  project={preview}
                  panelRef={previewElement}
                  onOpenGuestbook={() => setSelected({ project: preview, view: "guestbook" })}
                  onClose={() => {
                    setPreviewSlug(null);
                    focusWorld();
                  }}
                />
              ) : (
                <span className={`${styles.gameHint} ${styles.keyboardHint}`}>
                  WASD / 방향키로 이동 · Enter로 채팅 · 부스를 눌러 미리보기
                </span>
              )}
            </div>
            <div className={styles.chatDock}>
              <ChatPanel
                ref={chatPanel}
                messages={messages}
                connected={status === "connected"}
                guidePending={Object.values(guidePending).at(-1)}
                delivery={delivery}
                onSendAccepted={focusWorld}
                onSend={(id, body) => {
                  setDelivery((previous) => {
                    const next = { ...previous };
                    delete next[id];
                    return next;
                  });
                  const accepted =
                    connection.current?.send({
                      type: "chat.send",
                      clientMessageId: id,
                      body,
                    }) ?? false;
                  const mention = parseGuideMention(body);
                  if (accepted && mention?.question) guideQuestions.current.set(id, mention.guide.name);
                  return accepted;
                }}
              />
            </div>
          </div>
        </main>
      )}
      {entryOpen && (
        <Modal
          title="작은 전시장에 오신 걸 환영해요"
          onClose={() => setEntryOpen(false)}
        >
          <GuestNameForm
            label="전시장 입장"
            onComplete={() => {
              setEntryOpen(false);
              setEntered(true);
            }}
          />
        </Modal>
      )}
      {profileOpen && (
        <Modal
          title="이름·캐릭터 변경"
          onClose={() => setProfileOpen(false)}
          returnFocusRef={world}
        >
          <GuestNameForm
            editing
            label="저장"
            onComplete={() => {
              setProfileOpen(false);
              if (!roomNeedsReentry) connection.current?.reconnect();
            }}
          />
        </Modal>
      )}
      {listOpen && (
        <Modal
          title="전시 중인 작품"
          onClose={() => {
            cancelSelection();
            setListOpen(false);
          }}
        >
          <ProjectCards
            projects={projects}
            onSelect={(slug) => void selectProject(slug)}
          />
        </Modal>
      )}
      {selected?.view === "details" && (
        <ProjectPanel project={selected.project} onClose={closeSelectedProject} />
      )}
      {selected?.view === "guestbook" && (
        <Modal
          title={`${selected.project.title} 방명록`}
          className={styles.retroDialog}
          onClose={closeSelectedProject}
          returnFocusRef={world}
        >
          <ProjectFeedback slug={selected.project.slug} scrollableComments />
        </Modal>
      )}
    </div>
  );
}
export default function ShowcaseEntry({
  projects,
}: {
  projects: ProjectDetail[];
}) {
  return (
    <GuestProvider>
      <Exhibition projects={projects} />
    </GuestProvider>
  );
}
