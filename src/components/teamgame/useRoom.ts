"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  connect,
  errorMessage,
  GameRequestError,
  isStale,
  request,
  sendCommand,
} from "@/lib/teamgame/connection";
import {
  codePattern,
  type Role,
  type Command,
  type Input,
  type Snapshot,
} from "../../../shared/teamgame/protocol";

type Status = Parameters<Parameters<typeof connect>[3]>[0];
type Entry = Pick<Snapshot, "phase"> & {
  teams: { name: string; count: number; connected?: number }[];
};
export function useRoom(code: string, role: Role) {
  const router = useRouter();
  const [state, setState] = useState<Snapshot | null>(null);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [status, setStatus] = useState<Status>("connecting");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastAction, setLastAction] = useState<Pick<Input, "action" | "cover"> | null>(null);
  const channel = useRef<ReturnType<typeof connect> | null>(null);
  const latest = useRef<Snapshot | null>(null);
  const received = useRef(0);
  const [clock, setClock] = useState(0);
  const isLive = !!state;
  const running = state?.phase === "playing" || state?.phase === "countdown";
  const apply = useCallback((s: Snapshot, initial = false, pending?: Input | null) => {
    if (latest.current && isStale(latest.current, s, initial)) return;
    latest.current = s;
    received.current = Date.now() - s.serverNow;
    setClock(s.serverNow);
    setState(s);
    if (pending !== undefined) setLastAction(pending);
  }, []);
  useEffect(() => {
    if (!code || isLive) return;
    let mounted = true;
    (async () => {
      try {
        if (!codePattern.test(code))
          throw new GameRequestError("방 주소를 확인해 주세요.", 404);
        const data = await request<Snapshot | Entry>(
          "/" + code + "?role=" + role,
        );
        if (!mounted) return;
        if ("serial" in data) apply(data);
        else setEntry(data);
      } catch (e) {
        if (!mounted) return;
        if (
          e instanceof GameRequestError &&
          e.status === 401 &&
          role === "host"
        ) {
          router.replace(
            "/login?next=" +
              encodeURIComponent(location.pathname + location.search),
          );
        } else setError(errorMessage(e));
      }
    })();
    return () => {
      mounted = false;
    };
  }, [isLive, code, role, apply, router]);
  useEffect(() => {
    if (!isLive) return;
    const ws = connect(code, role, apply, setStatus);
    channel.current = ws;
    return () => {
      ws.close();
      channel.current = null;
    };
  }, [isLive, role, code, apply]);
  useEffect(() => {
    if (!running) return;
    const handle = setInterval(
      () => setClock(Date.now() - received.current),
      100,
    );
    return () => clearInterval(handle);
  }, [running]);

  async function act(task: () => Promise<Snapshot>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      apply(await task());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  function join(team: number) {
    return act(() => request<Snapshot>("/" + code + "/join", { team }));
  }
  function command(type: Command["type"], game?: number, member?: Command["member"]) {
    if (!state) return;
    const cmd = {
      requestId: crypto.randomUUID(),
      type,
      game,
      member,
      expectedRevision: state.revision,
    };
    return act(() => sendCommand(code, role, cmd));
  }
  function choose(action: number, cover?: number) {
    if (channel.current?.choose(action, cover)) setLastAction({ action, cover });
  }
  const terminal =
    status === "replaced"
      ? "다른 탭에서 참가 중입니다."
      : status === "expired"
        ? "입장 시간이 만료되었습니다."
        : "";
  const remaining = state?.round
    ? Math.max(
        0,
        Math.ceil(
          ((state.phase === "countdown"
            ? state.round.startAt
            : state.round.endAt) -
            clock) /
            1000,
        ),
      )
    : 0;
  return {
    state,
    entry,
    command,
    join,
    choose,
    remaining,
    status,
    busy,
    error: terminal || error,
    lastAction,
    terminal,
  };
}
