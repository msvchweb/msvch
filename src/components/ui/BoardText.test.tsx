import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { BoardText } from "./BoardText";
import { MeetingNoteContent } from "./MeetingNoteContent";

afterEach(cleanup);

it("주소를 제목으로 붙여 넣어도 하나의 링크로 표시한다", () => {
  const url = "https://example.org/watch?v=1&t=2";
  render(<BoardText>{`[${url}](${url})`}</BoardText>);
  expect(screen.getByRole("link", { name: url }).getAttribute("href")).toBe(url);
});

it("일반 주소의 문장 부호와 줄바꿈을 보존하고 잘못된 주소는 건너뛴다", () => {
  const text = "https://example.org/a(b).\n[위험](javascript:alert(1)) http://%";
  const { container } = render(<BoardText>{text}</BoardText>);
  expect(container.textContent).toBe(text);
  expect(screen.getByRole("link").getAttribute("href")).toBe("https://example.org/a(b)");
});

it("회의록 강조 안의 한글 링크를 새 탭으로 연다", () => {
  render(<MeetingNoteContent title="회의록" content="**[자료 보기](https://example.org)**" />);
  const link = screen.getByRole("link", { name: "자료 보기" });
  expect(link.closest("strong")).toBeTruthy();
  expect(link.getAttribute("target")).toBe("_blank");
});
