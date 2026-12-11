import type {
  Command,
  Input,
  Role,
  Snapshot,
} from "../../../shared/teamgame/protocol";

export class GameRequestError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function request<T>(path: string, body?: object): Promise<T> {
  const response = await fetch("/api/teamgame/rooms" + path, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  const data = await response.json();
  if (!response.ok)
    throw new GameRequestError(
      data.error ?? "방에 연결할 수 없습니다.",
      response.status,
    );
  return data;
}
export function errorMessage(e: unknown) {
  return e instanceof GameRequestError
    ? e.message
    : "연결을 확인하고 다시 시도해 주세요.";
}
export function sendCommand(code: string, role: Role, command: Command) {
  return request<Snapshot>("/" + code + "/command", { role, ...command });
}

type ConnectionStatus =
  "connecting" | "live" | "retry" | "replaced" | "expired";
export function connect(
  code: string,
  role: Role,
  onChange: (s: Snapshot) => void,
  onStatus: (state: ConnectionStatus) => void,
) {
  let socket: WebSocket | null = null;
  let disposed = false,
    terminal = false,
    generation = 0,
    attempts = 0;
  let latest: Snapshot | null = null;
  let pending: Input | null = null;
  let lastSeen = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  function clean() {
    generation++;
    clearTimeout(retry);
    clearInterval(heartbeat);
    if (socket) socket.close();
    socket = null;
  }
  function reconnect() {
    if (disposed || terminal) return;
    clean();
    onStatus("retry");
    retry = setTimeout(
      open,
      Math.min(8000, 500 * 2 ** attempts++) + Math.random() * 300,
    );
  }
  async function open() {
    if (disposed || terminal) return;
    clean();
    const current = generation;
    try {
      const pass = await request<{ ticket: string; url: string }>(
        "/" + code + "/ticket",
        { role },
      );
      if (current !== generation) return;
      const ws = (socket = new WebSocket(pass.url, ["teamgame", pass.ticket]));
      lastSeen = Date.now();
      heartbeat = setInterval(() => {
        if (ws.readyState !== WebSocket.OPEN || Date.now() - lastSeen > 30000)
          reconnect();
        else ws.send("ping");
      }, 10000);
      let initial = true;
      ws.onmessage = (event) => {
        if (current !== generation) return;
        lastSeen = Date.now();
        if (event.data === "pong") return;
        const s = JSON.parse(event.data) as Snapshot & { rejectedSeq?: number };
        if (latest && s.serial < latest.serial && !initial) return;
        latest = s;
        attempts = 0;
        onStatus("live");
        if (pending) {
          if (
            s.rejectedSeq === pending.seq ||
            s.round?.id !== pending.roundId ||
            s.phase !== "playing" ||
            !s.me ||
            s.me.seq >= pending.seq ||
            s.me.board?.step !== pending.step
          )
            pending = null;
          else if (initial) ws.send(JSON.stringify(pending));
        }
        initial = false;
        onChange(s);
      };
      ws.onclose = (e) => {
        if (current !== generation) return;
        if (e.code === 4001 || e.code === 4002) {
          terminal = true;
          clean();
          onStatus(e.code === 4002 ? "replaced" : "expired");
        } else reconnect();
      };
    } catch (e) {
      if (current !== generation) return;
      if (e instanceof GameRequestError && [401, 403, 404].includes(e.status)) {
        terminal = true;
        onStatus("expired");
      } else reconnect();
    }
  }
  function resume() {
    if (document.visibilityState === "visible") void open();
  }
  window.addEventListener("online", resume);
  document.addEventListener("visibilitychange", resume);
  void open();
  return {
    choose(action: number) {
      if (
        !latest?.me?.board ||
        !latest.round ||
        latest.phase !== "playing" ||
        pending ||
        socket?.readyState !== WebSocket.OPEN
      )
        return false;
      pending = {
        type: "input",
        roundId: latest.round.id,
        step: latest.me.board.step ?? 0,
        action,
        seq: latest.me.seq + 1,
      };
      socket.send(JSON.stringify(pending));
      return true;
    },
    close() {
      disposed = true;
      clean();
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", resume);
    },
  };
}
