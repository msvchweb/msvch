import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { canAccessAdminPath } from "@/lib/admin-permissions";
import { saveAccount } from "./actions";
import Roster from "./Roster";

vi.mock("./actions", () => ({ saveAccount: vi.fn(async () => null) }));
const account = {
  id: crypto.randomUUID(),
  email: "demo@example.org",
  profileName: "별명",
  member: null,
  boardName: null,
};
beforeEach(() => vi.stubGlobal("confirm", () => true));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("관리자와 마스터만 선교팀 관리에 접근한다", () => {
  for (const role of ["member", "staff", "admin", "master"]) {
    expect(canAccessAdminPath(role, "/admin/thai27")).toBe(
      ["admin", "master"].includes(role),
    );
  }
});

it("이메일 검색 후 팀원과 실명 승인을 함께 저장한다", async () => {
  render(<Roster accounts={[account]} />);
  fireEvent.change(screen.getByLabelText("회원 검색"), {
    target: { value: "demo@" },
  });
  fireEvent.click(screen.getByText("관리"));
  fireEvent.click(screen.getByLabelText("선교팀원 등록"));
  fireEvent.change(screen.getByLabelText("확인한 실명"), {
    target: { value: "테스트" },
  });
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "2" } });
  fireEvent.click(screen.getByLabelText(/^조장/));
  fireEvent.click(screen.getByText("저장"));
  await screen.findByRole("status");
  expect(saveAccount).toHaveBeenCalledWith({
    id: account.id,
    expected: { member: null, boardName: null },
    next: {
      member: { name: "테스트", team_no: 2, leader: true, manager: false },
      boardName: "테스트",
    },
  });
});

it("팀원 해제 시 게시판 실명은 독립적으로 유지한다", async () => {
  const member = { name: "테스트", team_no: 1, leader: false, manager: true };
  render(<Roster accounts={[{ ...account, member, boardName: "테스트" }]} />);
  fireEvent.click(screen.getByText("관리"));
  fireEvent.click(screen.getByLabelText("선교팀원 등록"));
  fireEvent.click(screen.getByText("저장"));
  await screen.findByRole("status");
  expect(saveAccount).toHaveBeenCalledWith(
    expect.objectContaining({ next: { member: null, boardName: "테스트" } }),
  );
});
