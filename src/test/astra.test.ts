import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { byId, cards, catalog, defaults, findCards, groups } from "../../public/motion-lab/catalog.js";
import { dictionary } from "../../public/motion-lab/dictionary.js";
import { composeScenes, makePrompt } from "../../public/motion-lab/prompts.js";
import { graphPoints } from "../../public/motion-lab/preview.js";

describe("모션 효과 사전과 실습 연결", () => {
  it("원본의 키와 전체 프롬프트를 순서대로 보존한다", () => {
    const baseline = dictionary.map(item => [item.id, item.prompt]);
    expect(baseline).toHaveLength(146);
    // 분리 전 motion-dict/index.html의 S.map(row => [row[5], prompt(row)]) 결과.
    expect(createHash("sha256").update(JSON.stringify(baseline)).digest("hex"))
      .toBe("d75ce0aea9d7c74c05d23e0838fdc820aa442cb45a957369685c74076c964f4c");
    for (const item of dictionary) expect(item.demo().length).toBeGreaterThan(0);
  });

  it("모든 원본을 한 곳에 연결하고 같은 키를 출처별로 구분한다", () => {
    expect(cards).toHaveLength(160);
    expect(new Set(cards.map(card => card.key)).size).toBe(160);
    expect(cards.every(card => Object.hasOwn(groups, card.group))).toBe(true);
    expect(cards.filter(card => card.original)).toHaveLength(146);
    expect(byId.size).toBe(33);
    const assigned = cards.flatMap(card => card.lessons);
    expect(assigned).toHaveLength(33);
    expect(new Set(assigned)).toEqual(new Set(catalog));
    const parent = (id: string) => cards.find(card => card.lessons.includes(byId.get(id)))?.key;
    expect(parent("chapter")).toBe("lab:chapter");
    expect(parent("split")).toBe("dict:facesplit");
    expect(parent("highlight")).toBe("dict:rule");
    expect(parent("flash")).toBe("dict:leak");
    for (const id of ["logo", "tilt", "countdown"]) expect(parent(id)).toBe("dict:" + id);
  });

  it("추천과 실습 필터는 대표 카드 단위로 센다", () => {
    expect(findCards({ picks: true })).toHaveLength(13);
    expect(findCards({ editable: true })).toHaveLength(32);
    expect(findCards({ editable: true, picks: true })).toHaveLength(6);
    expect(findCards({ only3d: true })).toHaveLength(3);
    expect(findCards({ use: "class" })).toHaveLength(27);
    expect(findCards({ use: "short" })).toHaveLength(18);
    expect(findCards({ use: "report" })).toHaveLength(16);
    expect(findCards({ use: "promo" })).toHaveLength(24);
    expect(findCards({ group: "photo", only3d: true })[0].selected.id).toBe("orbit");
  });

  it("별칭으로 한 카드를 찾고 검색한 형식을 먼저 선택한다", () => {
    for (const query of ["하단 이름표", "이름 자막", " LOWER   third "]) {
      expect(findCards({ query }).map(result => result.card.key)).toEqual(["dict:lower3"]);
    }
    for (const [query, id] of [["막대·선 그래프", "barline"], ["선 그래프", "line"], ["막대 비교", "bars"]]) {
      const found = findCards({ query })[0];
      expect(found.card.key).toBe("dict:barline");
      expect(found.selected.id).toBe(id);
    }
    expect(findCards({ query: "기간과 값", use: "promo" })).toHaveLength(0);
    expect(findCards({ query: "기간과 값", use: "class" })[0].selected.id).toBe("line");
  });
});

describe("실습 프롬프트", () => {
  it("편집한 길이와 설정을 사용하고 원본의 다른 시간 지시가 섞이지 않는다", () => {
    const settings = { ...defaults, tool: "codex", ratio: "9:16" };
    const prompt = makePrompt(byId.get("iris"), { title: "다음 수업", seconds: "1.5" }, settings, true);
    expect(prompt).toContain("$hyperframes ");
    expect(prompt).toContain("9:16");
    expect(prompt).toContain("다음 수업");
    expect(prompt).toContain("길이: 1.5초");
    expect(prompt).toContain("장면 타이밍");
    expect(prompt).not.toContain("2초 이상");
    const data = "가 1, 나 2, 다 3, 라 4, 마 5, 바 6, 사 7, 아 8";
    expect(graphPoints(data)).toHaveLength(8);
    expect(makePrompt(byId.get("bars"), { data }, defaults, false)).toContain(data);
  });

  it("세 장면을 18초로 이어서 공통 설정은 한 번만 쓴다", () => {
    const scenes = ["lower-third", "steps", "outro"].map(id => ({ id, values: {} }));
    const { text, warnings } = composeScenes(scenes, defaults);
    expect(warnings).toEqual([]);
    expect(text.match(/화면 비율/g)).toHaveLength(1);
    expect(text.match(/시작 시점: \d+초/g)).toEqual(["시작 시점: 0초", "시작 시점: 5초", "시작 시점: 13초"]);
    expect(text.match(/길이: \d+초/g)).toEqual(["길이: 5초", "길이: 8초", "길이: 5초"]);
  });

  it("장면 순서를 바꿔도 지정 시점을 유지하고 겹치는 쌍과 해석 불가 시점을 알린다", () => {
    const first = { id: "counter", values: { start: "0:05", title: "첫 수치" } };
    const second = { id: "counter", values: { start: "7초", title: "다음 수치" } };
    const result = composeScenes([second, first, { id: "line", values: { start: "후렴" } }], defaults);
    expect(result.text.indexOf("다음 수치")).toBeLessThan(result.text.indexOf("첫 수치"));
    expect(result.text).toContain("시작 시점: 0:05");
    expect(result.text).toContain("시작 시점: 후렴");
    expect(result.warnings[0]).toContain("1번과 2번");
    expect(result.warnings[1]).toContain("3번");
    expect(composeScenes([], defaults).text).toBe("");
  });
});
