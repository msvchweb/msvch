"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Minus,
  Plus,
  MonitorPlay,
  Play,
  UsersRound,
  Flag,
  X,
} from "lucide-react";
import { games, modes, gameById } from "../../../shared/teamgame/catalog";
import { reconnectGraceMs } from "../../../shared/teamgame/protocol";
import {
  request,
  GameRequestError,
  errorMessage,
} from "@/lib/teamgame/connection";
import {
  Artwork,
  Header,
  Connection,
  Dot,
  Message,
  GameMeta,
  Qr,
  Scoreboard,
  History,
} from "./Elements";
import { useRoom } from "./useRoom";

function CreateRoom({ game, initial }: { game: number; initial: string[] }) {
  const router = useRouter();
  const [teams, setTeams] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const id = useRef("");
  const defaults = [
    "하늘팀",
    "노을팀",
    "새싹팀",
    "보라팀",
    "햇살팀",
    "바다팀",
    "꽃잎팀",
    "은하팀",
  ];
  function update(names: string[]) {
    id.current = "";
    setTeams(names);
    setError("");
  }
  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const names = teams.map((name) => name.trim());
    if (names.includes("") || new Set(names).size !== names.length) {
      setError("팀 이름은 서로 다르게 입력해 주세요.");
      return;
    }
    setBusy(true);
    try {
      id.current ||= crypto.randomUUID();
      const result = await request<{ code: string }>("", {
        teams: names,
        requestId: id.current,
        game,
      });
      sessionStorage.removeItem("teamgame-draft");
      router.push("/teamgame?room=" + result.code);
    } catch (e) {
      if (e instanceof GameRequestError && e.status === 401) {
        sessionStorage.setItem(
          "teamgame-draft",
          JSON.stringify({ teams, game }),
        );
        router.push("/login?next=/teamgame");
      } else {
        setError(errorMessage(e));
        setBusy(false);
      }
    }
  }
  return (
    <form className="tg-stack tg-create" onSubmit={create}>
      <div className="tg-heading">
        <h2>팀 구성</h2>
        <div className="tg-stepper">
          <button
            disabled={busy || teams.length === 2}
            type="button"
            aria-label="팀 줄이기"
            onClick={() => update(teams.slice(0, -1))}
          >
            <Minus />
          </button>
          <b>{teams.length}팀</b>
          <button
            disabled={busy || teams.length === 8}
            type="button"
            aria-label="팀 늘리기"
            onClick={() => update([...teams, defaults[teams.length]])}
          >
            <Plus />
          </button>
        </div>
      </div>
      <div className="tg-fields">
        {teams.map((name, i) => (
          <label key={i}>
            <Dot i={i} />
            <input
              aria-label={i + 1 + "팀 이름"}
              maxLength={14}
              value={name}
              disabled={busy}
              required
              onChange={(event) =>
                update(
                  teams.map((value, num) =>
                    i === num ? event.target.value : value,
                  ),
                )
              }
            />
          </label>
        ))}
      </div>
      {error && (
        <p className="tg-error" role="alert">
          {error}
        </p>
      )}
      <button className="tg-btn tg-primary" disabled={busy}>
        {busy ? "연결 중…" : "게임방 만들기"}
        <ArrowRight />
      </button>
      <p className="tg-fine">진행자는 교회 운영진 계정으로 로그인해 주세요.</p>
    </form>
  );
}

