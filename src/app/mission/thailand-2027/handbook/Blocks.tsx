"use client";
import { Fragment, type ReactNode } from "react";
import Image from "next/image";
import { Lock, Music } from "lucide-react";
import temple from "./_content/temple.jpg";
import { Phrases } from "./Phrases";
import { Cover, Divider, Flight, Flower } from "./Scenes";
import s from "./handbook.module.css";
import type { Block, BookPage, HandbookView, ScheduleRow, Song } from "./types";

export interface Surroundings {
  view: HandbookView;
  moving: boolean;
  go(slug: string): void;
  goSong(n: number): void;
  openScore(n: number): void;
}

const PHONE = /(\+\d{2}[\d\s-]{7,}\d|\b0\d{1,2}-?\d{3,4}-?\d{4}\b)/;

/** 전화번호는 눌러서 걸 수 있게 한다. */
function Text({ children }: { children: string }): ReactNode {
  return children.split(PHONE).map((part, i) =>
    i % 2 ? <a key={i} href={"tel:" + part.replace(/[\s-]/g, "")}>{part}</a> : <Fragment key={i}>{part}</Fragment>);
}

function Schedule({ rows }: { rows: ScheduleRow[] }) {
  return (
    <ol className={s.schedule}>
      {rows.map((row, i) => (
        <li key={i} className={s.reveal}>
          {row.time && <time>{row.time}</time>}
          <b>{row.kind}</b>
          {row.detail && <p><Text>{row.detail}</Text></p>}
          {row.note && <small><Text>{row.note}</Text></small>}
        </li>
      ))}
    </ol>
  );
}

function SongBlock({ song, around }: { song: Song; around: Surroundings }) {
  const { access, scores } = around.view;
  const score = scores[song.n];
  return (
    <article className={s.song} id={`song-${song.n}`}>
      <header>
        <h3><i>{song.n}</i>{song.title} <small>{song.key}</small></h3>
        {access === "team" && (score ? (
          <button type="button" onClick={() => around.openScore(song.n)}><Music size={16} aria-hidden />악보 보기</button>
        ) : <span>악보 준비 중</span>)}
      </header>
      {score?.key && score.key !== song.key && <p className={s.note}>악보는 {score.key} 조성입니다.</p>}
      {song.lines.map((line, i) => (
        <p key={i} className={line.refrain ? `${s.lyric} ${s.refrain}` : s.lyric}>{line.text}</p>
      ))}
    </article>
  );
}

function View({ block, page, around }: { block: Block; page: BookPage; around: Surroundings }): ReactNode {
  switch (block.type) {
    case "h2":
      return page.kind === "divider-page" ? <Divider title={block.text} moving={around.moving} /> : <h2 className={s.reveal}>{block.text}</h2>;
    case "h3":
      return <h3 className={s.reveal}>{block.text}</h3>;
    case "p":
      return <p className={block.note ? s.note : undefined}><Text>{block.text}</Text></p>;
    case "list":
      return <ol className={s.list}>{block.items.map((item, i) => <li key={i} className={s.reveal}>{item}</li>)}</ol>;
    case "flow":
      return <ol className={s.flow}>{block.steps.map((step, i) => <li key={i} className={s.reveal}>{step}</li>)}</ol>;
    case "quote":
      return (
        <blockquote className={s.quote}>
          {block.text.split("\n").map((line, i) => <span key={i} className={s.reveal}>{line} </span>)}
          {block.cite && <cite className={s.reveal}>{block.cite}</cite>}
        </blockquote>
      );
    case "cards":
      return (
        <div className={s.cards}>
          {block.rows.map((row, i) => (
            <Fragment key={i}>
              {row.group && row.group !== block.rows[i - 1]?.group && <h4>{row.group}</h4>}
              <dl className={s.reveal}>
                <dt>{row.label}</dt>
                {row.fields.map((field) => (
                  <dd key={field.name}><small>{field.name}</small><span><Text>{field.text}</Text></span></dd>
                ))}
              </dl>
            </Fragment>
          ))}
        </div>
      );
    case "day": {
      const leaves = block.date === "2/14", returns = block.date === "2/19";
      return (
        <section className={s.day}>
          {(leaves || returns) && <Flight home={returns} moving={around.moving} />}
          <header><b>{block.date}</b><small>{block.dow}</small><span>{block.route}</span></header>
          <Schedule rows={block.rows} />
        </section>
      );
    }
    case "qt":
      return (
        <header className={s.qt}>
          <b>{block.day}<small>{block.dow}</small></b>
          <div><h3>{block.title}</h3><p>{block.ref}</p></div>
        </header>
      );
    case "scripture":
      return (
        <div className={s.scripture}>
          {block.verses.map((verse, i) => verse.n
            ? <p key={i} className={s.reveal}><sup>{verse.n}</sup>{verse.text}</p>
            : <h4 key={i}>{verse.text}</h4>)}
        </div>
      );
    case "writing":
      return <div className={s.writing} aria-label="책자 필기란"><i /><i /><i /><i /></div>;
    case "toc":
      return (
        <nav className={s.toc} aria-label="차례">
          {block.items.map((item) => {
            const target = around.view.pages.find((p) => p.n === item.page);
            return target && (
              <button key={item.title} type="button" className={s.reveal} onClick={() => around.go(target.slug)}>
                <span>{item.title}</span><b>{target.folio}</b>
              </button>
            );
          })}
        </nav>
      );
    case "songs":
      return (
        <nav className={s.toc} aria-label="찬양 차례">
          {block.items.map((item) => (
            <button key={item.n} type="button" onClick={() => around.goSong(item.n)}>
              <i>{item.n}</i><span>{item.title}</span>
            </button>
          ))}
        </nav>
      );
    case "phrases":
      return <Phrases items={block.items} />;
    case "song":
      return <SongBlock song={block} around={around} />;
    case "colophon":
      return <div className={s.colophon}>{block.lines.map((line) => <p key={line}>{line}</p>)}</div>;
    default:
      return null;
  }
}

function Closed({ whole, pending }: { whole: boolean; pending: boolean }) {
  return (
    <p className={whole ? s.closed : s.closedpart}>
      <Lock size={whole ? 22 : 15} aria-hidden />
      <span>{pending
        ? "선교팀원용 자료를 아직 불러올 수 없습니다."
        : whole ? "이 쪽은 등록된 선교팀원에게만 보입니다." : "이 쪽의 나머지 내용은 등록된 선교팀원에게만 보입니다."}</span>
    </p>
  );
}

export function PageBody({ page, around }: { page: BookPage; around: Surroundings }) {
  const pending = around.view.access === "team-pending";
  return (
    <>
      {page.kind === "cover" && <Cover moving={around.moving} />}
      <div className={s.body}>
        {page.kind === "opening" && (
          <div className={s.photo}><Image src={temple} alt="산 위 사원에 해가 떠오르는 풍경" priority={false} /></div>
        )}
        {page.locked && <h2>{page.title}</h2>}
        {page.kind === "back" && <Flower className={s.backflower} />}
        {page.blocks.map((block, i) => <View key={i} block={block} page={page} around={around} />)}
        {(page.locked || page.partial) && <Closed whole={Boolean(page.locked)} pending={pending} />}
      </div>
      {page.folio && (
        <footer className={s.folio}><Flower /><span>{page.folio}</span></footer>
      )}
    </>
  );
}
