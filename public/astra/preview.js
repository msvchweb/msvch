const palettes = {
  navy: ["#412838", "#65465c", "#a9f2d1", "#fff7fb", "#ecd4e4"],
  mint: ["#d9eae0", "#c2dccd", "#0e795b", "#193c30", "#46665a"],
  sand: ["#eee0cb", "#e2c6a1", "#a34525", "#482d23", "#715748"],
  iris: ["#ddd9f4", "#c7bfeb", "#584a9c", "#262044", "#524971"],
  pink: ["#f5d9de", "#eec2c7", "#9a3150", "#4a2533", "#6d4352"]
};
const limit = (n) => Math.max(0, Math.min(n, 1));
const out = (n) => 1 - (1 - limit(n)) ** 3;
const step = (t, start, length) => out((t - start) / length);
const TAU = Math.PI * 2;
export const staticFrame = 0.72;

function box(ctx, x, y, w, h, fill, radius = 0) {
  if (w <= 0 || h <= 0) return;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
}
function circle(ctx, x, y, r, fill) {
  if (r <= 0) return;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}
function stroke(ctx, points, color, width = 2) {
  if (points.length < 2) return;
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = width;
  ctx.stroke();
}
function label(ctx, value, x, y, size, color, { align = "left", max = 335, weight = 760, mono = false } = {}) {
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.font = weight + " " + size + "px " + (mono ? "Consolas, monospace" : '"Malgun Gothic", "Apple SD Gothic Neo", sans-serif');
  const text = String(value).replace(/\s+/g, " ");
  ctx.fillText(text.length > 48 ? text.slice(0, 47) + "…" : text, x, y, max);
}
function faded(ctx, amount, callback) {
  ctx.save();
  ctx.globalAlpha *= limit(amount);
  callback();
  ctx.restore();
}
function polygon(ctx, points, fill) {
  ctx.beginPath();
  for (const [index, [x, y]] of points.entries()) {
    if (index) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
export function graphPoints(raw) {
  const rows = raw.replace(/(\d),(?=\d{3}(?:\D|$))/g, "$1").split(/[,;\n]+/).map((row) => row.trim()).filter(Boolean);
  const points = rows.flatMap((row, i) => {
    const match = row.match(/(-?\d+(?:\.\d+)?)\s*[^\d]*$/);
    return match ? [{ name: row.slice(0, match.index).trim() || String(i + 1), value: Number(match[1]) }] : [];
  });
  return points.filter(point => Number.isFinite(point.value));
}
function graphData(raw, fallback) {
  const points = graphPoints(raw);
  return points.length >= 2 ? points.slice(0, 7) : fallback;
}

function drawLine(ctx, width, height, t, data, header, palette) {
  const [bg, , ink, white, dim] = palette;
  box(ctx, 0, 0, width, height, bg);
  const left = width * .096;
  const right = width * .92;
  const top = height * .247;
  const baseline = height * .83;
  const hi = Math.max(1, ...data.map((point) => point.value));
  const lo = Math.min(0, ...data.map((point) => point.value));
  const span = hi - lo;
  const maxValue = Math.ceil(hi + span * .17);
  const fw = Math.max(14, width * .037);
  label(ctx, header, width * .06, height * .125, fw, white, { max: width * .68 });
  for (let i = 0; i <= 4; i++) {
    const y = top + (baseline - top) * i / 4;
    faded(ctx, i === 4 ? .48 : .2, () => stroke(ctx, [[left, y], [right, y]], dim, 1));
    label(ctx, Math.round(maxValue - (maxValue - lo) * i / 4), left - width * .018, y, width * .028, dim, { align: "right", mono: true, max: left * .83 });
  }
  const points = data.map(({ value, name }, index) => [
    left + (right - left) * (.04 + .9 * index / (data.length - 1)),
    baseline - (value - lo) / (maxValue - lo) * (baseline - top), name
  ]);
  for (const [x, , name] of points) label(ctx, name, x, height * .91, width * .029, dim, { align: "center", max: (right - left) / data.length * .9, weight: 600 });
  const count = step(t, .04, .72) * (points.length - 1);
  const segment = Math.floor(count);
  const end = points[segment];
  const next = points[segment + 1] || end;
  const active = [end[0] + (next[0] - end[0]) * (count - segment), end[1] + (next[1] - end[1]) * (count - segment)];
  const slice = [...points.slice(0, segment + 1), active];
  const tint = ctx.createLinearGradient(0, top, 0, baseline);
  tint.addColorStop(0, "#76eea354");
  tint.addColorStop(1, "#76eea307");
  polygon(ctx, [[slice[0][0], baseline], ...slice, [active[0], baseline]], tint);
  ctx.save();
  ctx.shadowColor = "#93efb193";
  ctx.shadowBlur = 10;
  stroke(ctx, slice, ink, width * .006);
  ctx.restore();
  circle(ctx, active[0], active[1], width * .017, "#a9f2c431");
  circle(ctx, active[0], active[1], width * .007, ink);
  const last = step(t, .61, .25);
  if (last > 0) faded(ctx, last, () => {
    const x = Math.min(active[0] - width * .026, width * .865);
    const y = Math.max(height * .145, active[1] - height * .18);
    box(ctx, x, y, width * .07, height * .103, ink, 7);
    label(ctx, data.at(-1).value, x + width * .035, y + height * .052, fw * .7, bg, { mono: true, align: "center", max: width * .06 });
  });
}

function fillPhoto(ctx, x, y, w, h, photo, t, variant = 0) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (photo?.naturalWidth) {
    const scale = Math.max(w / photo.naturalWidth, h / photo.naturalHeight) * (1 + t * .16);
    const dw = photo.naturalWidth * scale;
    const dh = photo.naturalHeight * scale;
    ctx.drawImage(photo, x + (w - dw) * (.5 + t * .14), y + (h - dh) * .5, dw, dh);
  } else {
    const sky = ctx.createLinearGradient(x, y, x + w, y + h);
    const colors = [["#f0c9a2", "#8cb1a1", "#496e57"], ["#f4d088", "#af9079", "#65577d"], ["#c8d7d2", "#789293", "#29545c"]][variant % 3];
    sky.addColorStop(0, colors[0]); sky.addColorStop(1, colors[1]);
    box(ctx, x, y, w, h, sky);
    circle(ctx, x + w * (.72 - t * .14), y + h * .25, w * .085, "#ffecba");
    for (let i = 0; i < 4; i++) {
      const level = y + h * (.42 + i * .14);
      const drift = w * (i * .04 - t * .09);
      const range = [[x - w * .2, y + h], [x - w * .2, level], [x + w * .12 + drift, level - h * .1], [x + w * .36 + drift, level + h * .12], [x + w * .6 + drift, level - h * .16], [x + w * .93 + drift, level + h * .09], [x + w * 1.2, level - h * .04], [x + w * 1.2, y + h]];
      faded(ctx, .35 + i * .17, () => polygon(ctx, range, colors[2]));
    }
  }
  ctx.restore();
}

export function preview(canvas, item, t = staticFrame, values = {}, photo = null) {
  const ctx = canvas.getContext("2d");
  const [bg, panel, accent, ink, dim] = palettes[item.style];
  const width = canvas.width;
  const height = canvas.height;
  const value = (key, fallback = "") => String(values[key]?.trim() || item.fields.find((field) => field.key === key)?.example || fallback);
  const name = value("title", item.name);
  const supporting = value("sub");
  const descriptor = value("data");
  const center = { align: "center" };
  const short = (raw) => raw.split(/[,·;\n]/).map((part) => part.trim()).filter(Boolean).slice(0, 5);
  const a = step(t, .05, .37);
  const b = step(t, .23, .46);
  ctx.clearRect(0, 0, width, height);
  box(ctx, 0, 0, width, height, bg);

  if (item.id === "line") {
    drawLine(ctx, width, height, t, graphData(descriptor, graphPoints(item.fields.find(field => field.key === "data").example)), name, palettes.navy);
    return;
  }
  if (item.id === "pan" || item.id === "photo-title") {
    fillPhoto(ctx, 0, 0, width, height, photo, t);
    const shadow = ctx.createLinearGradient(0, height * .35, 0, height);
    shadow.addColorStop(0, "#10171100");
    shadow.addColorStop(1, item.id === "pan" ? "#10171171" : "#101711cb");
    box(ctx, 0, 0, width, height, shadow);
    faded(ctx, a, () => label(ctx, name, width * .082, height * (.77 + (1 - a) * .07), Math.min(width * .08, height * .16), "#fff6e5", { max: width * .84 }));
    if (item.id === "photo-title") faded(ctx, b, () => label(ctx, supporting, width * .085, height * .875, Math.min(width * .038, height * .09), "#fff6e5", { max: width * .83 }));
    return;
  }

  ctx.save();
  const scale = Math.min(width / 400, height / 225);
  ctx.translate((width - 400 * scale) / 2, (height - 225 * scale) / 2);
  ctx.scale(scale, scale);

  if (item.category === "transition") {
    box(ctx, 0, 0, 400, 225, panel);
    label(ctx, "이전 장면", 200, 116, 30, dim, center);
    const nextScene = () => {
      box(ctx, 0, 0, 400, 225, accent);
      label(ctx, name, 200, 116, 34, "#fff", center);
    };
    if (item.id === "iris") {
      ctx.beginPath(); ctx.arc(200, 112, Math.max(.01, a * 245), 0, TAU); ctx.clip(); nextScene();
    } else if (item.id === "wipe") {
      const position = -160 + a * 710;
      for (let i = 0; i < 3; i++) polygon(ctx, [[0,0],[position - i * 27,0],[position - 116 - i * 27,225],[0,225]], [dim, "#62b19a", accent][i]);
      faded(ctx, b, () => label(ctx, name, 200, 116, 34, bg, center));
    } else if (item.id === "flash") {
      if (t >= .25) nextScene();
      const glow = Math.max(0, 1 - Math.abs(t - .25) / .24);
      const band = ctx.createLinearGradient(0, 0, 400, 0);
      band.addColorStop(0, "#fff2");
      band.addColorStop(.55, "#fff");
      band.addColorStop(1, "#fff2");
      faded(ctx, glow, () => box(ctx, 0, 0, 400, 225, band));
    } else {
      ctx.beginPath();
      for (let i = 0; i < 24; i++) {
        const row = Math.floor(i / 6);
        const col = i % 6;
        const p = step(t, .035 + (row + col) * .038, .34);
        ctx.rect(col * (400 / 6), row * 56.25, (400 / 6) * p, 56.25);
      }
      ctx.clip(); nextScene();
    }
    ctx.restore();
    return;
  }

  for (let y = 23; y < 220; y += 19) {
    for (let x = 20; x < 400; x += 19) faded(ctx, .18, () => circle(ctx, x, y, .75, dim));
  }
  if (item.id === "lower-third") {
    ctx.save();
    ctx.translate(-80 * (1 - a), 0);
    faded(ctx, a, () => {
      box(ctx, 33, 100, 239, 79, panel, 9);
      box(ctx, 33, 100, 6, 79, accent, 3);
      label(ctx, name, 55, 129, 27, ink, { max: 185 });
      faded(ctx, b, () => label(ctx, supporting, 55, 156, 15, dim, { max: 184 }));
    });
    ctx.restore();
  } else if (item.id === "counter") {
    const numeric = descriptor.replace(/(\d),(?=\d{3}(?:\D|$))/g, "$1");
    const match = numeric.match(/-?\d+(?:\.\d+)?/);
    const target = Number(match?.[0] || 128);
    const suffix = match ? numeric.slice(match.index + match[0].length) : "";
    const current = Number((b * target).toFixed(match?.[0].includes(".") ? 1 : 0));
    label(ctx, name, 200, 55, 17, dim, center);
    label(ctx, current.toLocaleString("ko-KR") + suffix, 200, 120, 64, accent, { ...center, mono: !suffix });
    box(ctx, 124, 174, 152, 4, panel, 2);
    box(ctx, 124, 174, 152 * b, 4, accent, 2);
  } else if (item.id === "kinetic" || item.id === "caption" || item.id === "highlight") {
    const words = name.trim().split(/\s+/).slice(0, 6);
    if (item.id === "caption") {
      box(ctx, 32, 83, 336, 65, panel, 9);
      const active = Math.min(words.length - 1, Math.floor(t * words.length));
      const count = words.length;
      words.forEach((word, i) => {
        const x = 48 + (304 / count) * i;
        if (i === active || (t > .84 && word === supporting)) box(ctx, x, 99, 304 / count - 4, 32, accent, 5);
        label(ctx, word, x + (304 / count - 4) / 2, 116, 21, i === active || (t > .84 && word === supporting) ? bg : ink, { ...center, max: 304 / count - 9 });
      });
    } else if (item.id === "highlight") {
      label(ctx, name, 200, 106, 29, ink, center);
      const position = Math.max(0, name.indexOf(supporting));
      const maxLine = Math.min(130, Math.max(42, supporting.length * 21));
      const left = Math.max(35, Math.min(340 - maxLine, 200 - Math.min(165, name.length * 12) + position * 15));
      stroke(ctx, [[left, 130], [left + b * maxLine * .51, 132], [left + b * maxLine, 128]], accent, 5);
    } else {
      const lines = words.length > 3 ? [words.slice(0, 3).join(" "), words.slice(3).join(" ")] : [words.slice(0, -1).join(" "), words.at(-1)];
      faded(ctx, a, () => label(ctx, lines[0], 200, 77 + 24 * (1 - a), 34, ink, center));
      faded(ctx, b, () => label(ctx, lines[1], 200, 135 + 35 * (1 - b), 51 + Math.sin(b * Math.PI) * 7, accent, center));
    }
  } else if (item.id === "steps" || item.id === "timeline" || item.id === "kpi") {
    const parts = short(descriptor);
    label(ctx, name, 200, 49, 21, ink, center);
    if (item.id === "timeline") {
      stroke(ctx, [[46, 114], [46 + 308 * b, 114]], accent, 3);
      parts.forEach((part, i) => {
        const x = 62 + (276 / Math.max(1, parts.length - 1)) * i;
        const f = step(t, .13 + i * .08, .28);
        faded(ctx, f, () => {
          circle(ctx, x, 114, 7, accent);
          label(ctx, part, x, i % 2 ? 151 : 82, 15, ink, { ...center, max: 85 });
        });
      });
    } else {
      const gap = 8;
      const cardWidth = 326 / parts.length - gap;
      parts.forEach((part, i) => {
        const x = 38 + (cardWidth + gap) * i;
        const f = step(t, .11 + i * .08, .34);
        const y = 91 + (1 - f) * 25;
        faded(ctx, f, () => {
          box(ctx, x, y, cardWidth, 76, panel, 8);
          if (item.id === "steps") {
            circle(ctx, x + cardWidth / 2, y + 22, 12, accent);
            label(ctx, i + 1, x + cardWidth / 2, y + 22, 13, bg, center);
            label(ctx, part, x + cardWidth / 2, y + 52, 15, ink, { ...center, max: cardWidth - 10 });
            if (i) stroke(ctx, [[x - gap - 3, y + 39], [x + 2, y + 39]], accent, 2);
          } else {
            const matches = part.match(/^(.*?)\s+(\d.*)$/);
            label(ctx, matches?.[1] || part, x + cardWidth / 2, y + 24, 13, dim, { ...center, max: cardWidth - 10 });
            label(ctx, matches?.[2] || "↑", x + cardWidth / 2, y + 52, 24, accent, { ...center, max: cardWidth - 10 });
          }
        });
      });
    }
  } else if (item.id === "bars") {
    const parts = graphData(descriptor, [{ name: "영상", value: 78 }, { name: "카드", value: 52 }, { name: "글", value: 36 }]);
    const hi = Math.max(0, ...parts.map((part) => part.value));
    const lo = Math.min(0, ...parts.map((part) => part.value));
    const unit = 95 / (hi - lo || 1);
    const baseline = 175 - -lo * unit;
    label(ctx, name, 200, 41, 20, ink, center);
    stroke(ctx, [[42, baseline], [358, baseline]], dim, 1);
    parts.forEach(({ name: part, value: n }, i) => {
      const x = 49 + i * 301 / parts.length;
      const h = step(t, .13 + i * .07, .43) * n * unit;
      const w = Math.min(54, 231 / parts.length);
      box(ctx, x, Math.min(baseline, baseline - h), w, Math.abs(h), i % 2 ? dim : accent, 5);
      label(ctx, part, x + w / 2, 191, 13, dim, { ...center, max: 287 / parts.length });
      faded(ctx, b, () => label(ctx, n, x + w / 2, n >= 0 ? baseline - h - 10 : baseline + 10, 13, ink, center));
    });
  } else if (item.id === "donut" || item.id === "countdown") {
    const display = Number(descriptor.match(/\d+/)?.[0] || 5);
    const count = item.id === "countdown";
    const portion = count ? 1 - t : b * limit(display / 100);
    circle(ctx, 200, 103, 64, panel);
    circle(ctx, 200, 103, 52, bg);
    ctx.beginPath(); ctx.arc(200, 103, 58, -Math.PI / 2, -Math.PI / 2 + TAU * portion);
    ctx.strokeStyle = accent; ctx.lineWidth = 11; ctx.lineCap = "round"; ctx.stroke();
    label(ctx, count ? Math.max(1, Math.ceil(display * (1 - t))) : Math.round(portion * 100) + "%", 200, 105, 37, ink, { ...center, mono: true });
    label(ctx, name, 200, 191, 16, dim, center);
  } else if (item.id === "orbit" || item.id === "polaroid" || item.id === "tilt") {
    const frame = (x, y, w, h, angle, factor, index) => faded(ctx, factor, () => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      box(ctx, -w / 2, -h / 2, w, h, "#fffbf2", 5);
      fillPhoto(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h - 17, photo, t, index);
      ctx.restore();
    });
    if (item.id === "orbit") {
      const positions = Array.from({ length: 5 }, (_, i) => {
        const angle = i * TAU / 5 + t * TAU;
        return { angle, depth: Math.cos(angle), index: i };
      }).sort((first, second) => first.depth - second.depth);
      for (const { angle, depth, index } of positions) {
        const factor = .8 + .28 * depth;
        frame(200 + Math.sin(angle) * 104, 97 + depth * 19, 105 * factor, 86 * factor, Math.sin(angle) * .13, .8 + depth * .18, index);
      }
    } else if (item.id === "tilt") {
      const angle = Math.sin(t * TAU);
      ctx.save(); ctx.translate(200, 101);
      ctx.transform(1 - Math.abs(angle) * .17, angle * .12, -angle * .12, 1, 0, 0);
      frame(0, 0, 177, 111, angle * .14, a, 1);
      const shine = ctx.createLinearGradient(-80, 0, 80, 0);
      shine.addColorStop(0, "#fff0"); shine.addColorStop(limShine(t), "#fff7"); shine.addColorStop(1, "#fff0");
      faded(ctx, b, () => box(ctx, -84, -50, 168, 91, shine, 3));
      ctx.restore();
    } else {
      for (let i = 0; i < 3; i++) {
        const f = step(t, .06 + i * .14, .48);
        frame(131 + i * 64, 94 - (1 - f) * 120 + (i % 2) * 7, 111, 102, (i - 1) * .22, f, i);
      }
    }
    label(ctx, name, 200, 182, 20, ink, center);
  } else if (item.id === "diorama") {
    const parts = short(descriptor);
    label(ctx, name, 200, 41, 21, ink, center);
    parts.forEach((part, i) => {
      const f = step(t, .08 + i * .08, .49);
      const x = 78 + (245 / Math.max(1, parts.length - 1)) * i;
      const y = 120 - (1 - f) * 68 + i * 6;
      faded(ctx, f, () => {
        polygon(ctx, [[x-38,y],[x,y-23],[x+38,y],[x,y+22]], accent);
        polygon(ctx, [[x-38,y],[x,y+22],[x,y+52],[x-38,y+25]], panel);
        polygon(ctx, [[x+38,y],[x,y+22],[x,y+52],[x+38,y+25]], dim);
        label(ctx, part, x, y + 65, 14, ink, { ...center, max: 71 });
      });
    });
  } else if (item.id === "compare" || item.id === "split") {
    const go = short(descriptor);
    label(ctx, name, 200, 38, 21, ink, center);
    if (item.id === "compare") {
      fillPhoto(ctx, 54, 59, 292, 110, null, 0, 2);
      const position = 75 + 247 * a;
      ctx.save(); ctx.beginPath(); ctx.rect(54, 59, Math.max(0, position - 54), 110); ctx.clip();
      fillPhoto(ctx, 54, 59, 292, 110, null, 0, 0);
      ctx.restore();
      stroke(ctx, [[position, 59], [position, 169]], "#fff", 3);
      circle(ctx, position, 114, 10, "#fff");
    } else {
      faded(ctx, a, () => {
        box(ctx, 37, 62, 157, 104, panel, 8);
        circle(ctx, 115, 99, 18, accent);
        box(ctx, 88, 121, 54, 35, accent, 15);
      });
      faded(ctx, b, () => {
        box(ctx, 206, 62, 157, 104, accent, 8);
        for (let i = 0; i < 4; i++) box(ctx, 226, 85 + 16 * i, 106 - 14 * (i % 3), 4, panel, 2);
      });
    }
    label(ctx, go[0] || "왼쪽", 111, 188, 15, dim, center);
    label(ctx, go[1] || "오른쪽", 284, 188, 15, dim, center);
  } else if (item.id === "callout") {
    box(ctx, 47, 55, 306, 122, panel, 10);
    for (let i = 0; i < 4; i++) box(ctx, 65, 79 + 22 * i, 81 - 5 * i, 5, dim, 3);
    circle(ctx, 169, 135, 8 + 4 * Math.sin(a * Math.PI), accent);
    stroke(ctx, [[169, 135], [169 + 44 * b, 135 - 47 * b], [169 + 76 * b, 135 - 47 * b]], accent, 2);
    faded(ctx, b, () => { box(ctx, 227, 71, 108, 32, accent, 5); label(ctx, name, 281, 87, 14, bg, { ...center, max: 97 }); });
  } else if (item.id === "logo") {
    const corners = [[200,48], [242,72], [242,117], [200,141], [158,117], [158,72], [200,48]];
    const phase = a * 6;
    const point = Math.min(5, Math.floor(phase));
    const first = corners[point];
    const next = corners[point + 1];
    const frac = phase - point;
    faded(ctx, b * .27, () => polygon(ctx, corners, accent));
    stroke(ctx, [...corners.slice(0, point + 1), [first[0] + frac * (next[0] - first[0]), first[1] + frac * (next[1] - first[1])]], accent, 4);
    faded(ctx, b, () => label(ctx, name, 200, 174, 21, ink, center));
  } else if (item.id === "ticker") {
    box(ctx, 36, 137, 328, 45, panel, 5);
    ctx.save(); ctx.beginPath(); ctx.rect(132, 137, 230, 45); ctx.clip();
    const offset = 369 - t * 435;
    for (let i = 0; i < 2; i++) label(ctx, descriptor, offset + 352 * i, 160, 15, ink, { max: 330 });
    ctx.restore();
    box(ctx, 36, 137, 103, 45, accent, 5);
    label(ctx, name, 87, 160, 15, bg, { ...center, max: 92 });
  } else if (item.id === "event") {
    faded(ctx, a, () => {
      box(ctx, 131, 30, 138, 68, panel, 11);
      box(ctx, 131, 30, 138, 8, accent, 4);
      label(ctx, descriptor, 200, 68, 21, accent, { ...center, max: 122 });
    });
    faded(ctx, b, () => {
      label(ctx, name, 200, 132, 28, ink, center);
      label(ctx, supporting, 200, 163, 16, dim, center);
    });
  } else if (item.id === "quote") {
    faded(ctx, a, () => label(ctx, "“", 71, 84, 88, accent));
    faded(ctx, b, () => {
      label(ctx, name, 200, 114, 26, ink, { ...center, max: 286 });
      label(ctx, supporting, 200, 155, 15, dim, center);
    });
  } else if (item.id === "quiz" || item.id === "question") {
    const quiz = item.id === "quiz";
    faded(ctx, a, () => {
      box(ctx, 37, 60, 326, 58, panel, 9);
      circle(ctx, 64, 89, 15, accent);
      label(ctx, "Q", 64, 90, 16, bg, center);
      label(ctx, name, 89, 89, 21, ink, { max: 258 });
    });
    const f = step(t, quiz ? .44 : .2, .34);
    faded(ctx, f, () => {
      const text = quiz ? descriptor : supporting;
      box(ctx, 110, 133 + 15 * (1 - f), 180, 42, quiz ? accent : panel, 8);
      label(ctx, text, 200, 155 + 15 * (1 - f), quiz ? 23 : 16, quiz ? bg : dim, { ...center, max: 162 });
    });
  } else {
    const cta = item.id === "outro";
    faded(ctx, a, () => label(ctx, cta ? name : supporting, 200, cta ? 86 : 74, cta ? 25 : 16, dim, center));
    faded(ctx, b, () => {
      const y = (cta ? 139 : 123) + (1 - b) * 28;
      if (cta) box(ctx, 83, y - 21, 234, 42, accent, 9);
      label(ctx, cta ? descriptor : name, 200, y, cta ? 22 : 42, cta ? "#fff" : ink, { ...center, max: cta ? 204 : 325 });
      if (!cta) stroke(ctx, [[159, 169], [159 + 82 * b, 169]], accent, 4);
    });
  }
  ctx.restore();
}

function limShine(t) { return .05 + .9 * limit(t); }
