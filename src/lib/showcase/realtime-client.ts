import type {
  ClientMessage,
  ServerMessage,
} from "../../../shared/showcase/protocol";
import { showcaseRequest, ShowcaseApiError } from "./client";
export type ConnectionStatus =
  "connecting" | "connected" | "reconnecting" | "full" | "closed" | "replaced";
export interface RoomConnection {
  send(message: ClientMessage): boolean;
  close(): void;
  reconnect(): void;
}
interface Options {
  onEvent(event: ServerMessage): void;
  onStatus(status: ConnectionStatus, message: string): void;
  getTicket?: () => Promise<{ ticket: string; url: string }>;
}
export function connectRoom(options: Options): RoomConnection {
  let ws: WebSocket | null = null,
    disposed = false,
    paused = false,
    terminal = false,
    connected = false,
    attempt = 0,
    sequence = 0,
    generation = 0;
  let retry: ReturnType<typeof setTimeout> | undefined,
    admissionTimer: ReturnType<typeof setTimeout> | undefined,
    heartbeat: ReturnType<typeof setInterval> | undefined,
    hiddenTimer: ReturnType<typeof setTimeout> | undefined;
  let lastPong = Date.now(),
    position: { x: number; y: number } | undefined;
  const status = (value: ConnectionStatus, text: string) => {
    connected = value === "connected";
    options.onStatus(value, text);
  };
  const clear = () => {
    clearTimeout(retry);
    retry = undefined;
    clearTimeout(admissionTimer);
    admissionTimer = undefined;
    clearInterval(heartbeat);
    heartbeat = undefined;
  };
  function schedule() {
    if (disposed || paused || terminal || retry) return;
    status("reconnecting", "연결이 끊겼습니다. 다시 연결하고 있어요.");
    const delay =
      Math.min(30000, 1000 * 2 ** Math.min(attempt++, 5)) +
      Math.floor(Math.random() * 250);
    retry = setTimeout(() => {
      retry = undefined;
      void start();
    }, delay);
  }
  async function start() {
    if (disposed || paused || terminal) return;
    const current = ++generation;
    try {
      const ticket = await (
        options.getTicket ??
        (() =>
          showcaseRequest<{ ticket: string; url: string }>(
            "/api/showcase/ticket",
            { method: "POST", body: {} },
          ))
      )();
      if (disposed || paused || current !== generation) return;
      const url = new URL(ticket.url);
      url.searchParams.set("ticket", ticket.ticket);
      if (position) {
        url.searchParams.set("x", String(position.x));
        url.searchParams.set("y", String(position.y));
      }
      const socket = new WebSocket(url.href);
      ws = socket;
      sequence = 0;
      admissionTimer = setTimeout(() => socket.close(4000, "Admission timed out"), 8000);
      socket.onopen = () => {
        if (current !== generation) return;
        lastPong = Date.now();
        heartbeat = setInterval(() => {
          if (Date.now() - lastPong > 65000) {
            socket.close(4000, "Heartbeat timed out");
            return;
          }
          if (socket.readyState === 1) socket.send("ping");
        }, 30000);
      };
      socket.onmessage = (event) => {
        if (current !== generation || disposed) return;
        if (event.data === "pong") {
          lastPong = Date.now();
          return;
        }
        if (
          typeof event.data !== "string" ||
          new TextEncoder().encode(event.data).length > 131072
        ) {
          socket.close(4006, "Invalid server message");
          return;
        }
        try {
          const value = JSON.parse(event.data) as ServerMessage;
          if (value.type === "room.snapshot") {
            clearTimeout(admissionTimer);
            admissionTimer = undefined;
            if (value.protocolVersion !== 1) {
              terminal = true;
              status(
                "closed",
                "새 버전이 열렸습니다. 페이지를 새로고침해 주세요.",
              );
              socket.close(4006);
              return;
            }
            attempt = 0;
            status("connected", "전시장에 연결되었습니다.");
          }
          if (
            value.type === "error" &&
            ["ROOM_FULL", "ROOM_CLOSED"].includes(value.code)
          ) {
            terminal = true;
            status(
              value.code === "ROOM_FULL" ? "full" : "closed",
              value.message,
            );
          }
          options.onEvent(value);
        } catch {
          socket.close(4006, "Invalid server message");
        }
      };
      socket.onerror = () => {
        if (current === generation) connected = false;
      };
      socket.onclose = (event) => {
        if (current !== generation) return;
        generation++;
        ws = null;
        clear();
        connected = false;
        if (disposed || paused || terminal) return;
        if ([4001, 4003, 4005, 4006, 4008].includes(event.code)) {
          terminal = true;
          status(
            event.code === 4001
              ? "replaced"
              : event.code === 4003
                ? "full"
                : "closed",
            event.code === 4001
              ? "다른 탭에서 전시장에 입장했습니다."
              : event.code === 4003
                ? "전시장 정원이 찼습니다. 잠시 후 다시 입장해 주세요."
                : "연결이 종료되었습니다. 다시 입장해 주세요.",
          );
        } else schedule();
      };
    } catch (error) {
      if (disposed || current !== generation) return;
      if (
        error instanceof ShowcaseApiError &&
        [401, 403, 409].includes(error.status)
      ) {
        terminal = true;
        status("closed", error.message);
      } else schedule();
    }
  }
  function reconnect() {
    if (disposed) return;
    generation++;
    clear();
    if (ws) {
      ws.onclose = null;
      ws.close();
    }
    terminal = false;
    paused = false;
    status("connecting", "전시장에 연결하고 있어요.");
    void start();
  }
  function visibility() {
    clearTimeout(hiddenTimer);
    if (disposed || terminal) return;
    if (document.hidden)
      hiddenTimer = setTimeout(() => {
        if (disposed || terminal) return;
        paused = true;
        generation++;
        clear();
        if (ws) {
          ws.onclose = null;
          ws.close();
        }
        status("reconnecting", "돌아오면 전시장에 다시 연결합니다.");
      }, 60000);
    else if (paused && !terminal) reconnect();
  }
  if (typeof document !== "undefined")
    document.addEventListener("visibilitychange", visibility);
  status("connecting", "전시장에 연결하고 있어요.");
  void start();
  return {
    send(message) {
      if (!connected || !ws || ws.readyState !== 1 || ws.bufferedAmount > 65536)
        return false;
      if (message.type === "move") {
        position = { x: message.x, y: message.y };
        message = { ...message, seq: ++sequence };
      }
      ws.send(JSON.stringify(message));
      return true;
    },
    reconnect,
    close() {
      disposed = true;
      generation++;
      clear();
      clearTimeout(hiddenTimer);
      if (typeof document !== "undefined")
        document.removeEventListener("visibilitychange", visibility);
      if (ws) {
        ws.onclose = null;
        ws.close(1000);
      }
      connected = false;
    },
  };
}
