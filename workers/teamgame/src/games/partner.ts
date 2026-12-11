import {
  next,
  paths,
  range,
  sample,
  selected,
  turn,
  wait,
  type Play,
  type Rules,
} from "./rules";

function clue(s: Play, seat: number, parts: string[]) {
  return parts
    .filter(
      (_, i) =>
        i % s.size === seat ||
        (seat >= parts.length && i === seat % parts.length),
    )
    .join(" · ");
}
function role(s: Play, seat: number) {
  return (seat + s.size - (s.stage % s.size)) % s.size;
}
const cipher: Rules = {
  unit: "점",
  board(s, seat) {
    const info = clue(
      s,
      seat,
      range(6).map((i) => i + 1 + "번 " + (sample(s, 2, i) ? "켜기" : "끄기")),
    );
    const prompt = "내 단서 · " + info;
    if (seat) return wait(prompt, "1번 팀원에게 단서를 알려 주세요.");
    return {
      prompt,
      hint: "단서를 모아 등불을 켜거나 끄세요.",
      columns: 3,
      choices: [
        ...range(6).map((i) => i + 1 + (s.tiles[i] ? " ☀" : " ○")),
        "정답 확인",
      ],
    };
  },
  choose(s, seat, choice, time) {
    if (choice < 6) {
      s.tiles[choice] = Number(!s.tiles[choice]);
      return;
    }
    if (range(6).every((i) => (s.tiles[i] ?? 0) === sample(s, 2, i))) {
      s.score = 1;
      s.secondary = -(s.moves * 100000 + time);
      s.done = true;
    } else {
      s.moves++;
      s.note = "다시 확인해요 · 오답 " + s.moves + "회";
    }
  },
  label: (s) =>
    s.done
      ? "성공 · 오답 " + s.moves + "회"
      : "미해결 · " + s.moves + "회 시도",
};

const signs = ["◆", "●", "▲"];
const silent: Rules = {
  unit: "건",
  board(s, seat) {
    const duty = role(s, seat);
    if (duty > 1) return wait("다음 배송을 준비해요");
    if (duty === 0)
      return {
        ...selected(
          s,
          seat,
          signs,
          "목적지 " + signs[sample(s, 3)] + " 신호를 보내세요",
        ),
        columns: 3,
      };
    const sign = s.votes[s.stage % s.size];
    if (sign < 0) return wait("운전 담당 · 신호를 기다려요");
    return {
      prompt: "받은 신호 · " + signs[sign],
      choices: paths.map((p, i) => p + " " + signs[(i + sample(s, 3, 1)) % 3]),
      columns: 3,
    };
  },
  choose(s, seat, choice) {
    if (turn(s, seat)) s.votes[seat] = choice;
    else next(s, 10, (choice + sample(s, 3, 1)) % 3 === sample(s, 3));
  },
};

function stops(s: Play) {
  return [1 + sample(s, 2), 3 + sample(s, 3, 1), 6 + sample(s, 2, 2)];
}
function distance(a: number, b: number) {
  return (
    Math.abs((a % 3) - (b % 3)) +
    Math.abs(Math.floor(a / 3) - Math.floor(b / 3))
  );
}
const map: Rules = {
  unit: "점",
  label: (s) => (s.done ? s.moves + "칸 완주" : "이동 " + s.moves + "칸"),
  board(s, seat) {
    const hint = clue(
      s,
      seat,
      stops(s).map((i) => i + 1 + "번을 경유해요"),
    );
    const here = s.tiles.at(-1) ?? 0;
    if (seat)
      return {
        ...wait(hint, "1번 팀원에게 길을 안내해요"),
        cells: range(9).map((i) => (here === i ? "●" : String(i + 1))),
        width: 3,
      };
    return {
      prompt: hint,
      hint: "1번 출발 · 9번 도착 · 상하좌우 한 칸씩",
      choices: range(9).map((i) =>
        here === i ? "●" : String(i + 1) + (s.tiles.includes(i) ? " ✓" : ""),
      ),
      disabled: range(9).filter((i) => distance(here, i) !== 1),
      columns: 3,
    };
  },
  choose(s, seat, choice) {
    if (!s.tiles.includes(choice)) s.tiles.push(choice);
    else s.tiles = [...s.tiles.filter((tile) => tile !== choice), choice];
    s.moves++;
    if (choice === 8) {
      if (stops(s).every((i) => s.tiles.includes(i))) {
        s.done = true;
        s.score = 1;
        s.secondary = -s.moves;
      } else s.note = "빠진 경유지가 있어요";
    } else s.note = "";
  },
};

function numberFor(s: Play) {
  return s.tiles.at(-1) ?? sample(s, 10);
}
const keyChain: Rules = {
  unit: "개",
  board(s, seat) {
    const offset = s.tiles.length;
    if (!turn(s, seat, offset))
      return wait(((s.stage + offset) % s.size) + 1 + "번이 열쇠를 만드는 중");
    return {
      prompt:
        numberFor(s) +
        " + " +
        (sample(s, 9, offset + 1) + 1) +
        " 의 일의 자리는?",
      hint: offset + 1 + " / 3 단계",
      columns: 5,
      choices: range(10).map(String),
    };
  },
  choose(s, seat, choice) {
    const answer = (numberFor(s) + sample(s, 9, s.tiles.length + 1) + 1) % 10;
    if (answer !== choice) {
      next(s, 12, false);
      return;
    }
    s.tiles.push(choice);
    if (s.tiles.length === 3) next(s, 12, true);
  },
};

