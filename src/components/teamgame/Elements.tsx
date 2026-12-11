"use client";

import { useEffect, useState, type CSSProperties } from "react";
import QRCode from "qrcode";
import {
  Gamepad2,
  Scale,
  MailOpen,
  TrainFront,
  Lamp,
  Wind,
  Flag,
  PackageOpen,
  Eclipse,
  Origami,
  Waves,
  Stamp,
  Orbit,
  Apple,
  Handshake,
  DoorOpen,
  Archive,
  Lightbulb,
  MessageSquareOff,
  Map,
  KeyRound,
  Search,
  Shell,
  House,
  Footprints,
  MessageSquareText,
  UsersRound,
  Timer,
  Check,
  Copy,
  Trophy,
  Radio,
  RefreshCw,
} from "lucide-react";
import {
  type Game,
  gameById,
  teamColors,
} from "../../../shared/teamgame/catalog";
import type { Snapshot } from "../../../shared/teamgame/protocol";

const art = [
  Gamepad2,
  Lamp,
  Scale,
  Wind,
  Flag,
  PackageOpen,
  Eclipse,
  Origami,
  MailOpen,
  Waves,
  Stamp,
  Lightbulb,
  MessageSquareOff,
  Map,
  KeyRound,
  Search,
  Orbit,
  Shell,
  TrainFront,
  House,
  Footprints,
  Apple,
  Handshake,
  DoorOpen,
  Archive,
  MessageSquareText,
];
const colors = [
  "#ffbb89",
  "#ffd669",
  "#8adaff",
  "#e1c3ff",
  "#ffafaa",
  "#87e5bc",
  "#a9b9ff",
  "#ffe17a",
];
const colorIndex = [
  0, 1, 1, 6, 0, 5, 4, 2, 3, 2, 4, 1, 0, 5, 6, 3, 3, 2, 5, 6, 1, 0, 5, 2, 1, 4,
];
export function Artwork({ id }: { id: number }) {
  const Icon = art[id];
  return (
    <div
      className="tg-art"
      style={{ "--poster": colors[colorIndex[id]] } as CSSProperties}
      aria-hidden
    >
      <span className="tg-burst" />
      <span className="tg-spark">✦</span>
      <span className="tg-charm">
        <Icon strokeWidth={2.3} />
      </span>
      <span className="tg-spark small">✦</span>
    </div>
  );
}
export function Header({ children }: { children?: React.ReactNode }) {
  return (
    <header className="tg-top">
      <div className="tg-width">
        <div className="tg-logo">
          <span>
            <Gamepad2 size={29} strokeWidth={2.5} />
          </span>
          팀플레이
        </div>
        {children || <span className="tg-church">명성비전교회</span>}
      </div>
    </header>
  );
}
export function Connection({ status }: { status: string }) {
  return (
    <span className={"tg-linkstate " + (status === "live" ? "tg-live" : "")}>
      <Radio size={16} />
      {status === "live"
        ? "연결됨"
        : status === "retry"
          ? "다시 연결 중"
          : status === "connecting"
            ? "연결 중"
            : "연결 종료"}
    </span>
  );
}
export function Message({ text }: { text: string }) {
  return (
    <div className="tg-centered" role="status">
      <div className="tg-sheet tg-stack">
        <div className="tg-logo">
          <Gamepad2 size={32} />
          팀플레이
        </div>
        <h2>{text || "게임방에 연결하고 있어요"}</h2>
        {text && (
          <button className="tg-btn" onClick={() => location.reload()}>
            <RefreshCw size={18} />
            다시 연결
          </button>
        )}
      </div>
    </div>
  );
}
export function GameMeta({ game }: { game: Game }) {
  return (
    <div className="tg-meta">
      <Timer />
      {game.seconds}초<UsersRound />
      팀당 {game.min}명 이상
    </div>
  );
}
export function Qr({ code }: { code: string }) {
  const [png, setPng] = useState("");
  const [copied, setCopied] = useState(false);
  const join = "/teamgame/join/" + code;
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(new URL(join, location.origin).href, {
      margin: 2,
      width: 560,
      color: { dark: "#11182c" },
    }).then((data) => {
      if (active) setPng(data);
    });
    return () => {
      active = false;
    };
  }, [join]);
  async function copy() {
    const url = new URL(join, location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("참가 링크를 복사해 주세요.", url);
    }
  }
  return (
    <div className="tg-qr">
      {png && (
        <div
          className="tg-qr-image"
          role="img"
          aria-label="참가 QR 코드"
          style={{ backgroundImage: "url(" + png + ")" }}
        />
      )}
      <div>
        <b>휴대폰으로 QR 스캔</b>
        <p>
          방 코드 <strong>{code}</strong>
        </p>
        <button type="button" onClick={copy} className="tg-text">
          {copied ? <Check /> : <Copy />}
          {copied ? "링크 복사 완료" : "참가 링크 복사"}
        </button>
      </div>
    </div>
  );
}
export function Dot({ i }: { i: number }) {
  return (
    <span
      className="tg-dot"
      aria-hidden
      style={{ backgroundColor: teamColors[i] }}
    />
  );
}