const subscribe = () => () => {};
function readDraft(value: string) {
  try {
    const saved = JSON.parse(value);
    if (
      Array.isArray(saved.teams) &&
      saved.teams.every((s: unknown) => typeof s === "string") &&
      saved.teams.length >= 2 &&
      saved.teams.length <= 8 &&
      games.some((g) => g.id === saved.game)
    ) {
      return { teams: saved.teams as string[], game: Number(saved.game) };
    }
  } catch {
    /* Missing or expired draft. */
  }
  return { teams: ["하늘팀", "노을팀", "새싹팀", "보라팀"], game: 2 };
}
export function HostConsole({ code }: { code: string }) {
  const draft = useSyncExternalStore(
    subscribe,
    () => (code ? "" : (sessionStorage.getItem("teamgame-draft") ?? "")),
    () => "",
  );
  return <ConsoleBody key={draft} code={code} initial={readDraft(draft)} />;
}
function ConsoleBody({
  code,
  initial,
}: {
  code: string;
  initial: { game: number; teams: string[] };
}) {
  const { state, command, remaining, busy, status, error, terminal } = useRoom(
    code,
    "host",
  );
  const panel = useRef<HTMLElement>(null);
  function select(id: number) {
    if (state) void command("select", id);
    else setSelected(id);
    if (window.matchMedia("(max-width:790px)").matches) {
      panel.current?.scrollIntoView({
        block: "end",
        behavior: window.matchMedia("(prefers-reduced-motion:reduce)").matches
          ? "instant"
          : "smooth",
      });
    } else if (panel.current)
      panel.current.scrollTop = state ? panel.current.scrollHeight : 0;
  }
  const [filter, setFilter] = useState("전체");
  const [selected, setSelected] = useState(initial.game);
  const filtered = games.filter(
    (game) => filter === "전체" || game.mode === filter,
  );
  const active = state?.phase === "playing" || state?.phase === "countdown";
  const game = gameById(state?.round?.game ?? selected);
  const canStart =
    state?.phase === "briefing" &&
    state.teams.every((team) => (team.connected ?? team.count) >= game.min);
  const connected = !busy && status === "live";
  if (code && (!state || terminal)) return <Message text={error} />;
  return (
    <>
      <Header>
        {code ? (
          <div className="tg-actions">
            <Connection status={status} />
            <a
              className="tg-btn tg-mini"
              href={"/teamgame/display/" + code}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MonitorPlay />빔 화면 열기
            </a>
          </div>
        ) : null}
      </Header>
      {state && state.phase === "closed" ? (
        <div className="tg-width tg-finish tg-stack">
          <h1>경기가 끝났어요</h1>
          <Scoreboard state={state} />
          <History state={state} />
          <a className="tg-btn tg-primary" href="/teamgame">
            새 경기 준비
          </a>
        </div>
      ) : (
        <div className="tg-width tg-host">
          <section className="tg-library">
            <div className="tg-heading">
              <h1>게임 고르기</h1>
              <span className="tg-count">{filtered.length}종</span>
            </div>
            <div className="tg-tabs" aria-label="참여 방식">
              {["전체", ...modes].map((mode) => (
                <button
                  key={mode}
                  aria-pressed={filter === mode}
                  onClick={() => setFilter(mode)}
                >
                  {mode}
                </button>
              ))}
            </div>
            <div className="tg-grid">
              {filtered.map((g) => (
                <button
                  className="tg-card"
                  key={g.id}
                  aria-pressed={game.id === g.id}
                  disabled={Boolean(code) && (!connected || active)}
                  onClick={() => select(g.id)}
                >
                  <Artwork id={g.id} />
                  {game.id === g.id && (
                    <span className="tg-check">
                      <Check size={17} strokeWidth={3} />
                    </span>
                  )}
                  <span className="tg-caption">
                    <strong>{g.name}</strong>
                    <span>
                      {g.mode} · {g.seconds}초
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>
          <aside className="tg-sheet tg-panel" ref={panel}>
            {state && (
              <>
                <Qr code={code} />
                <Scoreboard state={state} />
              </>
            )}
            {(!state || state.round) && (
              <div className="tg-preview">
                {!state && <Artwork id={game.id} />}
                <div className="tg-description">
                  <div className="tg-heading">
                    <h2>{game.name}</h2>
                    <span className="tg-mode">{game.mode}</span>
                  </div>
                  <p>{game.rule}</p>
                  <GameMeta game={game} />
                </div>
              </div>
            )}
            {!state ? (
              <CreateRoom initial={initial.teams} game={selected} />
            ) : (
              <div className="tg-stack tg-controls">
                {error && (
                  <p role="alert" className="tg-error">
                    {error}
                  </p>
                )}
                {!!state.offline?.length && (
                  <div className="tg-stack">
                    <p className="tg-fine">
                      {active
                        ? `연결이 끊긴 지 ${reconnectGraceMs / 1000}초가 지나면 같은 팀원이 빈 역할을 대신할 수 있어요.`
                        : "연결된 인원만 경기 시작 인원에 포함됩니다."}
                    </p>
                    {state.offline.map(({ team, number, removable }) => {
                      const name = state.teams[team].name + " " + number + "번";
                      return (
                        <div className="tg-heading" key={team + "-" + number}>
                          <span>{name} · {removable ? "연결 끊김" : "연결 대기"}</span>
                          {removable && !active && (
                            <button
                              className="tg-text"
                              disabled={!connected}
                              aria-label={name + " 제외"}
                              onClick={() => {
                                if (confirm(name + "을 참가 명단에서 제외할까요?"))
                                  void command("removeOffline", undefined, { team, number });
                              }}
                            >
                              제외
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {state.phase === "lobby" && (
                  <p>게임을 골라 참가자에게 규칙을 보여 주세요.</p>
                )}
                {state.phase === "briefing" && (
                  <>
                    {!canStart && (
                      <p className="tg-fine">
                        <UsersRound size={16} /> 모든 팀에 {game.min}명 이상
                        필요해요.
                      </p>
                    )}
                    <button
                      className="tg-btn tg-primary"
                      disabled={!connected || !canStart}
                      onClick={() => command("start")}
                    >
                      <Play />
                      경기 시작
                    </button>
                  </>
                )}
                {active && (
                  <>
                    <h2>
                      {state.phase === "countdown" ? "시작까지 " : "남은 시간 "}
                      {remaining}초
                    </h2>
                    <button
                      className="tg-btn"
                      disabled={!connected}
                      onClick={() => {
                        if (
                          confirm(
                            "이번 경기를 취소하고 준비 화면으로 돌아갈까요?",
                          )
                        )
                          void command("cancel");
                      }}
                    >
                      <X />
                      이번 경기 취소
                    </button>
                  </>
                )}
                {state.phase === "results" && (
                  <button
                    className="tg-btn tg-primary"
                    disabled={!connected}
                    onClick={() => command("select", game.id)}
                  >
                    한 번 더 준비
                  </button>
                )}
                <History state={state} />
                {!active && (
                  <button
                    className="tg-text"
                    disabled={!connected}
                    onClick={() => {
                      if (confirm("행사를 종료하고 최종 순위를 발표할까요?"))
                        void command("close");
                    }}
                  >
                    <Flag />
                    행사 종료
                  </button>
                )}
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
