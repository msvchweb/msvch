import Phaser from "phaser";
import { BOOTHS, WORLD, canMoveTo } from "../../../shared/showcase/map";
import {
  COLORS,
  type ChatMessage,
  type ClientMessage,
  type PlayerState,
  type ProjectDetail,
} from "../../../shared/showcase/protocol";
export interface GameHandlers {
  onMove(message: Extract<ClientMessage, { type: "move" }>): void;
  onProjectSelect(slug: string): void;
  onNearbyChange(slug: string | null): void;
  onReady(): void;
}
interface Avatar {
  container: Phaser.GameObjects.Container;
  bubble: Phaser.GameObjects.Text;
  face: Phaser.GameObjects.Graphics;
  facing: string;
  x: number;
  y: number;
  target: PlayerState;
}
export class ShowcaseScene extends Phaser.Scene {
  selfId = "";
  enabled = true;
  joystick = { x: 0, y: 0 };
  players: PlayerState[] = [];
  private avatars = new Map<string, Avatar>();
  private keyboard?: Record<string, Phaser.Input.Keyboard.Key>;
  private lastSend = 0;
  private wasMoving = false;
  private nearby: string | null = null;
  private ready = false;
  private followedId = "";
  constructor(
    private projects: ProjectDetail[],
    private handlers: GameHandlers,
  ) {
    super("showcase");
  }
  create() {
    const floor = this.add.graphics();
    floor.fillStyle(0xa6b5c6).fillRect(0, 0, WORLD.width, WORLD.height);
    floor
      .fillStyle(0xcbd5e0)
      .fillRect(24, 24, WORLD.width - 48, WORLD.height - 48);
    for (let y = 32; y < WORLD.height - 32; y += 32)
      for (let x = 32; x < WORLD.width - 32; x += 32)
        floor
          .fillStyle((x / 32 + y / 32) % 2 ? 0xe7ecf1 : 0xe2e8ee)
          .fillRect(x, y, 31, 31);
    floor.fillStyle(0xd0dbe7).fillRoundedRect(350, 355, 580, 140, 16);
    floor.lineStyle(2, 0xb4c4d6).strokeRoundedRect(365, 370, 550, 110, 10);
    this.add
      .text(640, 405, "우리의 작은 전시회", {
        fontFamily: "Geist, Pretendard Variable, sans-serif",
        fontSize: "20px",
        color: "#405773",
        fontStyle: "bold",
      })
      .setOrigin(0.5);
    this.add
      .text(640, 443, "AI  ·  CREATIVE  SHOWCASE", {
        fontFamily: "Geist Mono, monospace",
        fontSize: "13px",
        color: "#5c718b",
        letterSpacing: 3,
      })
      .setOrigin(0.5);
    this.add
      .text(640, 77, "우리의 첫 번째 작품 전시회", {
        fontFamily: "Geist, Pretendard Variable, sans-serif",
        fontSize: "24px",
        color: "#293e59",
        fontStyle: "bold",
      })
      .setOrigin(0.5);
    for (const [index, booth] of BOOTHS.entries()) {
      const project = this.projects.find((p) => p.boothNumber === booth.number);
      const color = [
        0x5267c9, 0x6c8ca6, 0x729d9a, 0xc3aa77, 0x6d86a5, 0x979f7b, 0xaf8e7f,
      ][index];
      const stand = this.add.graphics().setPosition(booth.x, booth.y);
      stand.fillStyle(0x344963, 0.15).fillRoundedRect(-112, -60, 224, 143, 9);
      stand.fillStyle(0xa8b8cb).fillRoundedRect(-110, -68, 220, 136, 7);
      stand.fillStyle(0xf7f9fc).fillRoundedRect(-104, -62, 208, 120, 4);
      stand.fillStyle(color).fillRoundedRect(-82, -48, 164, 65, 3);
      stand
        .fillStyle(0xffffff, 0.65)
        .fillRoundedRect(-65, -35, 130, 8, 2)
        .fillRoundedRect(-65, -20, 80, 5, 2)
        .fillRoundedRect(-65, -8, 105, 5, 2);
      this.add
        .text(
          booth.x,
          booth.y + 37,
          project
            ? Array.from(project.title).slice(0, 17).join("")
            : "작품을 준비하고 있어요",
          {
            fontFamily: "Geist, Pretendard Variable, sans-serif",
            fontSize: "13px",
            color: "#34485f",
            fontStyle: "bold",
          },
        )
        .setOrigin(0.5);
      this.add
        .text(
          booth.x - 92,
          booth.y - 84,
          String(booth.number).padStart(2, "0"),
          {
            fontFamily: "Geist Mono, monospace",
            fontSize: "12px",
            color: "#ffffff",
            backgroundColor: "#1f2de6",
            padding: { x: 7, y: 4 },
          },
        )
        .setOrigin(0, 0.5);
      this.add
        .text(booth.x, booth.y + 99, project?.authorName ?? "COMING SOON", {
          fontFamily: "Geist, Pretendard Variable, sans-serif",
          fontSize: "12px",
          color: "#566a80",
        })
        .setOrigin(0.5);
      if (project)
        this.add
          .zone(booth.x, booth.y, 230, 145)
          .setInteractive({ useHandCursor: true })
          .on("pointerdown", () => this.handlers.onProjectSelect(project.slug));
    }
    for (const x of [73, 1207])
      for (const y of [340, 490, 850]) {
        const plant = this.add.graphics();
        plant.fillStyle(0x8e9bac).fillRect(x - 12, y + 13, 24, 21);
        plant.fillStyle(0x567c6d).fillCircle(x, y, 22);
        plant.fillStyle(0x779a88).fillCircle(x - 7, y - 6, 13);
        plant.fillStyle(0x9ab4a4).fillCircle(x + 7, y - 11, 10);
      }
    this.add
      .text(640, 912, "↑  자유롭게 걸으며 작품을 만나 보세요  ↑", {
        fontFamily: "Geist, Pretendard Variable, sans-serif",
        fontSize: "12px",
        color: "#566d86",
      })
      .setOrigin(0.5);
    this.keyboard = this.input.keyboard?.addKeys(
      "W,A,S,D,UP,DOWN,LEFT,RIGHT,E",
      false,
    ) as Record<string, Phaser.Input.Keyboard.Key>;
    // Let Phaser receive the key before suppressing browser scrolling.
    this.input.keyboard?.on("keydown", (event: KeyboardEvent) => {
      if (
        this.enabled &&
        !document.querySelector("dialog[open]") &&
        !document.activeElement?.matches(
          "input,textarea,select,[contenteditable=true]",
        ) &&
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(
          event.key,
        )
      )
        event.preventDefault();
    });
    this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height);
    this.scale.on("resize", this.resize, this);
    this.resize();
    this.ready = true;
    this.handlers.onReady();
  }
  private resize() {
    const camera = this.cameras.main;
    const mobile = this.scale.width < 700;
    camera.setZoom(
      mobile
        ? 1
        : Math.min(
            this.scale.width / WORLD.width,
            this.scale.height / WORLD.height,
          ),
    );
    if (!mobile) {
      this.followedId = "";
      camera.stopFollow();
      camera.centerOn(WORLD.width / 2, WORLD.height / 2);
    }
  }
  private makeAvatar(player: PlayerState): Avatar {
    const draw = this.add.graphics();
    const color = Phaser.Display.Color.HexStringToColor(
      COLORS[player.color],
    ).color;
    draw.fillStyle(0x3f5237, 0.18).fillEllipse(0, 6, 27, 10);
    draw.fillStyle(0x334841).fillRect(-8, 0, 6, 8).fillRect(2, 0, 6, 8);
    draw.fillStyle(color).fillRoundedRect(-10, -14, 20, 18, 3);
    draw.fillStyle(0xeac7a1).fillRect(-7, -27, 14, 14);
    draw.fillStyle(0x4b4137).fillRect(-8, -30, 16, 7).fillRect(-8, -24, 3, 6);
    const face = this.add.graphics();
    const label = this.add
      .text(0, -42, player.nickname, {
        fontFamily: "Geist, Pretendard Variable, sans-serif",
        fontSize: "11px",
        color: "#293b52",
        backgroundColor: "#fffffff0",
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5);
    const bubble = this.add
      .text(0, -70, "", {
        fontFamily: "Geist, Pretendard Variable, sans-serif",
        fontSize: "12px",
        color: "#293b52",
        backgroundColor: "#ffffff",
        padding: { x: 10, y: 7 },
        wordWrap: { width: 170 },
      })
      .setOrigin(0.5, 1)
      .setVisible(false);
    const container = this.add.container(player.x, player.y, [
      draw,
      face,
      label,
      bubble,
    ]);
    return {
      container,
      bubble,
      face,
      facing: "",
      x: player.x,
      y: player.y,
      target: player,
    };
  }
  private faceDirection(avatar: Avatar, direction: PlayerState["direction"]) {
    if (avatar.facing === direction) return;
    avatar.facing = direction;
    const face = avatar.face.clear().fillStyle(0x4b4137);
    if (direction === "up") face.fillRect(-7, -24, 14, 10);
    else if (direction === "left") face.fillRect(-6, -21, 2, 2);
    else if (direction === "right") face.fillRect(4, -21, 2, 2);
    else face.fillRect(-4, -21, 2, 2).fillRect(3, -21, 2, 2);
  }
  update(time: number, delta: number) {
    if (!this.ready) return;
    const live = new Set(this.players.map((player) => player.id));
    for (const [id, avatar] of this.avatars)
      if (!live.has(id)) {
        avatar.container.destroy();
        this.avatars.delete(id);
      }
    for (const player of this.players) {
      let avatar = this.avatars.get(player.id);
      if (!avatar) {
        avatar = this.makeAvatar(player);
        this.avatars.set(player.id, avatar);
      }
      if (avatar.target !== player) {
        avatar.target = player;
        if (
          player.id === this.selfId &&
          Math.hypot(avatar.x - player.x, avatar.y - player.y) > 90
        ) {
          avatar.x = player.x;
          avatar.y = player.y;
        }
      }
      if (player.id !== this.selfId) {
        this.faceDirection(avatar, player.direction);
        const ratio = Math.min(1, delta / 120);
        avatar.x += (player.x - avatar.x) * ratio;
        avatar.y += (player.y - avatar.y) * ratio;
      }
      avatar.container
        .setPosition(
          avatar.x,
          avatar.y + (player.moving ? Math.sin(time / 85) * 1.2 : 0),
        )
        .setDepth(avatar.y);
    }
    const self = this.avatars.get(this.selfId);
    if (!self) return;
    if (this.scale.width < 700 && this.followedId !== this.selfId) {
      this.followedId = this.selfId;
      this.cameras.main.startFollow(self.container, true, 0.12, 0.12);
    }
    const active = document.activeElement;
    const canInput =
      this.enabled &&
      !document.hidden &&
      !active?.matches("input, textarea, select, [contenteditable=true]") &&
      !document.querySelector("dialog[open]");
    let dx = 0,
      dy = 0;
    if (canInput) {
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
      : self.target.direction;
    this.faceDirection(self, direction);
    self.container
      .setPosition(self.x, self.y + (moving ? Math.sin(time / 85) * 1.2 : 0))
      .setDepth(self.y);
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
    const near = BOOTHS.find(
      (booth) => Math.hypot(booth.x - self.x, booth.y - self.y) < 190,
    );
    const slug = near
      ? (this.projects.find((p) => p.boothNumber === near.number)?.slug ?? null)
      : null;
    if (slug !== this.nearby) {
      this.nearby = slug;
      this.handlers.onNearbyChange(slug);
    }
    if (
      canInput &&
      slug &&
      this.keyboard &&
      Phaser.Input.Keyboard.JustDown(this.keyboard.E)
    )
      this.handlers.onProjectSelect(slug);
  }
  showBubble(message: ChatMessage) {
    const avatar = this.avatars.get(message.senderId);
    if (!avatar) return;
    avatar.bubble
      .setText(Array.from(message.body).slice(0, 45).join(""))
      .setVisible(true);
    this.time.delayedCall(4000, () => {
      if (avatar.bubble.active) avatar.bubble.setVisible(false);
    });
  }
}
