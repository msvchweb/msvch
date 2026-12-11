import {
  arrows,
  next,
  paths,
  percent,
  range,
  sample,
  selected,
  turn,
  wait,
  type Play,
  type Rules,
} from "./rules";

const lights = ["해 ☀", "달 ☾", "별 ★", "구름 ☁"];
const lanterns: Rules = {
  unit: "개",
  board(s, seat) {
    const person = (s.stage % s.size) + 1;
    if (!turn(s, seat))
      return wait(person + "번의 차례", "밝힌 등불 " + s.score + "개");
    return {
      prompt: lights[sample(s, 4)] + " 등불을 켜세요",
      choices: lights,
      columns: 2,
    };
  },
  choose(s, seat, choice) {
    next(s, 40, choice === sample(s, 4));
  },
};

const balloons = ["빨강 🔴", "파랑 🔵", "노랑 🟡", "초록 🟢"];
function order(s: Play, seat: number) {
  const id = s.progress[seat] * 2;
  return [sample(s, 4, id), sample(s, 4, id + 1)];
}
const delivery: Rules = {
  unit: "%",
  label: percent,
  board(s, seat) {
    const count = s.progress[seat];
    if (count === 8) return wait("배달 완료");
    const [first, second] = order(s, seat);
    const start = s.votes[seat] < 0;
    return {
      prompt: balloons[first] + " → " + balloons[second],
      hint:
        count + 1 + " / 8 · " + (start ? "첫 번째" : "두 번째") + " 풍선 선택",
      step: count * 2 + Number(!start),
      choices: balloons,
      columns: 2,
    };
  },
  choose(s, seat, choice) {
    if (s.votes[seat] < 0) {
      s.votes[seat] = choice;
      return;
    }
    const [first, second] = order(s, seat);
    if (first === s.votes[seat] && choice === second) s.moves++;
    s.votes[seat] = -1;
    s.progress[seat]++;
    s.score = (s.moves * 100) / (8 * s.size);
    s.done = s.progress.every((n) => n === 8);
  },
};

const flag: Rules = {
  unit: "%",
  label: percent,
  board(s, seat) {
    return {
      prompt: turn(s, seat)
        ? "이쪽으로 보내세요  " + arrows[sample(s, 4)]
        : (s.stage % s.size) + 1 + "번이 조각을 옮기는 중",
      cells: range(12).map((i) =>
        i < s.stage ? "▰" : i === s.stage ? "◈" : "·",
      ),
      width: 4,
      choices: turn(s, seat) ? arrows : [],
      columns: 4,
    };
  },
  choose(s, seat, choice, time) {
    if (choice === sample(s, 4)) {
      s.stage++;
      s.note = "조각 완성!";
      s.score = (s.stage * 100) / 12;
      if (s.stage === 12) {
        s.done = true;
        s.secondary = -time;
      }
    } else s.note = "방향을 다시 확인하세요";
  },
};

const goods = ["연필", "수첩", "편지", "우표"];
const swap: Rules = {
  unit: "%",
  label: percent,
  board(s, seat) {
    const left = turn(s, seat);
    if (!left && !turn(s, seat, 1))
      return wait("교환 " + (s.stage + 1) + " / 10");
    const partner = (s.stage + Number(left)) % s.size;
    const order = sample(s, 4, Number(!left));
    return {
      ...selected(s, seat, goods, "내가 필요한 물건 · " + goods[order]),
      hint: partner + 1 + "번과 말로 확인하고 상대에게 보낼 물건을 고르세요.",
      columns: 2,
    };
  },
  choose(s, seat, choice) {
    s.votes[seat] = choice;
    const first = s.stage % s.size,
      second = (s.stage + 1) % s.size;
    if (s.votes[first] < 0 || s.votes[second] < 0) return;
    const valid =
      s.votes[first] === sample(s, 4, 1) && s.votes[second] === sample(s, 4, 0);
    if (valid) s.moves++;
    next(s, 10, valid);
    s.score = s.moves * 10;
  },
};

