// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { connectRoom } from "./realtime-client";
const sockets: FakeSocket[] = [];
class FakeSocket {
  readyState = 1;
  bufferedAmount = 0;
  onopen: (() => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  sent: string[] = [];
  constructor() {
    sockets.push(this);
  }
  send(value: string) {
    this.sent.push(value);
  }
  close(code = 1000) {
    this.readyState = 3;
    this.onclose?.({ code });
  }
}
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  sockets.length = 0;
});
it.each([4001, 4003, 4005])(
  "does not reopen a terminal connection (%s) after returning to the tab",
  async (code) => {
    vi.useFakeTimers();
    vi.stubGlobal("WebSocket", FakeSocket);
    const document = Object.assign(new EventTarget(), { hidden: false });
    vi.stubGlobal("document", document);
    const status = vi.fn();
    const connection = connectRoom({
      getTicket: async () => ({
        url: "ws://localhost:8787/room",
        ticket: "signed",
      }),
      onEvent: () => {},
      onStatus: status,
    });
    await vi.advanceTimersByTimeAsync(0);
    sockets[0].close(code);
    const terminal = status.mock.calls.at(-1)?.[0];
    document.hidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(60000);
    document.hidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(120000);
    expect(sockets).toHaveLength(1);
    expect(status.mock.calls.at(-1)?.[0]).toBe(terminal);
    connection.close();
  },
);
it("refreshes the admission ticket on reconnect and stops retrying a full room", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", FakeSocket);
  const getTicket = vi.fn(async () => ({
    url: "ws://localhost:8787/room",
    ticket: "signed",
  }));
  const status = vi.fn();
  const connection = connectRoom({
    getTicket,
    onEvent: () => {},
    onStatus: status,
  });
  await vi.advanceTimersByTimeAsync(0);
  sockets[0].onopen?.();
  sockets[0].close(1006);
  await vi.advanceTimersByTimeAsync(2000);
  expect(sockets).toHaveLength(2);
  expect(getTicket).toHaveBeenCalledTimes(2);
  sockets[1].onmessage?.({
    data: JSON.stringify({
      type: "error",
      code: "ROOM_FULL",
      message: "정원 초과",
    }),
  });
  sockets[1].close(4003);
  await vi.advanceTimersByTimeAsync(120000);
  expect(sockets).toHaveLength(2);
  expect(status).toHaveBeenCalledWith("full", expect.any(String));
  connection.close();
});
it("does not send chat while disconnected and cancels work on unmount", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", FakeSocket);
  const connection = connectRoom({
    getTicket: async () => ({
      url: "ws://localhost:8787/room",
      ticket: "signed",
    }),
    onEvent: () => {},
    onStatus: () => {},
  });
  expect(
    connection.send({
      type: "chat.send",
      clientMessageId: crypto.randomUUID(),
      body: "안녕",
    }),
  ).toBe(false);
  await vi.advanceTimersByTimeAsync(0);
  connection.close();
  await vi.advanceTimersByTimeAsync(120000);
  expect(sockets).toHaveLength(1);
});
it("retries an open socket that never receives an admission snapshot", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", FakeSocket);
  const room = connectRoom({
    getTicket: async () => ({ url: "ws://localhost:8787/room", ticket: "signed" }),
    onEvent: () => {},
    onStatus: () => {},
  });
  try {
    await vi.advanceTimersByTimeAsync(0);
    sockets[0].onopen?.();
    await vi.advanceTimersByTimeAsync(10000);
    expect(sockets[0].readyState).toBe(3);
    expect(sockets).toHaveLength(2);
  } finally {
    room.close();
  }
});
