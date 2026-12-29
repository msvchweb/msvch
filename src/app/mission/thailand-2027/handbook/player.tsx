"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSetting } from "./settings";
import { THAI_PAGES, type Voice } from "./types";

type Clips = Record<string, string>;
interface Player {
  voice: Voice;
  setVoice(voice: Voice): void;
  rate: number;
  toggleRate(): void;
  /** 소리가 나고 있거나 받는 중인 표현. */
  active: string | null;
  loading: boolean;
  error: string;
  toggle(id: string): void;
  stop(): void;
  prepare(page: string): void;
  /** 선택한 목소리의 전체 음성을 휴대폰에 받아 둔다. */
  saved: "no" | "saving" | "yes" | "failed";
  save(): void;
}
const Context = createContext<Player | null>(null);
const CACHE = "thai27-voice-";
// 첫 터치 안에서 재생기를 깨워 두기 위한 무음(아이폰은 터치 직후에만 재생을 허용한다).
const SILENCE =
  "data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YRAAAACAgICAgICAgICAgICAgICA";

function toBlob(base64: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
}
const urlFor = (page: string | number, voice: Voice, version: string) =>
  `/mission/thailand-2027/handbook/audio/${page}/${voice}?v=${version}`;

export function PlayerProvider({ version, children }: { version: string; children: ReactNode }) {
  const [stored, setStored] = useSetting("msvch.thai27.makham.gender", "female");
  const voice: Voice = stored === "male" ? "male" : "female";
  const [rate, setRate] = useState(1);
  const [active, setActive] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [savedFor, setSavedFor] = useState<Partial<Record<Voice, Player["saved"]>>>({});
  const bundles = useRef(new Map<string, Promise<Clips>>());
  const ready = useRef(new Map<string, Clips>());
  const audio = useRef<HTMLAudioElement | null>(null);
  const source = useRef("");
  const turn = useRef(0);

  const load = useCallback((page: string, sex: Voice) => {
    const url = urlFor(page, sex, version);
    const waiting = bundles.current.get(url);
    if (waiting) return waiting;
    const request = (async () => {
      const kept = "caches" in window ? await caches.match(url).catch(() => undefined) : undefined;
      const response = kept ?? (await fetch(url));
      if (!response.ok || response.redirected) throw new Error("audio");
      const clips = (await response.json()) as Clips;
      ready.current.set(url, clips);
      return clips;
    })();
    bundles.current.set(url, request);
    request.catch(() => bundles.current.delete(url));
    return request;
  }, [version]);

  const stop = useCallback(() => {
    turn.current += 1;
    audio.current?.pause();
    if (source.current) URL.revokeObjectURL(source.current);
    source.current = "";
    setActive(null);
    setLoading(false);
  }, []);

  const toggle = useCallback(async (id: string) => {
    const again = active === id;
    stop();
    setError("");
    if (again) return;
    const mine = turn.current;
    const page = String(Number(id.split("-")[0]));
    const player = (audio.current ??= new Audio());
    setActive(id);
    try {
      let clips = ready.current.get(urlFor(page, voice, version));
      if (!clips) {
        setLoading(true);
        player.onended = null;
        player.src = SILENCE;
        player.play().catch(() => {});
        clips = await load(page, voice);
        if (turn.current !== mine) return;
        setLoading(false);
      }
      source.current = toBlob(clips[id]);
      player.src = source.current;
      player.defaultPlaybackRate = rate;
      player.playbackRate = rate;
      player.onended = () => {
        if (turn.current === mine) stop();
      };
      await player.play();
    } catch {
      if (turn.current !== mine) return;
      stop();
      setError("소리를 재생하지 못했어요. 통신 상태를 확인하고 다시 눌러 주세요.");
    }
  }, [active, load, rate, stop, version, voice]);

  const prepare = useCallback((page: string) => {
    load(page, voice).catch(() => {});
  }, [load, voice]);

  // 이미 받아 둔 음성이 있는지 확인한다.
  useEffect(() => {
    if (!("caches" in window)) return;
    let live = true;
    Promise.all(THAI_PAGES.map((page) => caches.match(urlFor(page, voice, version))))
      .then((found) => {
        if (live && found.every(Boolean)) setSavedFor((old) => ({ ...old, [voice]: "yes" }));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [version, voice]);

  const save = useCallback(async () => {
    const mark = (state: Player["saved"]) => setSavedFor((old) => ({ ...old, [voice]: state }));
    mark("saving");
    try {
      for (const name of await caches.keys()) {
        if (name.startsWith(CACHE) && name !== CACHE + version) await caches.delete(name);
      }
      const cache = await caches.open(CACHE + version);
      for (const page of THAI_PAGES) {
        const url = urlFor(page, voice, version);
        if (await cache.match(url)) continue;
        const response = await fetch(url);
        if (!response.ok || response.redirected) throw new Error("audio");
        await cache.put(url, response);
      }
      mark("yes");
    } catch {
      mark("failed");
    }
  }, [version, voice]);

  useEffect(() => {
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [stop]);

  const value = useMemo<Player>(() => ({
    voice,
    setVoice: (next) => {
      stop();
      setStored(next);
    },
    rate,
    toggleRate: () => {
      const next = rate === 1 ? 0.8 : 1;
      setRate(next);
      if (audio.current) audio.current.playbackRate = next;
    },
    active, loading, error, toggle, stop, prepare,
    saved: savedFor[voice] ?? "no",
    save,
  }), [active, error, loading, prepare, rate, save, savedFor, setStored, stop, toggle, voice]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePlayer() {
  const player = useContext(Context);
  if (!player) throw new Error("PlayerProvider가 필요합니다.");
  return player;
}