const shapes = ["빨간", "파란", "초록", "노란"];
const items = ["모자", "가방", "신발"];
const lost: Rules = {
  unit: "개",
  board(s, seat) {
    const color = sample(s, 4),
      item = sample(s, 3, 1);
    const prompt = clue(s, seat, [
      shapes[color] + "색 물건이에요",
      "찾는 물건은 " + items[item] + "입니다",
    ]);
    if (seat) return wait(prompt, "1번 팀원과 단서를 합치세요.");
    return {
      prompt,
      hint: "함께 찾은 물건을 고르세요. " + (s.stage + 1) + " / 6",
      columns: 3,
      choices: shapes.flatMap((color) =>
        items.map((item) => color + " " + item),
      ),
    };
  },
  choose(s, seat, choice) {
    s.secondary--;
    if (choice === sample(s, 4) * 3 + sample(s, 3, 1)) next(s, 6, true);
    else s.note = "다른 물건이에요";
  },
};

const orbit: Rules = {
  unit: "개",
  advance(s, elapsed) {
    s.moves = Math.floor(elapsed / 1000) % 4;
  },
  board(s, seat) {
    const duty = role(s, seat);
    if (duty > 1) return wait("다음 궤도 교대를 기다려요");
    if (duty === 0) {
      if (s.tiles.length)
        return wait(
          "출발점 " + (s.tiles[0] + 1) + "번",
          "회수 담당자에게 출발점을 알려 주세요.",
        );
      return {
        prompt: "출발 지점이 움직여요",
        hint: "발사한 뒤 확정된 출발 번호를 동료에게 알려 주세요.",
        cells: range(4).map((i) => (i === s.moves ? "●" : String(i + 1))),
        width: 4,
        choices: ["화물 발사"],
        columns: 1,
      };
    }
    if (!s.tiles.length) return wait("출발 신호를 기다려요");
    return {
      prompt: "출발점에서 " + (1 + sample(s, 3)) + "칸 이동",
      hint: "1 → 2 → 3 → 4 → 1 순서로 돌아요.",
      choices: ["1", "2", "3", "4"],
      columns: 4,
    };
  },
  choose(s, seat, choice) {
    if (turn(s, seat)) s.tiles.push(s.moves);
    else next(s, 10, (s.tiles[0] + 1 + sample(s, 3)) % 4 === choice);
  },
};

function rainCell(s: Play) {
  // Each section gets exactly one shower. Seats rotate after each repair.
  const cells = range(9);
  const initial = { ...s, stage: 0 };
  for (let i = cells.length - 1; i > 0; i--) {
    const j = sample(initial, i + 1, i);
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  return cells[s.stage];
}
const roof: Rules = {
  unit: "칸",
  board(s, seat) {
    const duty = role(s, seat);
    if (duty > 1) return wait("다음 수리 순서를 기다려요");
    const numbers = range(9).map((i) => String(i + 1));
    if (duty === 0)
      return {
        prompt: "빗방울 위치를 알려 주세요",
        hint: "수리 담당자가 덮개를 놓습니다.",
        cells: numbers.map((n, i) => (i === rainCell(s) ? "☂ " + n : n)),
        width: 3,
        choices: [],
      };
    return {
      prompt: "어디에 덮개를 놓을까요?",
      hint: "관측자의 말을 듣고 골라요.",
      choices: numbers,
      columns: 3,
    };
  },
  choose(s, seat, choice) {
    next(s, 9, choice === rainCell(s));
  },
};

const stones: Rules = {
  unit: "칸",
  board(s, seat) {
    const duty = role(s, seat);
    if (duty > 1) return wait("다음 구간 준비");
    return {
      ...selected(
        s,
        seat,
        ["한 칸", "두 칸", "세 칸"],
        duty === 0
          ? "안전한 거리 " + (sample(s, 3) + 1) + "칸 · 돌을 고정하세요"
          : "팀원에게 듣고 보폭을 골라요",
      ),
      hint: "연속 성공 " + s.moves + "칸",
      columns: 3,
    };
  },
  choose(s, seat, choice) {
    s.votes[seat] = choice;
    const first = s.votes[s.stage % s.size],
      second = s.votes[(s.stage + 1) % s.size];
    if (first < 0 || second < 0) return;
    const win = first === second && first === sample(s, 3);
    const best = s.score;
    s.moves = win ? s.moves + 1 : 0;
    next(s, 30, win);
    s.score = Math.max(best, s.moves);
  },
};

const words = [
  ["우리는", "내가", "친구들이", "우리 가족이"],
  ["같이", "오늘", "먼저", "매일"],
  ["웃어요", "노래해요", "뛰어요", "걸어요"],
];
const sentences: Rules = {
  unit: "문장",
  board(s, seat) {
    const slot = s.tiles.length;
    const target = words.map((options, i) => options[sample(s, 4, i)]);
    const completed = s.tiles.map((v, i) => words[i][v]).join(" ");
    const prompt = (completed || "첫 단어") + "  …";
    const info =
      target.join("").replaceAll(" ", "").length +
      "글자(공백 제외) · " +
      target[1] +
      " 포함 · " +
      target[2] +
      "로 끝나요";
    if (!turn(s, seat, slot))
      return wait(
        prompt,
        info + " · " + (((s.stage + slot) % s.size) + 1) + "번 차례",
      );
    return { prompt, hint: info, choices: words[slot], columns: 2 };
  },
  choose(s, seat, choice) {
    s.tiles.push(choice);
    if (s.tiles.length !== 3) return;
    const right = s.tiles.every((v, i) => v === sample(s, 4, i));
    next(s, 10, right);
  },
};
export const partnerRules: Record<number, Rules> = {
  11: cipher,
  12: silent,
  13: map,
  14: keyChain,
  15: lost,
  17: orbit,
  19: roof,
  20: stones,
  25: sentences,
};
