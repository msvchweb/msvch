import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ProjectDetail } from "../../../shared/showcase/protocol";
import { ProjectPreview } from "./ProjectPreview";

const project: ProjectDetail = {
  id: "local-project",
  slug: "reading-notes",
  boothNumber: 6,
  title: "오늘의 독서노트",
  authorName: "테스트 제작자",
  summary: "책에서 기억하고 싶은 문장을 모아두는 웹앱입니다.",
  description: "작품 설명",
  appUrl: "https://example.com",
  thumbnailKey: "showcase-images/reading-notes.png",
  presentationKey: "",
  presentationUrl: "",
  isPublished: true,
  createdAt: 0,
  updatedAt: 0,
};

afterEach(cleanup);

it("shows the screenshot, summary and actions without taking focus", () => {
  const onOpenGuestbook = vi.fn();
  const onClose = vi.fn();
  render(
    <ProjectPreview project={project} onOpenGuestbook={onOpenGuestbook} onClose={onClose} />,
  );
  expect(screen.getByRole("complementary", { name: "작품 미리보기" })).toBeVisible();
  expect(screen.getByRole("heading", { name: project.title })).toBeVisible();
  expect(screen.getByText(project.summary)).toBeVisible();
  expect(screen.getByRole("img", { name: `${project.title} 화면` })).toBeVisible();
  expect(document.body).toHaveFocus();
  const link = screen.getByRole("link", { name: "작품 보기" });
  expect(link).toHaveAttribute("href", project.appUrl);
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
  fireEvent.click(screen.getByRole("button", { name: "방명록" }));
  fireEvent.click(screen.getByRole("button", { name: "닫기" }));
  expect(onOpenGuestbook).toHaveBeenCalledOnce();
  expect(onClose).toHaveBeenCalledOnce();
});

it("keeps the description and actions when screenshots are missing or fail to load", () => {
  const actions = { onOpenGuestbook: vi.fn(), onClose: vi.fn() };
  const { rerender } = render(
    <ProjectPreview project={{ ...project, thumbnailKey: "" }} {...actions} />,
  );
  expect(screen.queryByRole("img")).toBeNull();
  rerender(<ProjectPreview project={project} {...actions} />);
  fireEvent.error(screen.getByRole("img"));
  expect(screen.queryByRole("img")).toBeNull();
  expect(screen.getByText(project.summary)).toBeVisible();
  expect(screen.getByRole("link", { name: "작품 보기" })).toBeVisible();
  expect(screen.getByRole("button", { name: "방명록" })).toBeVisible();
});
