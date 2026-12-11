import { next, range, sample, type Play, type Rules } from "./rules";

function shape(rotation: number, flipped: boolean) {
  const mask = Array<string>(9).fill("·");
  for (const point of [0, 3, 6, 7]) {
    let x = point % 3,
      y = Math.floor(point / 3);
    if (flipped) x = 2 - x;
    for (let i = 0; i < rotation % 4; i++) [x, y] = [2 - y, x];
    mask[y * 3 + x] = "■";
  }
  return mask;
}

function silhouette(stamp: boolean): Rules {
  return {
    unit: stamp ? "장" : "개",
    board(s) {
      const wanted = shape(sample(s, 4), stamp && sample(s, 2, 1) === 1);
      const mine = shape(s.tiles[0] ?? 0, !!s.tiles[1]);
      return {
        prompt: stamp ? "빈칸에 도장을 맞추세요" : "그림자와 같게 돌리세요",
        hint: "왼쪽은 목표 · 오른쪽은 내 조각",
        width: 7,
        cells: range(3).flatMap((i) => [
          ...wanted.slice(i * 3, i * 3 + 3),
          "│",
          ...mine.slice(i * 3, i * 3 + 3),
        ]),
        columns: stamp ? 3 : 2,
        choices: stamp ? ["회전 ↻", "좌우 반전", "찍기"] : ["회전 ↻", "확인"],
      };
    },
    choose(s, seat, choice) {
      if (choice === 0) {
        s.tiles[0] = ((s.tiles[0] ?? 0) + 1) % 4;
        return;
      }
      if (stamp && choice === 1) {
        s.tiles[1] = Number(!s.tiles[1]);
        s.tiles[0] = (4 - (s.tiles[0] ?? 0)) % 4;
        return;
      }
      const wanted = shape(sample(s, 4), stamp && sample(s, 2, 1) === 1);
      const mine = shape(s.tiles[0] ?? 0, !!s.tiles[1]);
      const gaps = mine.filter((v, i) => v !== "■" && wanted[i] === "■").length;
      if (stamp) s.secondary -= gaps;
      next(s, 8, gaps === 0);
    },
  };
}

// A and B differ on both axes. At least one pair of creases aligns them.
const pairs = [
  [0, 5],
  [1, 14],
  [3, 12],
  [4, 9],
  [6, 11],
  [2, 13],
  [0, 15],
  [8, 13],
];
function fold(index: number, line: number) {
  let x = index % 4,
    y = Math.floor(index / 4);
  const crease = (line % 3) + 1;
  if (line < 3 && x >= crease) x = 2 * crease - x - 1;
  if (line >= 3 && y >= crease) y = 2 * crease - y - 1;
  return x + 4 * y;
}
const paper: Rules = {
  unit: "장",
  board(s) {
    const [a, b] = pairs[(s.stage + s.seed) % pairs.length];
    return {
      prompt: "A와 B를 겹치게 접으세요",
      hint:
        "두 칸 사이의 선을 골라요 · " +
        (s.tiles.length ? "첫 선을 골랐어요" : "첫 번째 선"),
      cells: range(16).map((i) => (i === a ? "A" : i === b ? "B" : "·")),
      width: 4,
      columns: 3,
      choices: ["세로 1", "세로 2", "세로 3", "가로 1", "가로 2", "가로 3"],
      selected: s.tiles[0],
    };
  },
  choose(s, seat, choice) {
    s.tiles.push(choice);
    if (s.tiles.length < 2) return;
    const [a, b] = pairs[(s.stage + s.seed) % pairs.length];
    // Evaluate each axis independently so an overhang cannot wrap to a different row.
    const [vertical, horizontal] = [
      s.tiles.find((n) => n < 3),
      s.tiles.find((n) => n >= 3),
    ];
    const valid =
      vertical !== undefined &&
      horizontal !== undefined &&
      fold(a % 4, vertical) === fold(b % 4, vertical) &&
      fold(a - (a % 4), horizontal) === fold(b - (b % 4), horizontal);
    s.secondary--;
    if (valid) next(s, 8, true);
    else {
      s.note = "다른 두 선으로 다시 시도해요";
      s.tiles = [];
    }
  },
};

