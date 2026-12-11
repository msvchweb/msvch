import { games, gameById } from "../../../shared/teamgame/catalog";
import {
  maxPlayers,
  reconnectGraceMs,
  type Board,
  type Command,
  type Input,
  type Snapshot,
  type Result,
  type Role,
} from "../../../shared/teamgame/protocol";
import { fresh, type Play, wait } from "./games/rules";
import { rules } from "./games";

export interface Actor {
  role: Role;
  id: string;
}
interface Player {
  id: string;
  team: number;
  seq: number;
  offline?: { since: number; expired: boolean };
}
interface Match {
  id: string;
  game: number;
  startAt: number;
  endAt: number;
  seats: string[][];
  // Includes the non-playing members of representative games. Never add late arrivals.
  members?: string[][];
  plays: Play[];
}
export interface Room {
  teams: string[];
  owner: string;
  creation: string;
  players: Player[];
  representatives: string[];
  phase: Snapshot["phase"];
  revision: number;
  serial: number;
  round: Match | null;
  history: Snapshot["history"];
  receipts: string[];
}

export class GameError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function newRoom(
  owner: string,
  creation: string,
  teams: string[],
): Room {
  return {
    teams,
    owner,
    creation,
    players: [],
    representatives: [],
    phase: "lobby",
    revision: 0,
    serial: 0,
    round: null,
    history: [],
    receipts: [],
  };
}

function roster(room: Room, team: number, onlineOnly = false) {
  return room.players
    .filter((p) => p.team === team && (!onlineOnly || !p.offline))
    .map((p) => p.id);
}

export function updatePresence(room: Room, online: Set<string>, now: number) {
  let changed = false;
  for (const p of room.players) {
    if (online.has(p.id)) {
      if (!p.offline) continue;
      delete p.offline;
    } else {
      if (p.offline) continue;
      p.offline = { since: now, expired: false };
    }
    changed = true;
  }
  if (changed) room.revision++;
}

function representativeFor(room: Room, team: number) {
  const online = roster(room, team, true);
  const current = room.representatives[team];
  return online.includes(current) ? current : online[0];
}

// Keep the original seat, choices and score. Both the board and the input
// validator use this mapping, so a reconnect immediately revokes a substitute.
function coveredSeats(room: Room, match: Match, player: Player): number[] {
  const { team, id } = player;
  const seats = match.seats[team];
  const members = match.members?.[team] ?? seats;
  const players = new Map(room.players.map((p) => [p.id, p]));
  const online = members.filter((key) => !players.get(key)?.offline);
  const index = online.indexOf(id);
  if (index < 0) return [];
  const missing = seats.flatMap((key, seat) =>
    players.get(key)?.offline?.expired ? [seat] : [],
  );
  return missing.filter((_, i) => i % online.length === index);
}

export function join(room: Room, id: string, team: number) {
  if (!room.teams[team] || room.phase === "closed")
    throw new GameError(409, "참가할 수 없는 팀입니다.");
  const player = room.players.find((p) => p.id === id);
  if (player) {
    if (player.team === team) return;
    if (room.phase === "countdown" || room.phase === "playing")
      throw new GameError(409, "다음 경기에서 팀을 바꿔 주세요.");
    const old = player.team;
    player.team = team;
    if (room.representatives[old] === id)
      room.representatives[old] = roster(room, old)[0] ?? "";
  } else {
    if (room.players.length >= maxPlayers)
      throw new GameError(409, "방이 가득 찼습니다.");
    room.players.push({ id, team, seq: 0 });
  }
  if (!room.representatives[team]) room.representatives[team] = id;
  room.revision++;
}

export function label(game: number, play: Play) {
  const rule = rules[game];
  return rule.label?.(play) ?? play.score + rule.unit;
}

export function ranking(match: Match): Result[] {
  const rows = match.plays.map((play, team) => ({ team, play }));
  rows.sort(
    (a, b) =>
      b.play.score - a.play.score || b.play.secondary - a.play.secondary,
  );
  let rank = 0;
  return rows.map(({ team, play }, index) => {
    const prev = rows[index - 1]?.play;
    if (!prev || play.score !== prev.score || play.secondary !== prev.secondary)
      rank = index + 1;
    return {
      team,
      rank,
      points: [10, 7, 5][rank - 1] ?? 3,
      label: label(match.game, play),
    };
  });
}

