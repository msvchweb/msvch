import Phaser from "phaser";
import { SHOWCASE_GUIDE, SHOWCASE_PASTOR, type ShowcaseGuide } from "../../../shared/showcase/guide";
import {
  BOOTH_FOOTPRINT,
  BOOTHS,
  WORLD,
  canMoveTo,
} from "../../../shared/showcase/map";
import {
  COLORS,
  type ChatMessage,
  type ClientMessage,
  type PlayerState,
  type ProjectDetail,
} from "../../../shared/showcase/protocol";
import { AVATAR_FRAME, AVATAR_OUTFIT, getAvatarFrame, GUIDE_OUTFIT, SCHOOL_ART } from "./visuals";
import { getGuidePose } from "./guide-walk";
import { getNearbyProject } from "./proximity";

const FOLLOW_CAMERA_MAX_WIDTH = 700;
// Leave the booth preview and the space directly in front of its desk clear.
const PASTOR_POSITION = {
  x: BOOTHS[0].x + 54,
  y: BOOTHS[0].y + BOOTH_FOOTPRINT.height / 2 + 180,
};
const LABEL_FONT = "Geist, Pretendard Variable, sans-serif";

function fitLine(
  label: Phaser.GameObjects.Text,
  value: string,
  width: number,
  truncated = false,
): string {
  if (!truncated && label.context.measureText(value).width <= width) return value;
  const characters = Array.from(value.trimEnd());
  while (characters.length && label.context.measureText(`${characters.join("")}…`).width > width)
    characters.pop();
  return `${characters.join("").trimEnd()}…`;
}

