"use client";
import Phaser from "phaser";
import { useEffect, useRef, type RefObject } from "react";
import { SHOWCASE_GUIDE, SHOWCASE_PASTOR, type ShowcaseGuide } from "../../../shared/showcase/guide";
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
  guideAnnouncement: ChatMessage | null;
  onMove(message: Extract<ClientMessage, { type: "move" }>): void;
  onProjectSelect(slug: string): void;
  onOpenChat(): void;
  onTalkToGuide(guide: ShowcaseGuide): void;
  onNearbyChange(slug: string | null): void;
  onError(): void;
}
export default function ShowcaseGame(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const guide = useRef<HTMLButtonElement>(null);
  const pastor = useRef<HTMLButtonElement>(null);
  const guideBubble = useRef<HTMLParagraphElement>(null);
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
        onOpenChat: () => latest.current.onOpenChat(),
        onTalkToGuide: (speaker) => latest.current.onTalkToGuide(speaker),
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
      const lastPositions = new Map<string, string>();
      function positionActor(speaker: ShowcaseGuide, button: HTMLButtonElement | null) {
        if (!button) return;
        const anchor = next.getGuideAnchor(speaker);
        if (!anchor) {
          if (lastPositions.delete(speaker.id)) delete button.dataset.positioned;
          return;
        }
        const { x, y, zoom } = anchor;
        const position = `${x}:${y}:${zoom}`;
        if (position !== lastPositions.get(speaker.id)) {
          button.style.left = `${x}px`;
          button.style.top = `${y}px`;
          button.style.setProperty("--guide-zoom", String(zoom));
          button.dataset.positioned = "true";
          lastPositions.set(speaker.id, position);
        }
        return anchor;
      }
      let guideBubbleSize: {
        element: HTMLParagraphElement;
        viewportWidth: number;
        zoom: number;
        width: number;
        height: number;
        actorHeight: number;
      } | undefined;
      game.events.on(Phaser.Core.Events.POST_RENDER, () => {
        const roamingAnchor = positionActor(SHOWCASE_GUIDE, guide.current);
        const pastorAnchor = positionActor(SHOWCASE_PASTOR, pastor.current);
        const announcement = guideBubble.current;
        const isPastor = announcement?.dataset.speaker === SHOWCASE_PASTOR.id;
        const guideButton = isPastor ? pastor.current : guide.current;
        const guideAnchor = isPastor ? pastorAnchor : roamingAnchor;
        if (guideButton && guideAnchor) {
          const { x, y, zoom } = guideAnchor;
          if (announcement) {
            const { width: viewportWidth, height: viewportHeight } = next.scale;
            if (
              guideBubbleSize?.element !== announcement ||
              guideBubbleSize.viewportWidth !== viewportWidth ||
              guideBubbleSize.zoom !== zoom
            ) {
              guideBubbleSize = {
                element: announcement,
                viewportWidth,
                zoom,
                width: announcement.offsetWidth,
                height: announcement.offsetHeight,
                actorHeight: guideButton.offsetHeight,
              };
            }
            const { width, height, actorHeight } = guideBubbleSize;
            const margin = 8;
            const gap = 10;
            const above = y - actorHeight - gap - height;
            const placement = above >= margin ? "above" : "below";
            const top = placement === "above" ? above : y + gap;
            if (width > viewportWidth - 2 * margin || top + height > viewportHeight - margin) {
              delete announcement.dataset.placement;
            } else {
              const left = Phaser.Math.Clamp(x - width / 2, margin, viewportWidth - width - margin);
              announcement.style.left = `${left}px`;
              announcement.style.top = `${top}px`;
              announcement.style.setProperty("--guide-tail-x", `${x - left}px`);
              announcement.dataset.placement = placement;
            }
          } else {
            guideBubbleSize = undefined;
          }
        } else {
          guideBubbleSize = undefined;
          if (announcement) delete announcement.dataset.placement;
        }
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
      <button
        ref={guide}
        type="button"
        className={styles.guideActor}
        aria-label={`${SHOWCASE_GUIDE.name}와 대화`}
        aria-controls="showcase-chat"
        onClick={() => props.onTalkToGuide(SHOWCASE_GUIDE)}
      >
        <span className={styles.guideName}>{SHOWCASE_GUIDE.name}</span>
      </button>
      <button
        ref={pastor}
        type="button"
        className={styles.guideActor}
        aria-label={`${SHOWCASE_PASTOR.name}와 대화`}
        aria-controls="showcase-chat"
        onClick={() => props.onTalkToGuide(SHOWCASE_PASTOR)}
      >
        <span className={styles.guideName}>{SHOWCASE_PASTOR.name}</span>
      </button>
      {props.guideAnnouncement && (
        <p
          key={props.guideAnnouncement.id}
          ref={guideBubble}
          className={styles.guideAnnouncement}
          data-guide-announcement
          data-speaker={props.guideAnnouncement.senderId}
          aria-hidden="true"
        >
          <span className={props.guideAnnouncement.senderId === SHOWCASE_PASTOR.id ? styles.pastorReply : undefined}>
            {props.guideAnnouncement.body}
          </span>
        </p>
      )}
      <MobileControls
        onChange={(x, y) => {
          if (scene.current) scene.current.joystick = { x, y };
        }}
      />
    </>
  );
}