export function advance(room: Room, now: number) {
  for (const { offline } of room.players) {
    if (offline && !offline.expired && now >= offline.since + reconnectGraceMs) {
      offline.expired = true;
      room.revision++;
    }
  }
  const match = room.round;
  if (!match) return;
  if (room.phase === "countdown" && now >= match.startAt) {
    room.phase = "playing";
    room.revision++;
  }
  if (room.phase !== "playing") return;
  for (const play of match.plays) {
    if (!play.done)
      rules[match.game].advance?.(
        play,
        Math.min(now, match.endAt) - match.startAt,
      );
  }
  if (now < match.endAt && !match.plays.every((play) => play.done)) return;
  room.phase = "results";
  room.revision++;
  room.history.push({
    id: match.id,
    game: match.game,
    results: ranking(match),
  });
}

function briefing(game: number): Match {
  return {
    id: crypto.randomUUID(),
    game,
    startAt: 0,
    endAt: 0,
    seats: [],
    plays: [],
  };
}

export function control(
  room: Room,
  actor: Actor,
  command: Command,
  now: number,
) {
  const host = actor.role === "host" && room.owner === actor.id;
  const player = room.players.find(
    (p) => actor.role === "player" && p.id === actor.id,
  );
  if (!(command.type === "represent" ? !!player : host))
    throw new GameError(403, "이 방의 진행 권한이 없습니다.");
  const key = actor.id + ":" + command.requestId;
  if (room.receipts.includes(key)) return;
  advance(room, now);
  if (room.phase === "closed" || room.revision !== command.expectedRevision)
    throw new GameError(409, "방 상태가 바뀌었습니다. 다시 확인해 주세요.");
  const active = room.phase === "countdown" || room.phase === "playing";
  const round = room.round;
  switch (command.type) {
    case "select":
      if (
        active ||
        !games.some((g) => g.id === command.game) ||
        !rules[command.game!]
      )
        throw new GameError(409, "지금은 선택할 수 없습니다.");
      room.round = briefing(command.game!);
      room.phase = "briefing";
      break;
    case "represent":
      if (
        !player ||
        player.offline ||
        room.phase !== "briefing" ||
        !round ||
        gameById(round.game).mode !== "대표"
      )
        throw new GameError(409, "대표 선정 시간이 아닙니다.");
      room.representatives[player.team] = player.id;
      break;
    case "removeOffline": {
      const target = command.member;
      if (active || !target)
        throw new GameError(409, "경기 사이에만 참가자를 제외할 수 있습니다.");
      const id = roster(room, target.team)[target.number - 1];
      const member = room.players.find((p) => p.id === id);
      if (!member?.offline?.expired)
        throw new GameError(409, "재접속 대기 중이거나 이미 연결된 참가자입니다.");
      room.players = room.players.filter((p) => p.id !== id);
      if (room.representatives[target.team] === id)
        room.representatives[target.team] = representativeFor(room, target.team) ?? "";
      break;
    }
    case "start": {
      if (!round || room.phase !== "briefing")
        throw new GameError(409, "게임을 먼저 선택해 주세요.");
      const game = gameById(round.game);
      const teams = room.teams.map((_, i) => roster(room, i, true));
      if (teams.some((team) => team.length < game.min))
        throw new GameError(
          409,
          "각 팀에 최소 " + game.min + "명이 필요합니다.",
        );
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      round.members = teams;
      round.seats =
        game.mode === "대표"
          ? teams.map((_, i) => [representativeFor(room, i)])
          : teams;
      round.plays = round.seats.map((t) => fresh(t.length, seed));
      room.players.forEach((p) => {
        p.seq = 0;
      });
      round.startAt = now + 3000;
      round.endAt = round.startAt + game.seconds * 1000;
      room.phase = "countdown";
      break;
    }
    case "cancel":
      if (!active || !round)
        throw new GameError(409, "진행 중인 경기가 없습니다.");
      room.round = briefing(round.game);
      room.phase = "briefing";
      break;
    case "close":
      room.phase = "closed";
      room.round = null;
      break;
  }
  room.revision++;
  room.receipts.push(key);
  if (room.receipts.length > 128) room.receipts.shift();
}

