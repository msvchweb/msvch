import { describe, expect, it } from "vitest";
import { games } from "../../../shared/teamgame/catalog";
import type { Command, Input } from "../../../shared/teamgame/protocol";
import { rules } from "../src/games";
import { fresh, sample } from "../src/games/rules";
import {
  advance,
  control,
  join,
  newRoom,
  playInput,
  ranking,
  snapshot,
  updatePresence,
  type Actor,
  type Room,
} from "../src/state";

const host: Actor = { id: "owner", role: "host" };
const display: Actor = { id: "", role: "display" };
const player = (team: number, index = 0): Actor => ({
  role: "player",
  id: "phone-" + team + "-" + index,
});
function command(r: Room, type: Command["type"], game?: number): Command {
  return {
    type,
    game,
    requestId: crypto.randomUUID(),
    expectedRevision: r.revision,
  };
}
function prepare(game: number, sizes = [3, 3]) {
  const r = newRoom(
    host.id,
    "creation",
    sizes.map((_, i) => "팀" + i),
  );
  sizes.forEach((n, t) => {
    for (let i = 0; i < n; i++) join(r, player(t, i).id, t);
  });
  control(r, host, command(r, "select", game), 0);
  return r;
}
function start(r: Room) {
  control(r, host, command(r, "start"), 0);
  expect(r.phase).toBe("countdown");
  advance(r, 3000);
  expect(r.phase).toBe("playing");
}
function inputFor(r: Room, p: Actor, action: number): Input {
  const s = snapshot(r, p, 3000);
  return {
    type: "input",
    roundId: s.round!.id,
    seq: s.me!.seq + 1,
    step: s.me!.board!.step!,
    action,
  };
}

describe("game contract", () => {
  it("registers exactly 25 games and their rules", () => {
    const ids = Array.from({ length: 25 }, (_, i) => i + 1);
    expect(games.map((g) => g.id).sort((a, b) => a - b)).toEqual(ids);
    expect(Object.keys(rules).map(Number)).toEqual(ids);
  });
  it.each(games)(
    "$id $name accepts input from both teams and scores once",
    (game) => {
      const room = prepare(game.id);
      start(room);
      const match = room.round!;
      expect(match.endAt).toBe(3000 + game.seconds * 1000);
      expect(match.plays[0].seed).toBe(match.plays[1].seed);
      for (const team of [0, 1]) {
        let accepted = 0;
        for (let seat = 0; seat < 3; seat++) {
          const p = player(team, seat);
          const board = snapshot(room, p, 3000).me!.board!;
          const choice = board.choices.findIndex(
            (_, i) => !board.disabled?.includes(i),
          );
          if (choice < 0) continue;
          const input = inputFor(room, p, choice);
          expect(playInput(room, p, { ...input, action: 99 }, 3000)).toBe(
            false,
          );
          expect(playInput(room, p, input, 3000)).toBe(true);
          expect(playInput(room, p, input, 3000)).toBe(false);
          accepted++;
        }
        expect(accepted).toBeGreaterThan(0);
      }
      const publicState = snapshot(room, display, 3100);
      expect(publicState.me).toBeUndefined();
      expect(JSON.stringify(publicState)).not.toMatch(
        /phone-|owner|seed|choices|votes|tiles|prompt/,
      );
      const resumed = structuredClone(room);
      advance(resumed, match.endAt + 5000);
      advance(room, match.endAt);
      advance(room, match.endAt + 1000);
      expect(room.phase).toBe("results");
      expect(room.history).toHaveLength(1);
      expect(room.history).toEqual(resumed.history);
      expect(room.history[0].results).toHaveLength(2);
      for (const t of snapshot(room, display, match.endAt).teams) {
        expect(Number.isFinite(t.score)).toBe(true);
        expect(t.total).toBeGreaterThan(0);
      }
    },
  );
  it("keeps equal balance time for unequal teams across a wind change", () => {
    const r = prepare(2, [2, 4]);
    start(r);
    for (const p of r.players) {
      const actor = player(p.team, r.round!.seats[p.team].indexOf(p.id));
      const choice = r.round!.seats[p.team].indexOf(p.id) < 2 ? 2 : 1;
      playInput(r, actor, inputFor(r, actor, choice), 3000);
    }
    advance(r, 10400);
    expect(r.round!.plays.map((p) => p.score)).toEqual([5000, 5000]);
  });
  it("accepts only the elected representative and uses fewer turns to break ties", () => {
    const r = prepare(8);
    control(r, player(0, 1), command(r, "represent"), 0);
    start(r);
    const input = inputFor(r, player(0, 1), 0);
    expect(playInput(r, player(0), input, 3000)).toBe(false);
    expect(playInput(r, player(0, 1), input, 3000)).toBe(true);
    expect(ranking(r.round!)[0].team).toBe(1);
  });
  it("rotates station duties after a parcel", () => {
    const r = prepare(18);
    start(r);
    const play = r.round!.plays[0];
    for (const n of [0, 1])
      playInput(
        r,
        player(0, n),
        inputFor(r, player(0, n), sample(play, 2, n)),
        3500,
      );
    advance(r, 8000);
    expect(play.score).toBe(1);
    expect(snapshot(r, player(0), 8000).me!.board!.choices).toHaveLength(0);
    expect(snapshot(r, player(0, 2), 8000).me!.board!.choices).toHaveLength(2);
  });
  it("every map puzzle has a valid vertical and horizontal crease", () => {
    const p = fresh(1, 0);
    const game = rules[7];
    for (let i = 0; i < 8; i++) {
      const cells = game.board(p, 0).cells!;
      const [a, b] = ["A", "B"].map((v) => cells.indexOf(v));
      game.choose(p, 0, ((a % 4) + (b % 4) - 1) / 2, 0);
      game.choose(p, 0, (Math.floor(a / 4) + Math.floor(b / 4) - 1) / 2 + 3, 0);
      expect(p.score).toBe(i + 1);
    }
    expect(p.done).toBe(true);
  });
  it("only individual phones see their cipher clues", () => {
    const r = prepare(11, [2, 2]);
    start(r);
    expect(snapshot(r, player(0), 3000).me!.board!.prompt).not.toContain("2번");
    expect(snapshot(r, player(0, 1), 3000).me!.board!.prompt).toContain("2번");
    expect(JSON.stringify(snapshot(r, host, 3000))).not.toContain("단서");
  });
});