export interface GameHandlers {
  onMove(message: Extract<ClientMessage, { type: "move" }>): void;
  onProjectSelect(slug: string): void;
  onOpenChat(): void;
  onTalkToGuide(guide: ShowcaseGuide): void;
  onNearbyChange(slug: string | null): void;
  onReady(): void;
  onError(): void;
}
interface Avatar {
  container: Phaser.GameObjects.Container;
  nameplate: Phaser.GameObjects.Container;
  nameHeight: number;
  bubble: Phaser.GameObjects.Container;
  bubbleText: Phaser.GameObjects.Text;
  bubbleFrame: Phaser.GameObjects.Graphics;
  bubbleTimer?: Phaser.Time.TimerEvent;
  sprite: Phaser.GameObjects.Sprite;
  outfit: number;
  facing: PlayerState["direction"];
  x: number;
  y: number;
}
export class ShowcaseScene extends Phaser.Scene {
  selfId = "";
  enabled = true;
  previewOpen = false;
  joystick = { x: 0, y: 0 };
  players: PlayerState[] = [];
  private avatars = new Map<string, Avatar>();
  private desks = new Map<number, Phaser.GameObjects.Image>();
  private boothLabels: { label: Phaser.GameObjects.Text; title: string }[] = [];
  private keyboard?: Record<string, Phaser.Input.Keyboard.Key>;
  private lastSend = 0;
  private wasMoving = false;
  private nearby: string | null = null;
  private ready = false;
  private followedId = "";
  private guidePose = getGuidePose(Date.now());
  private guideSprite!: Phaser.GameObjects.Sprite;
  private guideShadow!: Phaser.GameObjects.Ellipse;
  constructor(
    private projects: ProjectDetail[],
    private handlers: GameHandlers,
  ) {
    super("showcase");
  }
  preload() {
    this.load.image("school-room", SCHOOL_ART.room);
    this.load.image("school-booth", SCHOOL_ART.booth);
    this.load.spritesheet("school-avatars", SCHOOL_ART.avatars, {
      frameWidth: AVATAR_FRAME.width,
      frameHeight: AVATAR_FRAME.height,
    });
    this.load.spritesheet(SHOWCASE_PASTOR.id, SCHOOL_ART.pastor, {
      frameWidth: AVATAR_FRAME.width,
      frameHeight: AVATAR_FRAME.height,
    });
  }
  create() {
    if (
      !["school-room", "school-booth", "school-avatars"].every((key) =>
        this.textures.exists(key),
      )
    ) {
      this.handlers.onError();
      return;
    }
    this.add
      .image(0, 0, "school-room")
      .setOrigin(0)
      .setDisplaySize(WORLD.width, WORLD.height)
      .setDepth(-1);
    for (const booth of BOOTHS) {
      const project = this.projects.find((p) => p.boothNumber === booth.number);
      const depth = booth.y + BOOTH_FOOTPRINT.height / 2;
      this.add
        .ellipse(booth.x, depth - 6, 150, 28, 0x6a4332, 0.22)
        .setDepth(depth);
      const desk = this.add
        .image(booth.x, depth, "school-booth")
        .setOrigin(0.5, 1)
        .setDepth(depth);
      this.desks.set(booth.number, desk);
      const title = `${String(booth.number).padStart(2, "0")}  ${project?.title ?? booth.exhibitor}`;
      const label = this.add
        .text(booth.x, depth, "", {
          fontFamily: LABEL_FONT,
          fontSize: "17px",
          color: "#322630",
          backgroundColor: "#fff1d3",
          padding: { x: 8, y: 5 },
          fontStyle: "bold",
          align: "center",
        })
        .setOrigin(0.5, 0)
        .setDepth(depth);
      this.boothLabels.push({ label, title });
      if (project)
        this.add
          .zone(
            booth.x,
            depth - desk.displayHeight,
            desk.displayWidth,
            desk.displayHeight + 34,
          )
          .setOrigin(0.5, 0)
          .setInteractive({ useHandCursor: true })
          .on("pointerdown", () => this.handlers.onProjectSelect(project.slug));
    }
    if (this.textures.exists(SHOWCASE_PASTOR.id)) {
      const { x, y } = PASTOR_POSITION;
      this.add.ellipse(x, y, 30, 9, 0x482a22, 0.24).setDepth(y);
      this.add.sprite(x, y, SHOWCASE_PASTOR.id, 0).setOrigin(0.5, 1).setDepth(y);
    }
    this.guideShadow = this.add.ellipse(0, 0, 30, 9, 0x482a22, 0.24);
    this.guideSprite = this.add.sprite(0, 0, "school-avatars").setOrigin(0.5, 1);
    this.updateGuide(0);
    this.keyboard = this.input.keyboard?.addKeys(
      "W,A,S,D,UP,DOWN,LEFT,RIGHT",
      false,
    ) as Record<string, Phaser.Input.Keyboard.Key>;
    // Let Phaser receive the key before suppressing browser scrolling.
    this.input.keyboard?.on("keydown", (event: KeyboardEvent) => {
      if (!this.acceptsInput()) return;
      if (
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key) ||
        (event.key === " " && !(event.target instanceof HTMLButtonElement))
      )
        event.preventDefault();
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === "Enter") {
        const target = event.target;
        if (
          event.defaultPrevented || event.shiftKey || event.isComposing ||
          (target instanceof Element && target.closest("button, a[href], input, textarea, select, [contenteditable]"))
        ) return;
        event.preventDefault();
        this.handlers.onOpenChat();
        return;
      }
      if (event.code !== "KeyE") return;
      event.preventDefault();
      if (this.nearby) {
        this.handlers.onProjectSelect(this.nearby);
        return;
      }
      const self = this.avatars.get(this.selfId);
      if (!self) return;
      const guide = this.guidePose;
      const guideDistance = Math.hypot(self.x - guide.x, self.y - guide.y);
      const pastorDistance = Math.hypot(self.x - PASTOR_POSITION.x, self.y - PASTOR_POSITION.y);
      if (pastorDistance <= SHOWCASE_PASTOR.talkRadius && pastorDistance <= guideDistance)
        this.handlers.onTalkToGuide(SHOWCASE_PASTOR);
      else if (guideDistance <= SHOWCASE_GUIDE.talkRadius)
        this.handlers.onTalkToGuide(SHOWCASE_GUIDE);
    });
    this.scale.on("resize", this.resize, this);
    this.resize();
    this.ready = true;
    this.handlers.onReady();
  }
  private screenPoint(worldX: number, worldY: number) {
    const camera = this.cameras.main;
    return {
      x: camera.x + camera.width / 2 + (worldX - camera.midPoint.x) * camera.zoom,
      y: camera.y + camera.height / 2 + (worldY - camera.midPoint.y) * camera.zoom,
      zoom: camera.zoom,
    };
  }
  getGuideAnchor(guide: ShowcaseGuide) {
    if (!this.ready) return;
    if (guide.id === SHOWCASE_PASTOR.id && !this.textures.exists(guide.id)) return;
    const pose = guide.id === SHOWCASE_PASTOR.id ? PASTOR_POSITION : this.guidePose;
    const point = this.screenPoint(pose.x, pose.y);
    if (point.x < 22 || point.x > this.scale.width - 22 || point.y < 44 || point.y > this.scale.height) return;
    return { x: Math.round(point.x), y: Math.round(point.y), zoom: point.zoom };
  }
  getPreviewAnchor(boothNumber: number) {
    const desk = this.desks.get(boothNumber);
    if (!desk) return;
    const { x, y, zoom } = this.screenPoint(desk.x, desk.y);
    return {
      x: Math.round(x),
      bottom: Math.ceil(y),
      height: Math.ceil(desk.displayHeight * zoom),
      maxWidth: Math.max(this.scale.width < FOLLOW_CAMERA_MAX_WIDTH ? 250 : 0, Math.floor(420 * zoom)),
    };
  }
  private resize() {
    const camera = this.cameras.main;
    const mobile = this.scale.width < FOLLOW_CAMERA_MAX_WIDTH;
    if (mobile) {
      const widthZoom = this.scale.width / 660;
      const heightZoom = (this.scale.height - 108) / WORLD.height;
      const zoom = Phaser.Math.Clamp(Math.max(widthZoom, heightZoom), 0.45, 0.72);
      camera.setBounds(0, 0, WORLD.width, WORLD.height).setZoom(zoom);
    } else {
      this.followedId = "";
      camera
        .stopFollow()
        .removeBounds()
        .setZoom(
          Math.min(
            this.scale.width / WORLD.width,
            this.scale.height / WORLD.height,
          ),
        )
        .centerOn(WORLD.width / 2, WORLD.height / 2);
    }
    const unit = 1 / camera.zoom;
    const titleWidth = Math.min(200, Math.max(72, 320 * camera.zoom - 16)) - 16;
    for (const { label, title } of this.boothLabels) {
      label.setWordWrapWidth(titleWidth, true).setScale(unit);
      label.setY(label.depth + 6 * unit);
      const lines = label.getWrappedText(title);
      label.setText(
        lines.length > 2
          ? [lines[0], fitLine(label, lines[1], titleWidth, true)]
          : lines,
      );
    }
    for (const avatar of this.avatars.values()) this.scaleAvatarLabels(avatar);
  }
  private makeAvatar(player: PlayerState): Avatar {
    const outfit = AVATAR_OUTFIT[player.color];
    const shadow = this.add.ellipse(0, 0, 30, 9, 0x482a22, 0.24);
    const sprite = this.add
      .sprite(0, 0, "school-avatars", getAvatarFrame(outfit, "down", false, 0))
      .setOrigin(0.5, 1);
    const color = Phaser.Display.Color.HexStringToColor(
      COLORS[player.color],
    ).color;
    const label = this.add
      .text(6, 0, player.nickname, {
        fontFamily: LABEL_FONT,
        fontSize: "15px",
        fontStyle: "bold",
        color: "#8cf7e4",
        stroke: "#241921",
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1);
    label.setText(fitLine(label, player.nickname, 192));
    const badge = this.add
      .circle(-label.width / 2 - 2, -label.height / 2, 3.5, color)
      .setStrokeStyle(1.5, 0x241921);
    const nameplate = this.add.container(0, 0, [badge, label]);
    const bubbleFrame = this.add.graphics();
    const bubbleText = this.add
      .text(0, -14, "", {
        fontFamily: LABEL_FONT,
        fontSize: "16px",
        color: "#392719",
        wordWrap: { width: 224, useAdvancedWrap: true },
      })
      .setOrigin(0.5, 1)
      .setLineSpacing(4);
    const bubble = this.add.container(0, 0, [bubbleFrame, bubbleText]).setVisible(false);
    const container = this.add.container(player.x, player.y, [
      shadow,
      sprite,
      nameplate,
      bubble,
    ]);
    const avatar: Avatar = {
      container,
      nameplate,
      nameHeight: label.height,
      bubble,
      bubbleText,
      bubbleFrame,
      sprite,
      outfit,
      facing: player.direction,
      x: player.x,
      y: player.y,
    };
    this.scaleAvatarLabels(avatar);
    return avatar;
  }
  private scaleAvatarLabels(avatar: Avatar) {
    const unit = 1 / this.cameras.main.zoom;
    const nameY = -AVATAR_FRAME.height - 3 * unit;
    avatar.nameplate.setY(nameY).setScale(unit);
    avatar.bubble.setY(nameY - (avatar.nameHeight + 6) * unit).setScale(unit);
  }
  private acceptsInput() {
    return (
      this.enabled &&
      !document.hidden &&
      !document.activeElement?.matches("input, textarea, select, [contenteditable=true]") &&
      !document.querySelector("dialog[open]")
    );
  }
  private poseAvatar(
    avatar: Avatar,
    direction: PlayerState["direction"],
    moving: boolean,
    time: number,
  ) {
    avatar.facing = direction;
    const frame = getAvatarFrame(avatar.outfit, direction, moving, time);
    if (Number(avatar.sprite.frame.name) !== frame) avatar.sprite.setFrame(frame);
    avatar.sprite.setFlipX(direction === "left");
  }
  private updateGuide(time: number) {
    this.guidePose = getGuidePose(Date.now());
    const { x, y, direction, moving } = this.guidePose;
    const frame = getAvatarFrame(GUIDE_OUTFIT, direction, moving, time);
    this.guideShadow.setPosition(x, y).setDepth(y);
    this.guideSprite.setPosition(x, y).setDepth(y).setFlipX(direction === "left");
    if (Number(this.guideSprite.frame.name) !== frame) this.guideSprite.setFrame(frame);
  }
  update(time: number, delta: number) {
    if (!this.ready) return;
    this.updateGuide(time);
    const live = new Set(this.players.map((player) => player.id));
    for (const [id, avatar] of this.avatars)
      if (!live.has(id)) {
        avatar.bubbleTimer?.remove();
        avatar.container.destroy();
        this.avatars.delete(id);
      }
    for (const player of this.players) {
      let avatar = this.avatars.get(player.id);
      if (!avatar) {
        avatar = this.makeAvatar(player);
        this.avatars.set(player.id, avatar);
      }
      // A new connection spawns a new avatar. During play, local input owns its position.
      if (player.id === this.selfId) continue;
      this.poseAvatar(avatar, player.direction, player.moving, time);
      const ratio = Math.min(1, delta / 120);
      avatar.x += (player.x - avatar.x) * ratio;
      avatar.y += (player.y - avatar.y) * ratio;
      avatar.container
        .setPosition(avatar.x, avatar.y)
        .setDepth(avatar.y);
    }
    const self = this.avatars.get(this.selfId);
    if (!self) return;
    if (this.scale.width < FOLLOW_CAMERA_MAX_WIDTH) {
      const camera = this.cameras.main;
      if (this.followedId !== this.selfId) {
        this.followedId = this.selfId;
        camera.startFollow(self.container, true, 0.12, 0.12);
      }
      // Leave room above the local avatar and its labels when the preview is open.
      camera.setFollowOffset(0, this.previewOpen ? 110 : 0);
    }
    let dx = 0,
      dy = 0;
    if (this.acceptsInput()) {
      const k = this.keyboard;
      dx =
        this.joystick.x +
        Number(Boolean(k?.D.isDown || k?.RIGHT.isDown)) -
        Number(Boolean(k?.A.isDown || k?.LEFT.isDown));
      dy =
        this.joystick.y +
        Number(Boolean(k?.S.isDown || k?.DOWN.isDown)) -
        Number(Boolean(k?.W.isDown || k?.UP.isDown));
    }
    const length = Math.hypot(dx, dy);
    if (length > 1) {
      dx /= length;
      dy /= length;
    }
    const speed = (WORLD.speed * Math.min(delta, 40)) / 1000;
    const nextX = { x: self.x + dx * speed, y: self.y };
    if (canMoveTo(self, nextX)) self.x = nextX.x;
    const nextY = { x: self.x, y: self.y + dy * speed };
    if (canMoveTo(self, nextY)) self.y = nextY.y;
    const moving = length > 0.05;
    const direction = moving
      ? Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? "right"
          : "left"
        : dy > 0
          ? "down"
          : "up"
      : self.facing;
    this.poseAvatar(self, direction, moving, time);
    self.container.setPosition(self.x, self.y).setDepth(self.y);
    if (
      (moving && time - this.lastSend >= 250) ||
      (!moving && this.wasMoving)
    ) {
      this.lastSend = time;
      this.handlers.onMove({
        type: "move",
        seq: 0,
        x: self.x,
        y: self.y,
        direction,
        moving,
      });
    }
    this.wasMoving = moving;
    const slug = getNearbyProject(self, this.projects, this.nearby);
    if (slug !== this.nearby) {
      this.nearby = slug;
      this.handlers.onNearbyChange(slug);
    }
  }
  showBubble(message: ChatMessage) {
    const avatar = this.avatars.get(message.senderId);
    if (!avatar) return;
    const { bubble, bubbleText, bubbleFrame } = avatar;
    const body = Array.from(message.body);
    const caption = body.length > 45 ? `${body.slice(0, 44).join("")}…` : message.body;
    const lines = bubbleText.getWrappedText(caption);
    bubbleText.setText(
      lines.length > 3
        ? [lines[0], lines[1], fitLine(bubbleText, lines[2], 224, true)]
        : lines,
    );
    const width = bubbleText.width + 20;
    const height = bubbleText.height + 14;
    bubbleFrame.clear()
      .fillStyle(0xfff6df)
      .fillRoundedRect(-width / 2, -7 - height, width, height, 10)
      .lineStyle(1.5, 0x503827)
      .strokeRoundedRect(-width / 2, -7 - height, width, height, 10)
      .fillTriangle(-7, -8.5, 7, -8.5, 0, 0)
      .strokePoints([{ x: -6, y: -7 }, { x: 0, y: 0 }, { x: 6, y: -7 }]);
    bubble.setVisible(true);
    avatar.bubbleTimer?.remove();
    avatar.bubbleTimer = this.time.delayedCall(4000, () => {
      bubble.setVisible(false);
      avatar.bubbleTimer = undefined;
    });
  }
}
