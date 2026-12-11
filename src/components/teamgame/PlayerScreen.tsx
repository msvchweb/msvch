"use client";

import { useState } from "react";
import { ArrowRight, Check, Crown, Repeat2, Timer } from "lucide-react";
import type { Board } from "../../../shared/teamgame/protocol";
import { gameById } from "../../../shared/teamgame/catalog";
import {
  Artwork,
  Header,
  Dot,
  Connection,
  Message,
  GameMeta,
  Scoreboard,
} from "./Elements";
import { useRoom } from "./useRoom";

function StarPath({ path }: { path: number[] }) {
  const points = Array.from({ length: 6 }, (_, i) => ({
    x: 50 + 38 * Math.sin((i * Math.PI) / 3),
    y: 50 - 38 * Math.cos((i * Math.PI) / 3),
  }));
  return (
    <div className="tg-stars" aria-label="별을 이은 순서">
      {points.map(({ x, y }, i) => (
        <b
          key={i}
          className={path.includes(i) ? "on" : ""}
          style={{ left: x + "%", top: y + "%" }}
        >
          {i + 1}
        </b>
      ))}
      {path.slice(1).map((to, i) => {
        const from = points[path[i]];
        const dx = points[to].x - from.x,
          dy = points[to].y - from.y;
        return (
          <span
            key={i}
            style={{
              left: from.x + "%",
              top: from.y + "%",
              width: Math.hypot(dx, dy) + "%",
              transform: "rotate(" + Math.atan2(dy, dx) + "rad)",
            }}
          />
        );
      })}
    </div>
  );
}

function Controls({
  board,
  choose,
  pending,
  live,
}: {
  board: Board;
  choose: (n: number) => void;
  pending: number | null;
  live: boolean;
}) {
  return (
    <div className="tg-board">
      <h2 aria-live="polite">{board.prompt}</h2>
      {board.hint && <p>{board.hint}</p>}
      {board.cells && (
        <div
          className="tg-cells"
          style={{ gridTemplateColumns: "repeat(" + board.width + ",1fr)" }}
        >
          {board.cells.map((cell, i) => (
            <span key={i} data-cell={cell}>
              {cell}
            </span>
          ))}
        </div>
      )}
      {board.path && <StarPath path={board.path} />}
      <div
        className="tg-keys"
        data-columns={board.columns ?? 2}
        style={{
          gridTemplateColumns:
            "repeat(" + (board.columns ?? 2) + ",minmax(0,1fr))",
        }}
      >
        {board.choices.map((choice, i) => (
          <button
            key={i}
            disabled={!live || board.disabled?.includes(i)}
            className={pending === i || board.selected === i ? "chosen" : ""}
            onClick={() => choose(i)}
          >
            {choice}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PlayerScreen({ code }: { code: string }) {
  const {
    state,
    entry,
    join,
    choose,
    remaining,
    lastAction,
    status,
    command,
    busy,
    error,
    terminal,
  } = useRoom(code, "player");
  const [changing, setChanging] = useState(false);
  if (terminal || (!state && !entry)) return <Message text={error} />;
  const current = state ?? entry!;
  if (current.phase === "closed" && !state)
    return <Message text="종료된 게임방입니다." />;
  const game = state?.round ? gameById(state.round.game) : null;
  const player = state?.me;
  const team = player && state?.teams[player.team];
  const inGame = current.phase === "playing" || current.phase === "countdown";
  const selecting =
    !player || (!inGame && changing && current.phase !== "closed");
  return (
    <>
      <Header>
        {state ? <Connection status={status} /> : <strong>방 {code}</strong>}
      </Header>
      <div className="tg-mobile tg-stack">
        {error && (
          <p className="tg-error" role="alert">
            {error}
          </p>
        )}
        {selecting ? (
          <div className="tg-stack">
            <h1>우리 팀을 고르세요</h1>
            <p>
              {inGame
                ? "다음 경기부터 참여할 수 있어요."
                : "팀을 선택하면 바로 입장합니다."}
            </p>
            {current.teams.map((t, i) => (
              <button
                className="tg-btn tg-team"
                key={i}
                disabled={busy || (!!state && status !== "live")}
                onClick={async () => {
                  await join(i);
                  setChanging(false);
                }}
              >
                <Dot i={i} />
                <strong>{t.name}</strong>
                <span>{t.connected ?? t.count}명</span>
                {player?.team === i ? <Check /> : <ArrowRight />}
              </button>
            ))}
          </div>
        ) : (
          state &&
          player &&
          team && (
            <>
              <div className="tg-me">
                <Dot i={player.team} />
                <b>
                  {team.name} · {player.number}번
                </b>
                {inGame ? (
                  <span className="tg-time">
                    <Timer size={18} />
                    {remaining}초
                  </span>
                ) : (
                  current.phase !== "closed" && (
                    <button
                      className="tg-text"
                      disabled={status !== "live"}
                      onClick={() => setChanging(true)}
                    >
                      <Repeat2 />팀 변경
                    </button>
                  )
                )}
              </div>
              {current.phase === "lobby" && (
                <div className="tg-sheet tg-stack tg-wait">
                  <Check size={48} />
                  <h2>입장 완료</h2>
                  <p>진행자가 게임을 선택하면 여기에 표시됩니다.</p>
                </div>
              )}
              {current.phase === "briefing" && game && (
                <div className="tg-sheet">
                  <Artwork id={game.id} />
                  <div className="tg-stack tg-description">
                    <h2>{game.name}</h2>
                    <p>{game.rule}</p>
                    <GameMeta game={game} />
                    {game.mode === "대표" &&
                      (player.representative ? (
                        <b className="tg-me">
                          <Crown />
                          이번 경기의 대표예요
                        </b>
                      ) : (
                        <button
                          className="tg-btn"
                          disabled={busy || status !== "live"}
                          onClick={() => command("represent")}
                        >
                          <Crown />
                          제가 대표할게요
                        </button>
                      ))}
                    <p className="tg-fine">
                      진행자가 시작하면 자동으로 넘어갑니다.
                    </p>
                  </div>
                </div>
              )}
              {current.phase === "countdown" && (
                <div className="tg-countdown">{remaining || "시작!"}</div>
              )}
              {current.phase === "playing" && player.board && (
                <div className="tg-sheet tg-play">
                  <div className="tg-heading">
                    <h3>{game?.name}</h3>
                    <b>{team.label}</b>
                  </div>
                  <Controls
                    board={player.board}
                    choose={choose}
                    pending={lastAction?.cover === undefined ? lastAction?.action ?? null : null}
                    live={status === "live" && !lastAction}
                  />
                </div>
              )}
              {current.phase === "playing" && player.covers?.map(({ seat, board }) => (
                <div className="tg-sheet tg-play" key={seat}>
                  <h3>{game?.mode === "대표" ? "대표" : seat + 1 + "번"} 대신 진행</h3>
                  <Controls
                    board={board}
                    choose={(action) => choose(action, seat)}
                    pending={lastAction?.cover === seat ? lastAction.action : null}
                    live={status === "live" && !lastAction}
                  />
                </div>
              ))}
              {(current.phase === "results" || current.phase === "closed") && (
                <div className="tg-sheet">
                  <Scoreboard state={state} />
                </div>
              )}
            </>
          )
        )}
      </div>
    </>
  );
}
