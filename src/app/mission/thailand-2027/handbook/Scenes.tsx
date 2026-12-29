"use client";
import { useRef, type CSSProperties } from "react";
import Image from "next/image";
import { motion, useScroll, useTransform } from "motion/react";
import { FLOWER, FROND, LETTERS, NEIGHBORS, THAILAND } from "./cover-shapes";
import s from "./handbook.module.css";

export function Flower({ className }: { className?: string }) {
  return (
    <svg viewBox="-60 -60 120 120" className={className} aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <ellipse key={i} cx="0" cy="-30" rx="21" ry="27" transform={`rotate(${i * 60})`} fill="currentColor" />
      ))}
      <circle r="13" className={s.pistil} />
    </svg>
  );
}

/** 표지. 인쇄본 표지를 층으로 나눠, 스크롤에 따라 서로 다른 속도로 움직인다. */
export function Cover({ moving }: { moving: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: box, offset: ["start start", "end start"] });
  const to = (distance: number) => [0, moving ? distance : 0];
  const title = useTransform(scrollYProgress, [0, 1], to(120));
  const flower = useTransform(scrollYProgress, [0, 1], to(200));
  const sun = useTransform(scrollYProgress, [0, 1], to(-190));
  const hills = useTransform(scrollYProgress, [0, 1], to(-60));
  const stampY = useTransform(scrollYProgress, [0, 1], to(-70));
  const stampTurn = useTransform(scrollYProgress, [0, 1], [5, moving ? -9 : 5]);
  const left = useTransform(scrollYProgress, [0, 1], to(-150));
  const right = useTransform(scrollYProgress, [0, 1], to(150));
  return (
    <div ref={box} className={s.cover}>
      <h1 className={s.hidden}>2027 LOVE THAILAND Hand Book · 명성비전교회 태국단기선교</h1>
      <svg viewBox="0 0 1000 1316" className={s.coverart} aria-hidden>
        <rect width="1000" height="1316" fill="#f34a22" />
        <motion.g style={{ y: sun }}><g className={s.rise}><circle cx="250" cy="975" r="290" fill="#ffcf4b" /></g></motion.g>
        <motion.g style={{ y: hills }}>
          <path d="M-20 1010C140 960 300 1000 480 960S820 830 1020 800V1500H-20Z" fill="#ff9d33" />
          <path d="M-20 1120C180 1080 330 1110 520 1040S860 990 1020 1000V1500H-20Z" fill="#1b745c" />
          <path d="M-20 1170C240 1120 420 1180 600 1190S880 1100 1020 1070V1500H-20Z" fill="#133d34" />
        </motion.g>
        <motion.g style={{ x: left }}>
          <g className={s.swayleft} fill="#133d34">
            <path d={FROND} transform="translate(-70 1130) rotate(-22) scale(.95)" />
            <path d={FROND} transform="translate(-60 1220) rotate(4) scale(.85)" />
          </g>
        </motion.g>
        <motion.g style={{ x: right }}>
          <g className={s.swayright} fill="#133d34">
            <path d={FROND} transform="translate(1070 1100) scale(-.95 .95) rotate(-24)" />
            <path d={FROND} transform="translate(1060 1210) scale(-.8 .8) rotate(6)" />
          </g>
        </motion.g>
        <motion.g style={{ y: title }} fill="#fff5d9">
          <text x="56" y="76" className={s.coveryear}>2027</text>
          <path d="M190 61H750" stroke="#fff5d9" strokeWidth="2.5" />
          <text x="944" y="76" textAnchor="end" className={s.coverbook}>Hand Book</text>
          {LETTERS.map((d, i) => <path key={i} d={d} fillRule="evenodd" className={s.letter} style={{ "--i": i } as CSSProperties} />)}
        </motion.g>
        <motion.g style={{ rotate: flower, transformBox: "fill-box", transformOrigin: "center" }}>
          <path d={FLOWER} fill="#ffcf4b" fillRule="evenodd" className={s.bloom} />
        </motion.g>
        <motion.g style={{ y: stampY, rotate: stampTurn, transformBox: "fill-box", transformOrigin: "center" }}>
          <g className={s.stamp}>
            <rect x="262" y="566" width="476" height="690" fill="#fff5d9" />
            <rect x="262" y="566" width="476" height="690" fill="none" stroke="#f34a22" strokeWidth="13" strokeLinecap="round" strokeDasharray="0 23.3" className={s.perforation} />
            <svg x="290" y="594" width="420" height="634" viewBox="0 0 212 320" preserveAspectRatio="xMidYMid slice">
              <rect width="212" height="330" fill="#9adcee" />
              <path d={NEIGHBORS} fill="#ecebe4" stroke="#c9ccc2" strokeWidth=".7" />
              <path d={THAILAND} fill="#ffe2a1" stroke="#133d34" strokeWidth="1.1" strokeLinejoin="round" />
              <g className={s.maplabel}>
                <circle cx="86" cy="153.5" r="2.2" fill="#133d34" /><text x="90" y="156">방콕</text>
                <circle cx="45.8" cy="53.8" r="2" fill="#133d34" /><text x="43" y="64" textAnchor="middle">도이인타논</text>
                <circle cx="55.6" cy="49.6" r="7" className={s.ping} />
                <circle cx="55.6" cy="49.6" r="3.2" fill="#f34a22" /><text x="62" y="49" className={s.here}>치앙마이</text>
              </g>
              <rect x="6" y="6" width="62" height="13" fill="#133d34" /><text x="37" y="15.6" textAnchor="middle" className={s.mapname}>THAILAND</text>
            </svg>
          </g>
        </motion.g>
      </svg>
      <div className={s.coverfoot}>
        <Image src="/logo.png" alt="명성비전교회" width={250} height={70} />
        <b>태국단기선교</b>
      </div>
    </div>
  );
}

