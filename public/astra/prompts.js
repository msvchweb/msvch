import { byId, defaults, ratios } from "./catalog.js";

export function durationOf(item, values) {
  const seconds = Number(values.seconds);
  return Number.isFinite(seconds) && seconds >= 0.5 && seconds <= 120 ? seconds : item.seconds;
}

function sceneText(item, values = {}, detailed = false) {
  const seconds = durationOf(item, values);
  const lines = item.fields.flatMap((field) => {
    const custom = String(values[field.key] ?? "").trim();
    const value = custom || (field.optional ? "" : field.example);
    return value ? [field.label + ": " + value] : [];
  });
  if (values.start?.trim()) lines.push("시작 시점: " + values.start.trim());
  lines.push("길이: " + seconds + "초");
  lines.unshift(item.motion);
  if (detailed) {
    const at = (fraction) => Number((seconds * fraction).toFixed(2));
    lines.push("", "장면 타이밍", "• 초반 (0–" + at(0.22) + "초): 배경을 준비하고 첫 요소를 배치해 주세요.",
      "• 중반 (" + at(0.22) + "–" + at(0.76) + "초): 위에 설명한 핵심 움직임을 실행해 주세요.",
      "• 후반 (" + at(0.76) + "–" + seconds + "초): 결과를 읽을 시간을 주고 끝 프레임을 확인해 주세요.",
      "작은 화면에서도 글자가 읽히도록 여백과 대비를 확보하고, 장면 시작·종료에서 요소가 잘리지 않는지 확인해 주세요.");
  }
  return lines.join("\n");
}

function requestLine(settings, following) {
  const command = { codex: "$hyperframes ", claude: "/hyperframes ", generic: "" }[settings.tool] || "";
  return command + "HyperFrames로 " + following;
}

function sharedText(settings) {
  return [
    "화면 비율: " + (ratios[settings.ratio] || ratios[defaults.ratio]),
    settings.mood?.trim() && "색과 분위기: " + settings.mood.trim(),
    settings.video?.trim() && "기존 영상 파일: " + settings.video.trim() + " (원본을 보존하고 지정된 구간에 합성해 주세요.)"
  ].filter(Boolean).join("\n");
}

export function makePrompt(item, values, settings, detailed) {
  return [requestLine(settings, item.name + " (" + item.english + ") 장면을 만들어 주세요."), sceneText(item, values, detailed), sharedText(settings)].join("\n\n");
}

function readTime(text) {
  const match = text.match(/^(?:(\d+):([0-5]?\d(?:\.\d+)?)|(\d+(?:\.\d+)?))\s*초?$/);
  if (!match) return null;
  const seconds = match[3] ? Number(match[3]) : Number(match[1]) * 60 + Number(match[2]);
  return Number.isFinite(seconds) ? seconds : null;
}

// 명시한 위치는 순서 변경 후에도 유지한다. 시작점을 해석할 수 없으면 다음 자동 배치도 미정이다.
export function composeScenes(entries, settings) {
  const ranges = [];
  const warnings = [];
  const scenes = [];
  let cursor = 0;
  for (const entry of entries) {
    const item = byId.get(entry.id);
    const index = scenes.length + 1;
    const values = entry.values;
    const time = values.start?.trim();
    const start = time ? readTime(time) : cursor;
    if (start === null) {
      if (time) warnings.push(index + "번 시작 시점을 계산할 수 없어요. 초 또는 분:초 형식으로 입력해 주세요.");
      cursor = null;
    } else {
      cursor = Number((start + durationOf(item, values)).toFixed(6));
      for (const earlier of ranges) {
        if (earlier.start < cursor && start < earlier.end) {
          warnings.push(earlier.index + "번과 " + index + "번 장면의 시간이 겹쳐요.");
        }
      }
      ranges.push({ index, start, end: cursor });
    }
    const placed = { ...values, start: time || (start === null ? "이전 장면 직후" : start + "초") };
    const heading = index + ". " + item.name + " (" + item.english + ")";
    scenes.push(heading + "\n" + sceneText(item, placed, entry.detailed));
  }
  const text = scenes.length ? [
    requestLine(settings, "아래 장면을 한 프로젝트에 목록 순서로 구성해 주세요. 시작 시점과 길이를 확인해 주세요."),
    sharedText(settings),
    ...scenes,
  ].join("\n\n") : "";
  return { text, warnings };
}
