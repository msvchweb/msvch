"use client";
import Phaser from "phaser";
import { useEffect, useRef, type RefObject } from "react";
import type {
  ChatMessage,
  ClientMessage,
  PlayerState,
  ProjectDetail,
} from "../../../shared/showcase/protocol";
import { ShowcaseScene } from "./ShowcaseScene";
import { MobileControls } from "./MobileControls";
import styles from "./showcase.module.css";
interface Props {
  projects: ProjectDetail[];
  players: PlayerState[];
  selfId: string;
  enabled: boolean;
  previewBoothNumber?: number;
  previewElement: RefObject<HTMLElement | null>;
  bubble: ChatMessage | null;
  onMove(message: Extract<ClientMessage, { type: "move" }>): void;
  onProjectSelect(slug: string): void;
  onNearbyChange(slug: string | null): void;
  onError(): void;
}
export default function ShowcaseGame(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const scene = useRef<ShowcaseScene | null>(null);
  useEffect(() => {
    latest.current = props;
  }, [props]);
  useEffect(() => {
    let game: Phaser.Game | undefined;
    const timer = setTimeout(() => latest.current.onError(), 10000);
    try {
      const next = new ShowcaseScene(latest.current.projects, {
        onMove: (message) => latest.current.onMove(message),
        onProjectSelect: (slug) => latest.current.onProjectSelect(slug),
        onNearbyChange: (slug) => latest.current.onNearbyChange(slug),
        onReady: () => clearTimeout(timer),
        onError: () => {
          clearTimeout(timer);
          latest.current.onError();
        },
      });
      next.selfId = latest.current.selfId;
      next.players = latest.current.players;
      next.previewOpen = latest.current.previewBoothNumber !== undefined;
      scene.current = next;
      game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: container.current!,
        width: container.current!.clientWidth,
        height: container.current!.clientHeight,
        backgroundColor: "#352922",
        pixelArt: true,
        roundPixels: true,
        scene: next,
        scale: { mode: Phaser.Scale.RESIZE },
        input: { keyboard: true },
        banner: false,
        audio: { noAudio: true },
      });
      let lastPanel: HTMLElement | null = null;
      let lastPosition = "";
      game.events.on(Phaser.Core.Events.POST_RENDER, () => {
        const { previewBoothNumber, previewElement } = latest.current;
        const panel = previewElement.current;
        if (!panel || previewBoothNumber === undefined) {
          lastPanel = null;
          return;
        }
        const anchor = next.getPreviewAnchor(previewBoothNumber);
        if (!anchor) return;
        const position = `${anchor.x}:${anchor.bottom}:${anchor.height}:${anchor.maxWidth}`;
        if (panel === lastPanel && position === lastPosition) return;
        panel.style.setProperty("--desk-center", `${anchor.x}px`);
        panel.style.setProperty("--desk-bottom", `${anchor.bottom}px`);
        panel.style.setProperty("--desk-height", `${anchor.height}px`);
        panel.style.setProperty("--desk-width-limit", `${anchor.maxWidth}px`);
        panel.dataset.positioned = "true";
        lastPanel = panel;
        lastPosition = position;
      });
    } catch {
      clearTimeout(timer);
      latest.current.onError();
    }
    return () => {
      clearTimeout(timer);
      scene.current = null;
      game?.destroy(true);
    };
  }, []);
  useEffect(() => {
    if (scene.current) {
      scene.current.selfId = props.selfId;
      scene.current.players = props.players;
      scene.current.enabled = props.enabled;
      scene.current.previewOpen = props.previewBoothNumber !== undefined;
    }
  }, [props.selfId, props.players, props.enabled, props.previewBoothNumber]);
  useEffect(() => {
    if (props.bubble) scene.current?.showBubble(props.bubble);
  }, [props.bubble]);
  return (
    <>
      <div
        ref={container}
        className={styles.gameCanvas}
        role="img"
        aria-label="캐릭터로 돌아다니는 2D 작품 전시장. 작품 목록에서도 모든 작품을 볼 수 있습니다."
      />
      <MobileControls
        onChange={(x, y) => {
          if (scene.current) scene.current.joystick = { x, y };
        }}
      />
    </>
  );
}
