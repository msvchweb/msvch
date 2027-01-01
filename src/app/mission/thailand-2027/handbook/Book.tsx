"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, CalendarDays, Check, ChevronLeft, Download, Languages, Menu, Music, X } from "lucide-react";
import { PageBody, type Surroundings } from "./Blocks";
import { PhraseSearch, VoiceBar } from "./Phrases";
import { Flower } from "./Scenes";
import { PlayerProvider, usePlayer } from "./player";
import { useBackToClose, useMotionSetting, useSetting } from "./settings";
import s from "./handbook.module.css";
import type { BookPage, HandbookView, Song } from "./types";

const ScoreViewer = dynamic(() => import("./Scores"), { ssr: false });
const HOME = "/mission/thailand-2027";
const SIZES = ["0.9", "1", "1.15", "1.3", "1.5"];
const between = (page: BookPage, from: number, to: number) => page.n >= from && page.n <= to;

export default function Book({ view, start }: { view: HandbookView; start: string }) {
  return <PlayerProvider version={view.audioVersion}><Reader view={view} start={start} /></PlayerProvider>;
}

function Reader({ view, start }: { view: HandbookView; start: string }) {
  const { pages } = view;
  const { stop } = usePlayer();
  const motionSetting = useMotionSetting();
  const [size, setSize] = useSetting("msvch.thai27.size", "1");
  const [slug, setSlug] = useState(() => (pages.some((p) => p.slug === start) ? start : pages[0].slug));
  const [panel, setPanel] = useState<"none" | "menu" | "search">("none");
  const [score, setScore] = useState<number | null>(null);
  const [barHidden, setBarHidden] = useState(false);
  const [forward, setForward] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const current = pages.find((p) => p.slug === slug) ?? pages[0];
  const thai = between(current, 13, 20);

  const show = useCallback((node: Element | null) => node?.scrollIntoView({ block: "start", behavior: "instant" }), []);
  const go = useCallback((target: string) => show(document.getElementById("p-" + target)), [show]);
  const goSong = useCallback((n: number) => show(document.getElementById("song-" + n)), [show]);

  // 주소의 쪽번호로 연다. 글꼴과 그림이 들어오며 높이가 바뀌면 한 번 더 맞춘다.
  useEffect(() => {
    const before = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    let touched = false;
    const touch = () => { touched = true; };
    const kinds = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    kinds.forEach((kind) => window.addEventListener(kind, touch, { once: true, passive: true }));
    if (start) {
      go(start);
      document.fonts?.ready.then(() => { if (!touched) go(start); });
    }
    return () => {
      window.history.scrollRestoration = before;
      kinds.forEach((kind) => window.removeEventListener(kind, touch));
    };
  }, [go, start]);

  // 화면 위쪽 1/3 지점에 걸린 쪽이 현재 쪽이다.
  useEffect(() => {
    const nodes = root.current?.querySelectorAll("[data-slug]") ?? [];
    const observer = new IntersectionObserver((entries) => {
      const hit = entries.find((entry) => entry.isIntersecting);
      if (hit) setSlug((hit.target as HTMLElement).dataset.slug!);
    }, { rootMargin: "-33% 0px -66.9% 0px" });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [pages]);

  // 내릴 때는 상단 메뉴를 숨기고, 조금만 올려도 다시 보인다.
  useEffect(() => {
    let last = window.scrollY;
    const scrolled = () => {
      const now = window.scrollY;
      if (Math.abs(now - last) < 8) return;
      setForward(now > last);
      setBarHidden(now > last && now > 160);
      last = now;
    };
    window.addEventListener("scroll", scrolled, { passive: true });
    return () => window.removeEventListener("scroll", scrolled);
  }, []);

  // 현재 쪽을 주소에 남겨 그대로 공유할 수 있게 한다.
  useEffect(() => {
    if (panel !== "none" || score !== null) return;
    const timer = setTimeout(() => {
      const url = `${HOME}/handbook${slug === "cover" ? "" : `?p=${slug}`}`;
      if (window.location.pathname + window.location.search !== url) window.history.replaceState(window.history.state, "", url);
    }, 500);
    return () => clearTimeout(timer);
  }, [panel, score, slug]);

  useEffect(() => {
    if (!thai && panel !== "search") stop();
  }, [panel, stop, thai]);

  const closePanel = useCallback(() => setPanel("none"), []);
  const closeScore = useCallback(() => setScore(null), []);
  const songs = useMemo(() => pages.flatMap((p) => p.blocks.filter((b): b is Song => b.type === "song")), [pages]);
  const around = useMemo<Surroundings>(() => ({
    view, moving: motionSetting.on, go, goSong, openScore: setScore,
  }), [go, goSong, motionSetting.on, view]);
  const body = useMemo(() => pages.map((page) => (
    <section
      key={page.slug} id={"p-" + page.slug} data-slug={page.slug} data-kind={page.kind}
      className={s.page} aria-label={page.folio ? `${page.folio}쪽 ${page.title}` : page.title}
    >
      <PageBody page={page} around={around} />
    </section>
  )), [around, pages]);

  const tabs = [
    { label: "차례", icon: BookOpen, slug: "1", on: between(current, 1, 9) },
    { label: "일정", icon: CalendarDays, slug: "8", on: between(current, 10, 12) },
    { label: "태국어", icon: Languages, slug: "11", on: thai },
    { label: "찬양", icon: Music, slug: "24", on: between(current, 25, 32) },
  ];
  return (
    <div
      ref={root} className={s.book} data-motion={motionSetting.on ? "on" : "off"} data-bar={barHidden ? "hidden" : "shown"}
      style={{ "--zoom": SIZES.includes(size) ? size : "1" } as CSSProperties}
    >
      <header className={s.topbar}>
        <Link href={HOME} aria-label="태국 단기선교로 돌아가기"><ChevronLeft size={24} /></Link>
        <button type="button" onClick={() => setPanel("menu")} aria-label={`현재 ${current.folio ? current.folio + "쪽 " : ""}${current.title}. 쪽 이동 열기`}>
          <span className={s.counter}>
            <AnimatePresence initial={false} mode="popLayout" custom={forward}>
              <motion.b
                key={current.slug} custom={forward}
                variants={{
                  enter: (down: boolean) => ({ y: down ? "100%" : "-100%", opacity: 0 }),
                  shown: { y: 0, opacity: 1 },
                  leave: (down: boolean) => ({ y: down ? "-100%" : "100%", opacity: 0 }),
                }}
                initial="enter" animate="shown" exit="leave"
                transition={{ duration: motionSetting.on ? 0.24 : 0, ease: "easeOut" }}
              >{current.folio ?? <Flower />}</motion.b>
            </AnimatePresence>
          </span>
          <span className={s.where}>{current.title}</span>
        </button>
        <button type="button" onClick={() => setPanel("menu")} aria-label="쪽 이동과 설정"><Menu size={22} /></button>
      </header>
      <main>{body}</main>
      <VoiceBar visible={thai && panel === "none"} onSearch={() => setPanel("search")} />
      <nav className={s.tabbar} aria-label="바로가기">
        {tabs.map(({ label, icon: Icon, slug: target, on }) => (
          <button key={label} type="button" aria-current={on ? "true" : undefined} onClick={() => go(target)}>
            <Icon size={21} aria-hidden />{label}
          </button>
        ))}
      </nav>
      <MenuSheet
        open={panel === "menu"} onClose={closePanel} pages={pages} current={current} go={go}
        size={size} setSize={setSize} motionSetting={motionSetting}
      />
      <PhraseSearch open={panel === "search"} onClose={closePanel} pages={pages} go={go} />
      {score !== null && <ScoreViewer songs={songs} scores={view.scores} song={score} onClose={closeScore} />}
    </div>
  );
}

function MenuSheet({ open, onClose, pages, current, go, size, setSize, motionSetting }: {
  open: boolean; onClose(): void; pages: BookPage[]; current: BookPage; go(slug: string): void;
  size: string; setSize(size: string): void; motionSetting: ReturnType<typeof useMotionSetting>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { voice, saved, save } = usePlayer();
  const [typed, setTyped] = useState("");
  const close = useBackToClose(open, onClose);
  useEffect(() => {
    if (open) {
      dialog.current?.showModal();
      dialog.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "center" });
    } else dialog.current?.close();
  }, [open]);
  const target = pages.find((p) => p.slug === String(Number(typed)));
  const step = Math.max(0, SIZES.indexOf(size));
  const jump = (slug: string) => {
    setTyped("");
    close(() => go(slug));
  };
  return (
    <dialog ref={dialog} className={s.sheet} aria-label="쪽 이동과 설정" onCancel={(e) => { e.preventDefault(); close(); }}>
      <form className={s.sheethead} onSubmit={(e) => { e.preventDefault(); if (target) jump(target.slug); }}>
        <input
          inputMode="numeric" pattern="[0-9]*" maxLength={2} value={typed} placeholder="쪽번호" aria-label="책자 쪽번호"
          onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))}
        />
        <button type="submit" className={s.primary} disabled={!target}>이동</button>
        <button type="button" aria-label="닫기" onClick={() => close()}><X size={22} /></button>
      </form>
      {typed && !target && <p className={s.note} role="status">책자에 {Number(typed)}쪽이 없습니다.</p>}
      <div className={s.pagelist}>
        {pages.map((page) => (
          <button key={page.slug} type="button" aria-current={page.slug === current.slug ? "page" : undefined} onClick={() => jump(page.slug)}>
            <b>{page.folio ?? (page.slug === "cover" ? "표지" : "속표지")}</b><span>{page.slug === "cover" ? "2027 LOVE THAILAND" : page.title}</span>
          </button>
        ))}
      </div>
      <div className={s.options}>
        <div>
          <span>글자 크기</span>
          <button type="button" aria-label="글자 작게" disabled={step === 0} onClick={() => setSize(SIZES[step - 1])}>가−</button>
          <button type="button" aria-label="글자 크게" disabled={step === SIZES.length - 1} onClick={() => setSize(SIZES[step + 1])}>가+</button>
        </div>
        <div>
          <span>움직이는 효과</span>
          <button type="button" aria-pressed={motionSetting.on} disabled={!motionSetting.allowed} onClick={() => motionSetting.set(!motionSetting.on)}>
            {!motionSetting.allowed ? "기기 설정으로 꺼짐" : motionSetting.on ? "켜짐" : "꺼짐"}
          </button>
        </div>
        <div>
          <span>태국어 소리 미리 받기 <small>{voice === "male" ? "남성" : "여성"} · 약 3MB</small></span>
          <button type="button" onClick={save} disabled={saved === "saving" || saved === "yes"}>
            {saved === "yes" ? <><Check size={16} aria-hidden />받음</> : saved === "saving" ? "받는 중" : <><Download size={16} aria-hidden />{saved === "failed" ? "다시 받기" : "받기"}</>}
          </button>
        </div>
        <p>MakHam AI 음성이며 원어민 검수 전입니다.</p>
      </div>
    </dialog>
  );
}
