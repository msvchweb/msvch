const escape = (text) => String(text).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);

export function captionPages(words, start, duration) {
  const pages = [];
  let page = [];
  let length = 0;
  let previousEnd = 0;
  for (const word of words) {
    const from = Math.max(previousEnd, 0, word.start - start);
    const to = Math.min(duration, word.end - start);
    if (to <= from) continue;
    if (page.length && (length + word.text.length + 1 > 28 ||
        from - page.at(-1).end > 0.4 || to - page[0].start > 3.1)) {
      pages.push(page);
      page = [];
      length = 0;
    }
    page.push({ ...word, start: from, end: to });
    previousEnd = to;
    length += word.text.length + 1;
  }
  if (page.length) pages.push(page);
  return pages;
}

export function composition(clip, duration, wide) {
  const stamp = (seconds) => seconds.toFixed(5);
  const captions = captionPages(clip.words, clip.start, duration).map((page, index) => {
    const start = page[0].start;
    const end = page.at(-1).end;
    const words = page.map((word) =>
      '<span data-on="' + stamp(word.start) + '" data-off="' + stamp(word.end) +
        '" class="' + (word.emphasis ? 'emphasis' : '') + '">' + escape(word.text) + '</span>').join(" ");
    return '<div id="cap-' + index + '" class="clip caption" data-track-index="3" data-start="' +
      stamp(start) + '" data-duration="' + stamp(end - start) + '">' + words + '</div>';
  }).join("\n");
  return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>' +
    '@font-face{font-family:Shorts;src:url("font.ttf");font-weight:100 900;font-display:block}' +
    '*{box-sizing:border-box}body{margin:0;background:#10191e;color:#fff;font-family:Shorts,sans-serif}' +
    '#short{position:relative;width:1080px;height:1920px;overflow:hidden;background:#10191e}' +
    '#picture{position:absolute;left:0;top:0;width:1080px;height:1920px;object-fit:' + (wide ? 'contain' : 'cover') + '}' +
    '.shade{position:absolute;inset:0;background:linear-gradient(180deg,#0009,transparent 29%,transparent 58%,#000b)}' +
    '.wide .shade{background:linear-gradient(180deg,#17252f,transparent 29%,transparent 62%,#10191e)}' +
    '.hook{position:absolute;top:205px;left:88px;max-width:830px;font-size:82px;line-height:1.13;font-weight:850;word-break:keep-all;text-wrap:balance;text-shadow:0 5px 22px #000c}' +
    '.caption{position:absolute;left:80px;right:149px;bottom:430px;text-align:center;font-size:60px;line-height:1.28;font-weight:760;word-break:keep-all;text-wrap:balance;text-shadow:0 3px 6px #000,0 4px 20px #000}' +
    '.wide .caption{bottom:385px}.caption span{white-space:nowrap}.caption .active{color:#ffe07e}' +
    '</style></head><body><main id="short" class="' + (wide ? 'wide' : '') +
    '" data-composition-id="short" data-start="0" data-fps="30" data-width="1080" data-height="1920" data-duration="' + stamp(duration) +
    '"><video id="picture" src="source.mp4" muted playsinline data-start="0" data-duration="' + stamp(duration) +
    '" data-track-index="0"></video><audio id="sound" src="source.mp4" data-start="0" data-duration="' + stamp(duration) +
    '" data-track-index="1"></audio><div class="shade"></div><div id="hook" class="clip hook" data-track-index="2" data-start="0" data-duration="' +
    stamp(Math.min(2.2, duration)) + '">' + escape(clip.hook) + '</div>' + captions +
    '</main><script src="gsap.min.js"></script><script>const timeline=gsap.timeline({paused:true});' +
    'const terms=Array.from(document.querySelectorAll(".emphasis"));const clock={value:0};' +
    'timeline.to(clock,{value:' + stamp(duration) + ',duration:' + stamp(duration) + ',ease:"none",onUpdate(){for(const word of terms){word.classList.toggle("active",clock.value>=Number(word.dataset.on)&&clock.value<Number(word.dataset.off));}}},0);' +
    'window.__timelines={short:timeline};</script></body></html>';
}
