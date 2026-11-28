"use client";

import Script from "next/script";
import { useEffect } from "react";

const base = "/assets/showcase-taste";

/** Native kit assets live only as long as this gallery view does. */
export function ShowcaseTheme({ view = "entry" }: { view?: string }) {
  useEffect(() => {
    const html = document.documentElement;
    const root = document.querySelector("[data-showcase-page]");
    const attributes = {
      "data-showcase": "",
      "data-type": "software",
      "data-radius": "soft",
      "data-buttons": "tonal",
      "data-ground": "sky",
      "data-motion": "",
    };
    const previous = Object.fromEntries(
      Object.keys(attributes).map((key) => [key, html.getAttribute(key)]),
    );
    const existingClasses = new Set(html.classList);
    for (const [key, value] of Object.entries(attributes)) html.setAttribute(key, value);
    html.classList.add("m-enter");
    window.dispatchEvent(new Event("showcase:mount"));
    return () => {
      window.dispatchEvent(new CustomEvent("showcase:unmount", { detail: root }));
      for (const [key, value] of Object.entries(previous)) {
        if (value === null) html.removeAttribute(key);
        else html.setAttribute(key, value);
      }
      for (const name of ["m-enter", "m-enter-done", "mo-js", "mo-safe"])
        if (!existingClasses.has(name)) html.classList.remove(name);
    };
  }, [view]);

  return (
    <>
      {/* No precedence: these native links are removed on route unmount. */}
      <link rel="stylesheet" href={`${base}/system.css`} />
      <link rel="stylesheet" href={`${base}/backgrounds/backgrounds.css`} />
      <link rel="stylesheet" href={`${base}/motion/motion.css`} />
      <link rel="stylesheet" href={`${base}/theme.css`} />
      <meta name="page-type" content="software" />
      <meta name="site-kind" content="software" />
      <Script src={`${base}/runtime.js`} type="module" strategy="afterInteractive" />
    </>
  );
}
