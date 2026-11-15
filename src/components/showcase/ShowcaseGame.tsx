"use client";
import Phaser from "phaser";
import { useEffect, useRef } from "react";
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
      });
      next.selfId = latest.current.selfId;
      next.players = latest.current.players;
      scene.current = next;
      game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: container.current!,
        width: container.current!.clientWidth,
        height: container.current!.clientHeight,
        backgroundColor: "#d4dfc8",
        pixelArt: true,
        roundPixels: true,
        scene: next,
        scale: { mode: Phaser.Scale.RESIZE },
        input: { keyboard: true },
        banner: false,
        audio: { noAudio: true },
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
    }
  }, [props.selfId, props.players, props.enabled]);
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