describe("room lifecycle", () => {
  function disconnect(room: Room, id: string, now: number) {
    updatePresence(room, new Set(room.players.map((p) => p.id).filter((p) => p !== id)), now);
  }

  it("counts connected players, reserves a seat, and only lets the owner release it after grace", () => {
    const room = prepare(2, [2, 2]);
    disconnect(room, player(0).id, 0);
    expect(snapshot(room, host, 0).teams[0].connected).toBe(1);
    expect(snapshot(room, display, 0).offline).toBeUndefined();
    expect(() => control(room, host, command(room, "start"), 1)).toThrow();
    const remove = () => ({
      ...command(room, "removeOffline"),
      member: { team: 0, number: 1 },
    });
    expect(() => control(room, host, remove(), 9999)).toThrow();
    advance(room, 10000);
    expect(() => control(room, player(0, 1), remove(), 10000)).toThrow();
    const stale = remove();
    updatePresence(room, new Set(room.players.map((p) => p.id)), 10001);
    expect(() => control(room, host, stale, 10001)).toThrow();
    disconnect(room, player(0).id, 11000);
    advance(room, 21000);
    control(room, host, remove(), 21000);
    expect(room.players).toHaveLength(3);
    expect(room.representatives[0]).toBe(player(0, 1).id);
  });

  it("uses only the active roster and keeps its numbers stable on a late return", () => {
    const room = prepare(1);
    disconnect(room, player(0).id, 0);
    start(room);
    updatePresence(room, new Set(room.players.map((p) => p.id)), 3500);
    expect(snapshot(room, player(0, 1), 3500).me?.number).toBe(1);
    expect(snapshot(room, player(0), 3500).me?.board?.choices).toEqual([]);
    expect(room.round?.seats[0]).toEqual([player(0, 1).id, player(0, 2).id]);
  });

  it.each([21, 23])("continues game %i after a voter leaves, without fabricating votes", (game) => {
    const room = prepare(game, [2, 2]);
    start(room);
    const actor = player(0);
    disconnect(room, player(0, 1).id, 3000);
    expect(playInput(room, actor, inputFor(room, actor, 0), 3100)).toBe(true);
    const vote = { ...inputFor(room, actor, 1), cover: 1 };
    expect(playInput(room, actor, vote, 12999)).toBe(false);
    expect(room.round?.plays[0].stage).toBe(0);
    advance(room, 13000);
    expect(snapshot(room, actor, 13000).me?.covers?.[0].seat).toBe(1);
    expect(playInput(room, player(1), { ...vote, seq: 1 }, 13000)).toBe(false);
    expect(playInput(room, actor, vote, 13000)).toBe(true);
    expect(room.round?.plays[0].stage).toBe(1);
    updatePresence(room, new Set(room.players.map((p) => p.id)), 13100);
    expect(snapshot(room, actor, 13100).me?.covers).toBeUndefined();
    expect(playInput(room, actor, { ...vote, step: 1, seq: 3 }, 13100)).toBe(false);
    expect(playInput(room, player(0, 1), inputFor(room, player(0, 1), 2), 13100)).toBe(true);
  });

  it("hands off a turn only to the assigned teammate and never to a late arrival", () => {
    const room = prepare(1);
    start(room);
    disconnect(room, player(0).id, 3000);
    join(room, "late", 0);
    advance(room, 13000);
    const event = { ...inputFor(room, player(0, 1), 0), cover: 0 };
    expect(playInput(room, player(0, 2), event, 13000)).toBe(false);
    expect(playInput(room, { id: "late", role: "player" }, event, 13000)).toBe(false);
    expect(playInput(room, player(0, 1), event, 13000)).toBe(true);
    expect(room.round?.plays[0].stage).toBe(1);
  });

  it.each(games)("preserves the original seat's choices and scoring in $name", (game) => {
    const room = prepare(game.id, [2, 2]);
    start(room);
    const original = structuredClone(room);
    const missing = player(0);
    const substitute = player(0, 1);
    disconnect(room, missing.id, 3000);
    const now = 13000;
    advance(room, now);
    advance(original, now);
    const expected = snapshot(original, missing, now).me!.board!;
    const actual = snapshot(room, substitute, now).me!.covers!;
    expect(actual).toEqual([{ seat: 0, board: expected }]);
    const action = expected.choices.findIndex((_, i) => !expected.disabled?.includes(i));
    if (action < 0) return;
    const event = inputFor(original, missing, action);
    expect(playInput(original, missing, event, now)).toBe(true);
    expect(playInput(room, substitute, { ...event, cover: 0 }, now)).toBe(true);
    expect(room.round!.plays[0]).toEqual(original.round!.plays[0]);
  });

  it("uses a connected representative and restores their own progress after a short interruption", () => {
    const room = prepare(8);
    disconnect(room, player(0).id, 0);
    start(room);
    const actor = player(0, 1);
    expect(playInput(room, actor, inputFor(room, actor, 0), 3100)).toBe(true);
    updatePresence(room, new Set([player(0, 2).id]), 3200);
    advance(room, 13199);
    expect(snapshot(room, player(0, 2), 13199).me?.covers).toBeUndefined();
    advance(room, 13200);
    expect(snapshot(room, player(0, 2), 13200).me?.covers?.[0].seat).toBe(0);
    updatePresence(room, new Set(room.players.map((p) => p.id)), 13201);
    expect(snapshot(room, actor, 13201).me?.seq).toBe(1);
    expect(snapshot(room, player(0, 2), 13201).me?.covers).toBeUndefined();
  });

  it("uses competition ranking", () => {
    const r = prepare(1, [2, 2, 2]);
    start(r);
    r.round!.plays[0].score = r.round!.plays[2].score = 1;
    advance(r, 33000);
    expect(r.history[0].results.map((row) => [row.rank, row.points])).toEqual([
      [1, 10],
      [1, 10],
      [3, 5],
    ]);
  });
  it("locks the roster while accepting late arrivals and restoring existing seats", () => {
    const r = prepare(1);
    start(r);
    join(r, player(0).id, 0);
    expect(r.players).toHaveLength(6);
    expect(() => join(r, player(0).id, 1)).toThrow();
    join(r, "late", 0);
    expect(
      snapshot(r, { role: "player", id: "late" }, 3500).me!.board!.choices,
    ).toEqual([]);
    expect(r.round!.seats[0]).toHaveLength(3);
  });
  it("holds at 40 places and permits reconnection at capacity", () => {
    const r = prepare(1, [20, 19]);
    join(r, "last", 1);
    expect(() => join(r, "extra", 1)).toThrow();
    join(r, "last", 1);
    expect(r.players).toHaveLength(40);
  });
  it("rejects other hosts, displays, players and stale commands", () => {
    const r = prepare(1);
    const cmd = command(r, "start");
    for (const actor of [display, player(0), { ...host, id: "other" }])
      expect(() => control(r, actor, cmd, 0)).toThrow();
    join(r, "new", 0);
    expect(() => control(r, host, cmd, 0)).toThrow();
    expect(r.phase).toBe("briefing");
  });
  it("rejects underfilled teams and never scores a cancelled game", () => {
    const r = prepare(2, [2, 1]);
    expect(() => control(r, host, command(r, "start"), 0)).toThrow();
    join(r, player(1, 1).id, 1);
    start(r);
    const old = inputFor(r, player(0), 2);
    const cmd = command(r, "cancel");
    control(r, host, cmd, 3100);
    control(r, host, cmd, 3200);
    start(r);
    expect(playInput(r, player(0), old, 3300)).toBe(false);
    expect(r.history).toHaveLength(0);
  });
  it("uses a half-open time window and idempotent closing", () => {
    const r = prepare(2);
    control(r, host, command(r, "start"), 0);
    const event: Input = {
      type: "input",
      roundId: r.round!.id,
      seq: 1,
      step: 0,
      action: 2,
    };
    expect(playInput(r, player(0), event, 2999)).toBe(false);
    expect(playInput(r, player(0), event, 3000)).toBe(true);
    expect(playInput(r, player(1), { ...event, step: 5 }, 32999)).toBe(true);
    expect(playInput(r, player(1, 1), { ...event, step: 5 }, 33000)).toBe(
      false,
    );
    const finish = command(r, "close");
    control(r, host, finish, 34000);
    control(r, host, finish, 34000);
    expect(r.phase).toBe("closed");
    expect(r.history).toHaveLength(1);
  });
});
