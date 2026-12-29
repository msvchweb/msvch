"use client";
import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Play, Search, X } from "lucide-react";
import { usePlayer } from "./player";
import { useBackToClose } from "./settings";
import s from "./handbook.module.css";
import type { BookPage, Phrase } from "./types";

export function PhraseButton({ item }: { item: Phrase }) {
  const { voice, active, loading, toggle } = usePlayer();
  const spoken = item[voice];
  if (!spoken) return null;
  const on = active === item.id;
  return (
    <button
      type="button"
      className={item.number ? s.number : s.phrase}
      aria-pressed={on}
      disabled={!spoken.audio}
      data-phrase={item.id}
      onClick={() => toggle(item.id)}
      aria-label={`${item.ko} · ${spoken.phon} · ${spoken.audio ? "듣기" : "음성 준비 중"}`}
    >
      <span className={s.words}>
        <b>{item.ko}</b>
        <span className={s.phon}>{spoken.phon}</span>
        {spoken.thai && <span className={s.thai} lang="th">{spoken.thai}</span>}
        {item.example && <small>{item.example}</small>}
        {!spoken.audio && <small>음성 준비 중</small>}
      </span>
      {spoken.audio && (
        <span className={s.play} aria-hidden>
          {!on ? <Play size={16} fill="currentColor" /> : loading ? <LoaderCircle size={18} className={s.spin} /> : (
            <i className={s.wave}><i /><i /><i /><i /></i>
          )}
        </span>
      )}
    </button>
  );
}

export function Phrases({ items }: { items: Phrase[] }) {
  const { prepare } = usePlayer();
  const box = useRef<HTMLDivElement>(null);
  const page = String(Number(items[0]?.id.split("-")[0]));
  // 화면에 가까워지면 그 쪽의 소리만 미리 받는다.
  useEffect(() => {
    if (!box.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) prepare(page);
    }, { rootMargin: "300px 0px" });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, [page, prepare]);
  return (
    <div ref={box} className={items[0]?.number ? s.numbers : s.phrases}>
      {items.map((item) => <PhraseButton key={item.id} item={item} />)}
    </div>
  );
}

/** 태국어 쪽에서만 나타나는 목소리·속도·찾기 막대. */
export function VoiceBar({ visible, onSearch }: { visible: boolean; onSearch(): void }) {
  const { voice, setVoice, rate, toggleRate, error } = usePlayer();
  function choose(next: "male" | "female") {
    // 남녀 문장의 길이가 달라도 보던 표현이 제자리에 있게 한다.
    const seen = [...document.querySelectorAll<HTMLElement>("[data-phrase]")]
      .find((node) => node.getBoundingClientRect().top > 70);
    const top = seen?.getBoundingClientRect().top;
    setVoice(next);
    requestAnimationFrame(() => {
      const now = seen && document.querySelector(`[data-phrase="${seen.dataset.phrase}"]`);
      if (now && top !== undefined) window.scrollBy({ top: now.getBoundingClientRect().top - top, behavior: "instant" });
    });
  }
  return (
    <div className={s.voicebar} data-visible={visible} inert={!visible}>
      {error && <p role="alert">{error}</p>}
      <div>
        <span role="group" aria-label="목소리">
          <button type="button" aria-pressed={voice === "male"} onClick={() => choose("male")}>남성</button>
          <button type="button" aria-pressed={voice === "female"} onClick={() => choose("female")}>여성</button>
        </span>
        <button type="button" onClick={toggleRate} aria-label={`재생 속도 ${rate}배`}>{rate.toFixed(1)}배</button>
        <button type="button" onClick={onSearch}><Search size={16} aria-hidden />찾기</button>
      </div>
    </div>
  );
}

const plain = (text: string) => text.replace(/[\s.,?!·/()]/g, "").toLowerCase();

export function PhraseSearch({ pages, open, onClose, go }: {
  pages: BookPage[]; open: boolean; onClose(): void; go(slug: string): void;
}) {
  const { voice, stop } = usePlayer();
  const [query, setQuery] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useBackToClose(open, () => {
    stop();
    onClose();
  });
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  const wanted = plain(query);
  const found = !open || !wanted ? [] : pages.flatMap((page) => page.blocks.flatMap((block) =>
    block.type !== "phrases" ? [] : block.items
      .filter((item) => item[voice] && (plain(item.ko).includes(wanted) || plain(item[voice].phon).includes(wanted)))
      .map((item) => ({ item, page }))));
  return (
    <dialog ref={dialog} className={s.sheet} aria-label="태국어 표현 찾기" onCancel={(e) => { e.preventDefault(); close(); }}>
      <div className={s.sheethead}>
        <input
          type="search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="한국어 뜻이나 한글 발음" aria-label="찾을 표현"
        />
        <button type="button" aria-label="닫기" onClick={() => close()}><X size={22} /></button>
      </div>
      <div className={s.results}>
        {wanted && !found.length && <p>찾는 표현이 책자에 없습니다.</p>}
        {found.map(({ item, page }) => (
          <div key={item.id}>
            <PhraseButton item={{ ...item, number: false }} />
            <button type="button" className={s.goto} onClick={() => close(() => go(page.slug))}>{page.folio}쪽</button>
          </div>
        ))}
      </div>
    </dialog>
  );
}
