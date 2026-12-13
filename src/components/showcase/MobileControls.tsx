"use client";
import { useState } from "react";
import styles from "./showcase.module.css";
export function MobileControls({
  onChange,
}: {
  onChange(x: number, y: number): void;
}) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  function reset() {
    setKnob({ x: 0, y: 0 });
    onChange(0, 0);
  }
  function move(e: React.PointerEvent<HTMLDivElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    let x = e.clientX - rect.left - rect.width / 2,
      y = e.clientY - rect.top - rect.height / 2;
    const length = Math.hypot(x, y);
    const travel = Math.max(1, rect.width / 2 - 20);
    if (length > travel) {
      x *= travel / length;
      y *= travel / length;
    }
    setKnob({ x, y });
    onChange(x / travel, y / travel);
  }
  return (
    <div
      className={styles.joystick}
      aria-label="캐릭터 이동 조이스틱"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={reset}
      onPointerCancel={reset}
      onLostPointerCapture={reset}
    >
      <span
        className={styles.joystickKnob}
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}
