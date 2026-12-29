"use client";
import { useEffect } from "react";
import Lightbox from "yet-another-react-lightbox";
import Captions from "yet-another-react-lightbox/plugins/captions";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";
import { useBackToClose } from "./settings";
import type { Scores, Song } from "./types";

/** 악보 전체 화면. 다음 장, 다음 곡으로 넘기고 뒤로 가기로 닫는다. */
export default function ScoreViewer({ songs, scores, song, onClose }: {
  songs: Song[]; scores: Scores; song: number; onClose(): void;
}) {
  const close = useBackToClose(true, onClose);
  const slides = songs.flatMap(({ n, title, key }) => {
    const score = scores[n];
    return Array.from({ length: score?.sheets ?? 0 }, (_, i) => ({
      n,
      src: `/mission/thailand-2027/handbook/score/${n}/${i + 1}`,
      alt: `${title} 악보 ${i + 1}장`,
      title: `${n}. ${title} (${score.key ?? key})` + (score.sheets > 1 ? ` · ${i + 1}/${score.sheets}` : ""),
    }));
  });
  // 노래하는 동안 화면이 꺼지지 않게 한다. 지원하지 않는 휴대폰에서는 그냥 넘어간다.
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let live = true;
    const hold = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock?.request("screen").then((got) => {
        if (live) lock = got;
        else got.release();
      }).catch(() => {});
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", hold);
      lock?.release().catch(() => {});
    };
  }, []);
  return (
    <Lightbox
      open
      close={() => close()}
      index={slides.findIndex((slide) => slide.n === song)}
      slides={slides}
      plugins={[Zoom, Captions]}
      carousel={{ finite: true, preload: 1, padding: 0 }}
      zoom={{ maxZoomPixelRatio: 3, scrollToZoom: true }}
      labels={{ Previous: "이전 장", Next: "다음 장", Close: "닫기", "Zoom in": "확대", "Zoom out": "축소" }}
    />
  );
}
