"use client";

import { Maximize, Minimize } from "lucide-react";
import { useEffect, useState } from "react";
import { gameById } from "../../../shared/teamgame/catalog";
import {
  Header,
  Connection,
  Qr,
  Scoreboard,
  Artwork,
  Message,
} from "./Elements";
import { useRoom } from "./useRoom";

export function DisplayScreen({ code }: { code: string }) {
  const { state, error, remaining, status, terminal } = useRoom(
    code,
    "display",
  );
  const [full, setFull] = useState(false);
  useEffect(() => {
    const change = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  if (!state || terminal) return <Message text={error} />;
  const game = state.round ? gameById(state.round.game) : null;
  const waiting = state.phase === "lobby" || state.phase === "briefing";
  return (
    <div className="tg-stage">
      <Header>
        <div className="tg-actions">
          <Connection status={status} />
          <button
            aria-label={full ? "전체 화면 종료" : "전체 화면"}
            className="tg-text"
            onClick={() => {
              if (full) void document.exitFullscreen();
              else void document.documentElement.requestFullscreen?.();
            }}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </Header>
      {state.phase === "countdown" ? (
        <div className="tg-countdown">{remaining || "시작!"}</div>
      ) : (
        <section className="tg-stage-body">
          <div className="tg-stage-title">
            <h1>
              {state.phase === "closed"
                ? "최종 순위 발표"
                : (game?.name ?? "팀에 입장하세요")}
            </h1>
            {game && waiting && <p>{game.rule}</p>}
          </div>
          <div className="tg-stage-panels">
            {waiting ? (
              <div className="tg-sheet">
                <Qr code={code} />
              </div>
            ) : (
              game && (
                <div className="tg-sheet">
                  <Artwork id={game.id} />
                  <div className="tg-giant">
                    {state.phase === "playing" ? remaining + "초" : "경기 종료"}
                  </div>
                </div>
              )
            )}
            <div className="tg-sheet">
              <Scoreboard state={state} />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