function gardens(s: Play) {
  return range(9).map((i) => sample(s, 3, i) + 1);
}
const dam: Rules = {
  unit: "송이",
  board(s) {
    const amounts = gardens(s);
    return {
      prompt: "물이 닿을 두 줄을 고르세요",
      hint: "가로와 세로 한 줄씩 · 겹친 칸은 한 번만 세요",
      cells: amounts.map((n, i) =>
        s.tiles[0] === Math.floor(i / 3) ? "💧" + n : "✿" + n,
      ),
      width: 3,
      columns: 3,
      choices: range(3).map(
        (i) => (s.tiles.length ? "세로 " : "가로 ") + (i + 1),
      ),
    };
  },
  choose(s, seat, choice) {
    if (!s.tiles.length) {
      s.tiles.push(choice);
      return;
    }
    const count = gardens(s).reduce(
      (sum, n, i) =>
        sum + (Math.floor(i / 3) === s.tiles[0] || i % 3 === choice ? n : 0),
      0,
    );
    s.score += count;
    next(s, 6, false);
    s.note = count + "송이 개화";
  },
};

function crosses(a: number, b: number, c: number, d: number) {
  const inside = (x: number) => Math.min(a, b) < x && x < Math.max(a, b);
  return inside(c) !== inside(d);
}
const stars: Rules = {
  unit: "점",
  board(s) {
    return {
      prompt: "선이 겹치지 않게 이어요",
      hint: "빛나는 별에서 시작해 여섯 별을 모두 연결하세요.",
      choices: range(6).map((i) => "★ " + (i + 1)),
      path: s.tiles,
      disabled: s.tiles.length
        ? s.tiles
        : range(6).filter((i) => i !== sample(s, 6)),
    };
  },
  choose(s, seat, choice) {
    const path = s.tiles;
    if (path.length) {
      s.score++;
      for (let i = 1; i < path.length - 1; i++) {
        if (crosses(path[path.length - 1], choice, path[i - 1], path[i]))
          s.score--;
      }
    }
    path.push(choice);
    if (path.length === 6) {
      next(s, 5, false);
      s.note = "별자리 완성";
    }
  },
};

const pieces = [
  { name: "책", value: 9, cells: [0, 1, 3, 4] },
  { name: "자", value: 7, cells: [0, 1, 2] },
  { name: "펜", value: 5, cells: [0, 3] },
  { name: "상자", value: 6, cells: [0, 1, 3] },
  { name: "지우개", value: 2, cells: [0] },
];
function occupied(s: Play) {
  const positions = Array<string>(9).fill("·");
  s.tiles.forEach((top, piece) => {
    if (top >= 0)
      for (const offset of pieces[piece].cells)
        positions[top + offset] = pieces[piece].name;
  });
  return positions;
}
function fits(s: Play, top: number) {
  const cells = occupied(s);
  return pieces[s.moves - 1].cells.every(
    (offset) => (top % 3) + (offset % 3) < 3 && cells[top + offset] === "·",
  );
}
const drawer: Rules = {
  unit: "점",
  board(s) {
    const piece = pieces[s.moves - 1];
    if (!piece)
      return {
        prompt: "서랍에 넣을 물건을 고르세요",
        hint: "물건마다 한 번씩 · 빈칸을 잘 활용하세요.",
        width: 3,
        cells: occupied(s),
        choices: [
          ...pieces.map((p) => p.name + " " + p.value + "점"),
          "정리 완료",
        ],
        disabled: range(pieces.length).filter((i) => s.tiles[i] >= 0),
        columns: 2,
      };
    return {
      prompt: piece.name + "의 왼쪽 위 칸 선택",
      hint: [
        "2×2 정사각형",
        "가로 3칸",
        "세로 2칸",
        "왼쪽 위 ㄱ자 3칸",
        "한 칸",
      ][s.moves - 1],
      choices: [
        ...occupied(s).map((name, i) => (name === "·" ? String(i + 1) : name)),
        "다시 선택",
      ],
      disabled: range(9).filter((i) => !fits(s, i)),
      columns: 3,
    };
  },
  choose(s, seat, choice) {
    if (!s.moves) {
      if (choice === pieces.length) s.done = true;
      else s.moves = choice + 1;
      return;
    }
    if (choice < 9) {
      s.tiles[s.moves - 1] = choice;
      s.score += pieces[s.moves - 1].value;
      s.secondary -= pieces[s.moves - 1].cells.length;
      s.done = s.secondary === -9;
    }
    s.moves = 0;
  },
};
export const puzzleRules: Record<number, Rules> = {
  6: silhouette(false),
  7: paper,
  9: dam,
  10: silhouette(true),
  16: stars,
  24: drawer,
};