export function playInput(room: Room, actor: Actor, event: Input, now: number) {
  advance(room, now);
  const match = room.round;
  if (
    !match ||
    room.phase !== "playing" ||
    match.id !== event.roundId ||
    actor.role !== "player"
  )
    return false;
  const p = room.players.find((member) => member.id === actor.id);
  if (!p || p.offline || event.seq !== p.seq + 1) return false;
  if (event.cover !== undefined && !coveredSeats(room, match, p).includes(event.cover))
    return false;
  const seat = event.cover ?? match.seats[p.team].indexOf(p.id);
  const play = match.plays[p.team];
  if (seat < 0 || play.done) return false;
  const rule = rules[match.game];
  const board = rule.board(play, seat);
  if (
    (board.step ?? play.stage) !== event.step ||
    !board.choices[event.action] ||
    board.disabled?.includes(event.action)
  )
    return false;
  p.seq = event.seq;
  rule.choose(play, seat, event.action, now - match.startAt);
  advance(room, now);
  return true;
}

export function snapshot(room: Room, actor: Actor, now: number): Snapshot {
  const { phase, revision, serial, round, history } = room;
  const teams = room.teams.map((name, i) => {
    const play = round?.plays[i];
    const total = history.reduce(
      (sum, r) => sum + (r.results.find((row) => row.team === i)?.points ?? 0),
      0,
    );
    return {
      name,
      count: roster(room, i).length,
      connected: roster(room, i, true).length,
      total,
      score: play?.score ?? 0,
      label: round && play ? label(round.game, play) : "",
    };
  });
  const result: Snapshot = {
    phase,
    revision,
    serial,
    teams,
    serverNow: now,
    history,
    round: round && {
      id: round.id,
      game: round.game,
      startAt: round.startAt,
      endAt: round.endAt,
    },
  };
  if (actor.role === "host" && actor.id === room.owner) {
    result.offline = room.players.flatMap((p) =>
      p.offline ? [{
        team: p.team,
        number: roster(room, p.team).indexOf(p.id) + 1,
        removable: p.offline.expired,
      }] : [],
    );
  }
  const p = room.players.find(
    (player) => actor.role === "player" && player.id === actor.id,
  );
  if (p) {
    const active = phase === "playing" || phase === "countdown";
    const members = active && round?.members?.[p.team];
    const number = (members || roster(room, p.team)).indexOf(p.id) + 1;
    const representative = active && round && gameById(round.game).mode === "대표"
      ? round.seats[p.team][0] === p.id
      : representativeFor(room, p.team) === p.id;
    result.me = {
      team: p.team,
      number: number || roster(room, p.team).indexOf(p.id) + 1,
      representative,
      seq: p.seq,
    };
    if (round && phase === "playing") {
      const seat = round.seats[p.team].indexOf(p.id);
      const play = round.plays[p.team];
      const boardFor = (index: number): Board => {
        const board = rules[round.game].board(play, index);
        return {
          ...board,
          step: board.step ?? play.stage,
          hint: [play.note, board.hint].filter(Boolean).join(" · "),
        };
      };
      if (!play.done && !p.offline) {
        const covers = coveredSeats(room, round, p);
        if (covers.length)
          result.me.covers = covers.map((seat) => ({ seat, board: boardFor(seat) }));
      }
      if (seat < 0)
        result.me.board = wait(
          result.me.covers?.length
            ? "대표 선수를 대신해 주세요"
            : gameById(round.game).mode === "대표" && (!members || members.includes(p.id))
            ? "대표 선수를 응원해 주세요"
            : "다음 경기부터 함께해요",
          result.me.covers?.length ? "" : undefined,
        );
      else if (play.done)
        result.me.board = wait(
          "우리 팀 완료!",
          "다른 팀의 경기를 기다리고 있어요.",
        );
      else result.me.board = boardFor(seat);
    }
  }
  return result;
}