export function Scoreboard({ state }: { state: Snapshot }) {
  const result = state.phase === "results" && state.history.at(-1);
  const playing = state.phase === "playing";
  const total = state.phase === "closed";
  const teams = state.teams.map((t, i) => ({
    ...t,
    i,
    row: result ? result.results.find((r) => r.team === i) : undefined,
  }));
  if (result) teams.sort((a, b) => (a.row?.rank ?? 0) - (b.row?.rank ?? 0));
  if (total) teams.sort((a, b) => b.total - a.total);
  const best = Math.max(1, ...teams.map((t) => (playing ? t.score : t.total)));
  return (
    <div className="tg-table">
      <div className="tg-heading">
        <h2>
          {total
            ? "최종 순위"
            : playing
              ? "실시간 기록"
              : result
                ? "경기 결과"
                : "참가 현황"}
        </h2>
        <span>
          {playing
            ? "팀 기록"
            : result
              ? "이번 경기 / 누적"
              : total
                ? "총점"
                : teams.reduce((n, t) => n + (t.connected ?? t.count), 0) + "명 참가"}
        </span>
      </div>
      {teams.map((t) => {
        const rank = total
          ? teams.findIndex((other) => other.total === t.total) + 1
          : t.row?.rank;
        return (
          <div key={t.i} className="tg-row">
            {(playing || total) && (
              <div
                className="tg-bar"
                style={{
                  background: teamColors[t.i],
                  width:
                    Math.max(0, (100 * (playing ? t.score : t.total)) / best) +
                    "%",
                }}
              />
            )}
            {rank ? (
              <span className="tg-rank">
                {rank === 1 ? <Trophy size={21} /> : rank + "위"}
              </span>
            ) : (
              <Dot i={t.i} />
            )}
            <strong>{t.name}</strong>
            <span className="tg-record">
              {playing ? (
                t.label
              ) : result ? (
                <>
                  {t.row?.label} <em>+{t.row?.points}점</em>
                </>
              ) : total ? (
                ""
              ) : (
                (t.connected ?? t.count) + "명"
              )}
            </span>
            {(total || result) && <b>{t.total}점</b>}
            {!total && !playing && !result && state.history.length > 0 && (
              <b>{t.total}점</b>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function History({ state }: { state: Snapshot }) {
  if (!state.history.length) return null;
  return (
    <details className="tg-history">
      <summary>경기 기록 {state.history.length}개</summary>
      {state.history.map((item, i) => (
        <div key={item.id}>
          <b>
            {i + 1}경기 · {gameById(item.game).name}
          </b>
          <p>
            {item.results
              .map((r) => state.teams[r.team].name + " " + r.points + "점")
              .join(" / ")}
          </p>
        </div>
      ))}
    </details>
  );
}
