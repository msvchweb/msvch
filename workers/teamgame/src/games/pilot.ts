import {
  type Rules,
  type Play,
  next,
  range,
  sample,
  selected,
  wait,
} from "./rules";

function balance(s: Play) {
  const wind = ((s.stage % 3) - 1) * 2;
  return s.votes.reduce((sum, pick) => sum + [-1, 0, 1][pick], 0) + wind;
}

export const scales: Rules = {
  unit: "초",
  label: (s) => (s.score / 1000).toFixed(1) + "초",
  board(s, seat) {
    const everyone = !s.votes.includes(-1);
    const delta = everyone ? balance(s) : 0;
    const wind = ["왼쪽 바람", "무풍", "오른쪽 바람"][s.stage % 3];
    const prompt = !everyone
      ? "모두 자리를 골라 주세요"
      : delta === 0
        ? "균형 성공 · 그대로 유지!"
        : (delta < 0 ? "오른쪽" : "왼쪽") +
          "으로 " +
          Math.abs(delta) +
          "칸 이동해요";
    return {
      ...selected(s, seat, ["왼쪽", "중앙", "오른쪽"], prompt),
      hint: wind + " · 5초마다 바람이 바뀌어요",
      cells: range(7).map((i) =>
        i === 3 + Math.max(-3, Math.min(3, delta)) ? "●" : i === 3 ? "◎" : "─",
      ),
      width: 7,
      columns: 3,
    };
  },
  choose(s, seat, choice) {
    s.votes[seat] = choice;
  },
  advance(s, elapsed) {
    // Integrate over exact wind intervals even after a long pause.
    while (s.moves < elapsed) {
      const until = Math.min(elapsed, (s.stage + 1) * 5000);
      if (!s.votes.includes(-1) && balance(s) === 0) s.score += until - s.moves;
      s.moves = until;
      s.stage = Math.floor(until / 5000);
    }
  },
};

// A beam starts east, passing through two corners in a 3 × 3 board.
function mirrors(s: Play) {
  const up = sample(s, 2) === 1;
  const right = sample(s, 2, 1) === 1;
  const target = up ? 1 : 7;
  const angle = (i: number) => s.tiles[i] ?? sample(s, 2, i + 3);
  const correct = Number(up);
  const goal = right ? correct : 1 - correct;
  const cells = Array<string>(9).fill("·");
  cells[3] = "→";
  cells[4] = angle(0) ? "╱" : "╲";
  cells[target] = angle(1) ? "╱" : "╲";
  cells[target + (right ? 1 : -1)] = "✉";
  return { cells, angle, solved: angle(0) === correct && angle(1) === goal };
}

export const mirror: Rules = {
  unit: "통",
  board(s) {
    return {
      prompt: "화살표에서 편지까지 빛을 보내요",
      cells: mirrors(s).cells,
      hint: "중앙에서 꺾은 뒤 두 번째 거울에서 다시 꺾여요.",
      width: 3,
      columns: 2,
      choices: ["중앙 회전", "두 번째 회전", "배달 확인"],
    };
  },
  choose(s, seat, choice) {
    const board = mirrors(s);
    if (choice !== 2) {
      s.tiles = [board.angle(0), board.angle(1)];
      s.tiles[choice] = 1 - s.tiles[choice];
      s.secondary--;
    } else next(s, 10, board.solved);
  },
};

const track = ["위 선로", "아래 선로"];
export const rail: Rules = {
  unit: "개",
  board(s, seat) {
    const station = (seat - s.stage + s.size * 10) % s.size;
    if (station > 1)
      return wait(
        "소포 " + (s.stage + 1) + " · 교대 대기",
        "5초마다 역 담당자가 바뀝니다.",
      );
    return {
      ...selected(
        s,
        seat,
        track,
        station + 1 + "번 역 · " + track[sample(s, 2, station)] + "로 보내요",
      ),
      hint: "소포 " + (s.stage + 1) + " / 8 · 두 역이 모두 맞아야 해요",
    };
  },
  choose(s, seat, choice) {
    s.votes[seat] = choice;
  },
  advance(s, elapsed) {
    while (!s.done && elapsed >= (s.stage + 1) * 5000) {
      next(
        s,
        8,
        [0, 1].every(
          (i) => s.votes[(s.stage + i) % s.size] === sample(s, 2, i),
        ),
      );
    }
  },
};
