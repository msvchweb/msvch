"use client";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const memory = new Map<string, string>();

function read(key: string) {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}
function subscribe(notify: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  listeners.add(notify);
  query.addEventListener("change", notify);
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    query.removeEventListener("change", notify);
    window.removeEventListener("storage", notify);
  };
}

/** 이 기기에만 저장되는 설정. 저장소를 못 쓰면 열람하는 동안만 유지한다. */
export function useSetting(key: string, fallback: string): [string, (value: string) => void] {
  const value = useSyncExternalStore(subscribe, () => read(key) ?? fallback, () => fallback);
  const set = useCallback((next: string) => {
    memory.set(key, next);
    try {
      localStorage.setItem(key, next);
    } catch {}
    listeners.forEach((notify) => notify());
  }, [key]);
  return [value, set];
}

/** 서버 화면은 항상 정지 상태라, 스크립트가 실행되지 않아도 본문이 보인다. */
export function useMotionSetting() {
  const [saved, set] = useSetting("msvch.thai27.motion", "on");
  const allowed = useSyncExternalStore(
    subscribe,
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  return { on: allowed && saved === "on", allowed, set: (on: boolean) => set(on ? "on" : "off") };
}

/**
 * 창을 열 때 방문 기록을 하나 쌓아, 휴대폰의 뒤로 가기가 창만 닫게 한다.
 * 돌려주는 함수는 화면의 닫기 버튼용이며, 닫힌 다음 할 일을 받을 수 있다.
 */
export function useBackToClose(open: boolean, onClose: () => void) {
  const latest = useRef(onClose);
  const after = useRef<(() => void) | null>(null);
  useEffect(() => {
    latest.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    window.history.pushState({ ...window.history.state, handbookLayer: true }, "");
    const closed = () => {
      latest.current();
      const next = after.current;
      after.current = null;
      if (next) requestAnimationFrame(next);
    };
    window.addEventListener("popstate", closed);
    return () => window.removeEventListener("popstate", closed);
  }, [open]);
  return useCallback((then?: () => void) => {
    after.current = then ?? null;
    window.history.back();
  }, []);
}