const START = [330, 40], BEND = [190, -14], END = [52, 118];
const at = (t: number, i: 0 | 1) => (1 - t) ** 2 * START[i] + 2 * (1 - t) * t * BEND[i] + t * t * END[i];
const heading = (t: number) => {
  const slope = (i: 0 | 1) => 2 * (1 - t) * (BEND[i] - START[i]) + 2 * t * (END[i] - BEND[i]);
  return (Math.atan2(slope(1), slope(0)) * 180) / Math.PI;
};

/** 인천과 치앙마이 사이를 스크롤만큼 날아가는 비행 경로. */
export function Flight({ home, moving }: { home: boolean; moving: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: box, offset: ["start 0.9", "end 0.3"] });
  const flown = useTransform(scrollYProgress, (p) => (moving ? p : 1));
  const place = (p: number) => (home ? 1 - p : p);
  const x = useTransform(flown, (p) => at(place(p), 0));
  const y = useTransform(flown, (p) => at(place(p), 1));
  const rotate = useTransform(flown, (p) => heading(place(p)) + (home ? 180 : 0));
  return (
    <div ref={box} className={s.flight}>
      <svg viewBox="0 0 380 156" role="img" aria-label={home ? "치앙마이에서 인천으로" : "인천에서 치앙마이로"}>
        <path d={`M${START}Q${BEND} ${END}`} className={s.route} />
        <motion.path
          d={home ? `M${END}Q${BEND} ${START}` : `M${START}Q${BEND} ${END}`}
          className={s.flown} style={{ pathLength: flown }}
        />
        <circle cx={START[0]} cy={START[1]} r="5" /><text x={START[0]} y={START[1] + 24} textAnchor="middle">인천</text>
        <circle cx={END[0]} cy={END[1]} r="5" /><text x={END[0]} y={END[1] + 27} textAnchor="middle">치앙마이</text>
        <motion.g style={{ x, y, rotate }} className={s.plane}>
          <path d="M15 0C15-2 11-2.6 8-2.6H3L-4-12H-7.500L-3.500-2.600H-9L-12-6H-14.500L-12.500 0L-14.500 6H-12L-9 2.600H-3.500L-7.500 12H-4L3 2.600H8C11 2.600 15 2 15 0Z" />
        </motion.g>
      </svg>
    </div>
  );
}

/** 찬양 간지. 딥그린이 화면을 채우며 꽃이 펼쳐진다. */
export function Divider({ title, moving }: { title: string; moving: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: box, offset: ["start end", "center center"] });
  const clipPath = useTransform(scrollYProgress, (p) => (moving ? `circle(${12 + p * 90}% at 50% 50%)` : "none"));
  const scale = useTransform(scrollYProgress, [0, 1], [moving ? 0.2 : 1, 1]);
  const rotate = useTransform(scrollYProgress, [0, 1], [moving ? -200 : 0, 0]);
  return (
    <div ref={box} className={s.divider}>
      <motion.div style={{ clipPath }}>
        <motion.span style={{ scale, rotate }}><Flower /></motion.span>
        <h2>{title}</h2>
      </motion.div>
    </div>
  );
}