function commonVote(
  choices: string[],
  prompt: (s: Play, seat: number) => string,
  evaluate: (s: Play) => number,
): Rules {
  return {
    unit: "%",
    label: percent,
    board(s, seat) {
      const hint =
        "선택 " +
        s.votes.filter((v) => v >= 0).length +
        " / " +
        s.size +
        "명 · " +
        (s.stage + 1) +
        "번째";
      if (s.votes[seat] >= 0)
        return wait(choices[s.votes[seat]] + " 선택 완료", hint);
      return {
        prompt: prompt(s, seat),
        choices,
        hint,
        columns: choices.length === 3 ? 3 : 2,
      };
    },
    choose(s, seat, choice) {
      s.votes[seat] = choice;
      if (s.votes.includes(-1)) return;
      const value = evaluate(s);
      s.moves += value;
      next(s, 8, value === 1);
      s.note = "이번 선택 " + Math.round(value * 100) + "%";
      s.score = Number(((s.moves * 100) / 8).toFixed(2));
    },
  };
}
const fruit = commonVote(
  ["🍎 사과", "🍇 포도", "🍋 레몬", "🍑 복숭아", "🍓 딸기", "🥝 키위"],
  () => "서로 다른 열매를 모으세요",
  (s) => new Set(s.votes).size / Math.min(s.size, 6),
);
const exits = commonVote(
  paths,
  (s, i) => paths[sample(s, 3, i)] + " 문은 닫혔어요",
  (s) => {
    const correct = s.votes.filter((v, i) => v !== sample(s, 3, i));
    return (
      (correct.length / s.size) * 0.75 +
      (new Set(correct).size / Math.min(3, s.size)) * 0.25
    );
  },
);

function matching(s: Play) {
  const seats = range(s.size).map((i) => (i + s.stage) % s.size);
  if (s.size % 2) seats.pop();
  const symbols = Array(s.size).fill(-1);
  for (let j = seats.length - 1; j > 0; j--) {
    const k = sample(s, j + 1, j);
    [seats[j], seats[k]] = [seats[k], seats[j]];
  }
  seats.forEach((seat, index) => {
    symbols[seat] = Math.floor(index / 2);
  });
  return symbols as number[];
}
const pairs: Rules = {
  unit: "%",
  label: percent,
  board(s, seat) {
    const symbols = matching(s);
    const disabled = range(s.size).filter(
      (i) => i === seat || symbols[i] < 0 || s.votes[i] === -2,
    );
    const available = symbols[seat] !== -1 && s.votes[seat] !== -2;
    const prompt =
      symbols[seat] === -1
        ? "이번에는 교대 대기"
        : s.votes[seat] === -2
          ? "짝 완성!"
          : "내 표식은 " + String.fromCharCode(65 + symbols[seat]);
    return {
      prompt,
      hint: "같은 표식의 팀원 번호를 서로 선택해요. " + (s.stage + 1) + " / 6",
      choices: available ? range(s.size).map((i) => i + 1 + "번") : [],
      disabled,
      selected: s.votes[seat],
      columns: 4,
    };
  },
  choose(s, seat, choice) {
    const symbols = matching(s);
    s.votes[seat] = choice;
    if (s.votes[choice] !== seat) return;
    if (symbols[choice] !== symbols[seat]) {
      s.votes[seat] = s.votes[choice] = -1;
      s.note = "두 표식이 달라요";
      return;
    }
    s.votes[seat] = s.votes[choice] = -2;
    s.moves++;
    if (s.votes.every((v, i) => v === -2 || symbols[i] === -1))
      next(s, 6, true);
    s.score = (s.moves * 100) / (Math.floor(s.size / 2) * 6);
  },
};

export const teamRules: Record<number, Rules> = {
  1: lanterns,
  3: delivery,
  4: flag,
  5: swap,
  21: fruit,
  22: pairs,
  23: exits,
};
