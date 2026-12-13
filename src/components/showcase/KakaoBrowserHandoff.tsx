"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./showcase.module.css";

const attemptKey = "showcase-kakao-browser-attempted";

function openExternalBrowser() {
  const url = encodeURIComponent(window.location.href);
  try {
    window.location.assign(`kakaotalk://web/openExternal?url=${url}`);
  } catch {
    // The on-screen menu instructions remain usable if navigation is blocked.
  }
}

export function KakaoBrowserHandoff() {
  const attempted = useRef(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (attempted.current) return;
    attempted.current = true;
    try {
      if (sessionStorage.getItem(attemptKey)) return;
      sessionStorage.setItem(attemptKey, "1");
    } catch {
      // A restricted webview can still try handing off the current page.
    }
    openExternalBrowser();
  }, []);

  if (dismissed) return null;

  return (
    <aside role="region" className={styles.browserHandoff} aria-label="카카오톡 브라우저 안내">
      <p>전환이 안 되면 카카오톡 메뉴에서 ‘다른 브라우저로 열기’를 선택해 주세요.</p>
      <button type="button" onClick={openExternalBrowser}>기본 브라우저로 열기</button>
      <button type="button" onClick={() => setDismissed(true)} aria-label="안내 닫기">×</button>
    </aside>
  );
}
