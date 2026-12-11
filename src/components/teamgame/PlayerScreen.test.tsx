import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Snapshot } from "../../../shared/teamgame/protocol";
import { isStale } from "@/lib/teamgame/connection";
import { HostConsole } from "./HostConsole";
import { PlayerScreen } from "./PlayerScreen";

const router = { replace: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("qrcode", () => ({ default: { toDataURL: async () => "data:image/png," } }));

class TestSocket {
  static OPEN = 1;
  static sockets: TestSocket[] = [];
  readyState = 1;
  send = vi.fn();
  onmessage?: (event: { data: string }) => void;
  constructor() {
    TestSocket.sockets.push(this);
  }
  receive(state: Snapshot) {
    act(() => this.onmessage?.({ data: JSON.stringify(state) }));
  }
  close() {
    this.readyState = 3;
  }
}

function frame(): Snapshot {
  return {
    phase: "playing", revision: 7, serial: 110, serverNow: 10_000,
    teams: [{ name: "하늘", count: 2, total: 0, label: "0%", score: 0 }],
    history: [],
    round: { id: "round", game: 21, startAt: 3000, endAt: 33000 },
    me: {
      team: 0, number: 1, representative: false, seq: 0,
      board: { prompt: "선택", choices: ["사과", "포도"], step: 0 },
    },
  };
}

async function mount(state: Snapshot, host = false) {
  vi.stubGlobal("WebSocket", TestSocket);
  vi.stubGlobal("fetch", vi.fn(async (path: string) =>
    Response.json(path.endsWith("/ticket")
      ? { ticket: "sample", url: "wss://example.invalid" }
      : state),
  ));
  render(host ? <HostConsole code="DEADBEEF" /> : <PlayerScreen code="DEADBEEF" />);
  await waitFor(() => expect(TestSocket.sockets).toHaveLength(1));
  const socket = TestSocket.sockets[0];
  socket.receive(state);
  return socket;
}

afterEach(() => {
  cleanup();
  TestSocket.sockets = [];
  vi.unstubAllGlobals();
});

it("prevents starting with a missing player and drops the exclusion action when they return", async () => {
  const state = frame();
  delete state.me;
  state.phase = "briefing";
  state.round!.game = 2;
  state.teams[0].connected = 1;
  state.teams.push({ ...state.teams[0], name: "노을", connected: 2 });
  state.offline = [{ team: 0, number: 2, removable: false }];
  const socket = await mount(state, true);
  const start = screen.getByRole("button", { name: "경기 시작" });
  const remove = () => screen.queryByRole("button", { name: "하늘 2번 제외" });
  expect(start).toBeDisabled();
  expect(remove()).toBeNull();
  socket.receive({
    ...state, revision: 8, serial: 111,
    offline: [{ team: 0, number: 2, removable: true }],
  });
  expect(remove()).toBeEnabled();
  const confirm = vi.fn(() => true);
  vi.stubGlobal("confirm", confirm);
  let respond!: (response: Response) => void;
  const request = vi.fn(() => new Promise<Response>((resolve) => { respond = resolve; }));
  vi.stubGlobal("fetch", request);
  fireEvent.click(remove()!);
  expect(confirm).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledWith("/api/teamgame/rooms/DEADBEEF/command", expect.objectContaining({
    body: expect.stringContaining('"expectedRevision":8'),
  }));
  socket.receive({
    ...state, revision: 9, serial: 112, offline: [],
    teams: state.teams.map((t) => ({ ...t, connected: 2 })),
  });
  await act(async () => respond(Response.json({ error: "방 상태가 바뀌었습니다." }, { status: 409 })));
  expect(remove()).toBeNull();
  expect(start).toBeEnabled();
  expect(screen.getByRole("alert")).toHaveTextContent("방 상태가 바뀌었습니다.");
});

it("blocks taps on resume until a new state arrives and ignores the old socket", async () => {
  const state = frame();
  const first = await mount(state);
  const button = screen.getByRole("button", { name: "사과" });
  expect(button).toBeEnabled();
  fireEvent(document, new Event("visibilitychange"));
  expect(screen.getByText("다시 연결 중")).toBeVisible();
  expect(button).toBeDisabled();
  await waitFor(() => expect(TestSocket.sockets).toHaveLength(2));
  first.receive(state);
  fireEvent.click(button);
  const next = TestSocket.sockets[1];
  expect(next.send).not.toHaveBeenCalled();
  next.receive({ ...state, serial: 6, serverNow: 11000 });
  expect(button).toBeEnabled();
  fireEvent.click(button);
  expect(next.send).toHaveBeenCalledTimes(1);
  expect(button).toBeDisabled();
  next.receive({ ...state, serial: 7, serverNow: 11500, me: { ...state.me!, seq: 1 } });
  expect(button).toBeEnabled();
});

it("accepts recovered results while rejecting an older response from the previous phase", async () => {
  const old = frame();
  const socket = await mount(old);
  const result: Snapshot = {
    ...old, phase: "results", revision: 8, serial: 7, serverNow: 33000,
    history: [{ id: "round", game: 21, results: [{ team: 0, rank: 1, label: "100%", points: 10 }] }],
  };
  socket.receive(result);
  expect(screen.getByText("경기 결과")).toBeVisible();
  socket.receive(old);
  expect(screen.getByText("경기 결과")).toBeVisible();
  expect(isStale(result, old, true)).toBe(true);
});

it("sends a substitute choice for the assigned seat and stops replaying it on return", async () => {
  const state = frame();
  const covered = {
    ...state,
    me: {
      ...state.me!,
      covers: [{ seat: 1, board: { prompt: "대신 선택", choices: ["레몬"], step: 0 } }],
    },
  };
  const socket = await mount(covered);
  fireEvent.click(screen.getByRole("button", { name: "레몬" }));
  expect(JSON.parse(socket.send.mock.calls[0][0])).toMatchObject({ cover: 1, seq: 1 });
  fireEvent(window, new Event("online"));
  await waitFor(() => expect(TestSocket.sockets).toHaveLength(2));
  const next = TestSocket.sockets[1];
  next.receive({ ...state, revision: 8, serial: 111 });
  expect(next.send).not.toHaveBeenCalled();
  expect(screen.queryByText("레몬")).toBeNull();
  expect(screen.getByRole("button", { name: "사과" })).toBeEnabled();
});
