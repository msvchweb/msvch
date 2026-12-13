"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { COLORS, type AvatarColor } from "../../../shared/showcase/protocol";
import { showcaseRequest } from "@/lib/showcase/client";
import styles from "./showcase.module.css";
import { AVATAR_OUTFIT, SCHOOL_ART } from "./visuals";

const AVATAR_CHOICES: readonly { color: AvatarColor; name: string }[] = [
  { color: "mint", name: "민트 캐릭터" },
  { color: "coral", name: "코랄 캐릭터" },
  { color: "gold", name: "노랑 캐릭터" },
  { color: "plum", name: "보라색 여성 캐릭터" },
  { color: "teal", name: "청록색 여성 캐릭터" },
  { color: "cranberry", name: "진분홍 여성 캐릭터" },
];

export interface GuestProfile {
  nickname: string;
  color: AvatarColor;
}
const Context = createContext<{
  guest: GuestProfile | null;
  ready: boolean;
  setGuest(guest: GuestProfile): void;
} | null>(null);
export function GuestProvider({ children }: { children: React.ReactNode }) {
  const [guest, setGuest] = useState<GuestProfile | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    showcaseRequest<GuestProfile | null>("/api/showcase/session", {
      signal: controller.signal,
    })
      .then((value) => {
        if (!controller.signal.aborted) setGuest(value);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setReady(true);
      });
    return () => controller.abort();
  }, []);
  return (
    <Context.Provider value={{ guest, ready, setGuest }}>
      {children}
    </Context.Provider>
  );
}
export function useGuest() {
  const context = useContext(Context);
  if (!context) throw new Error("GuestProvider is required");
  return context;
}
export function GuestNameForm({
  onComplete,
  label = "이 이름으로 참여하기",
  editing = false,
}: {
  onComplete?: () => void;
  label?: string;
  editing?: boolean;
}) {
  const { guest, setGuest } = useGuest();
  const [nickname, setNickname] = useState(guest?.nickname ?? "");
  const [color, setColor] = useState<AvatarColor>(guest?.color ?? "mint");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const busyLabel = editing ? "저장 중…" : "참여 준비 중…";
  return (
    <form
      className={styles.guestForm}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError("");
        try {
          const profile = await showcaseRequest<GuestProfile>(
            "/api/showcase/session",
            { method: "POST", body: { nickname, color } },
          );
          setGuest(profile);
          onComplete?.();
        } catch (error) {
          setError(
            error instanceof Error ? error.message : "다시 시도해 주세요.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        {editing ? "새 이름" : "어떤 이름으로 만날까요?"}
        <input
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          maxLength={40}
          placeholder="닉네임 (최대 20자)"
          autoComplete="nickname"
          required
        />
      </label>
      <fieldset>
        <legend className={styles.smallNotice}>나의 캐릭터</legend>
        <div className={styles.colors}>
          {AVATAR_CHOICES.map(({ color: option, name }) => (
            <button
              type="button"
              key={option}
              className={styles.colorButton}
              style={{ background: COLORS[option] }}
              aria-label={name}
              aria-pressed={AVATAR_OUTFIT[color] === AVATAR_OUTFIT[option]}
              onClick={() => setColor(option)}
            >
              <span
                aria-hidden="true"
                className={styles.avatarPreview}
                style={{
                  backgroundImage: `url(${SCHOOL_ART.avatars})`,
                  backgroundPositionY: -96 * AVATAR_OUTFIT[option],
                }}
              />
            </button>
          ))}
        </div>
      </fieldset>
      <p className={styles.smallNotice}>
        회원가입 없이 참여할 수 있어요. 닉네임은 다른 관람객에게 공개됩니다.
      </p>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <button
        className={styles.primary}
        disabled={
          busy || !nickname.trim() || Array.from(nickname.trim()).length > 20
        }
      >
        {busy ? busyLabel : label} <span aria-hidden>↗</span>
      </button>
    </form>
  );
}
