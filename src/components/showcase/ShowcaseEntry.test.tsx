import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ProjectDetail } from "../../../shared/showcase/protocol";
import ShowcaseEntry from "./ShowcaseEntry";
import { showcaseRequest, ShowcaseApiError } from "@/lib/showcase/client";
vi.mock("@/lib/showcase/client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  showcaseRequest: vi.fn(),
}));
vi.mock("./GuestNameForm", () => ({
  GuestProvider: ({ children }: { children: React.ReactNode }) => children,
  useGuest: () => ({
    guest: { nickname: "방문자", color: "mint" },
    ready: true,
  }),
  GuestNameForm: () => null,
}));
vi.mock("@/lib/showcase/realtime-client", () => ({
  connectRoom: () => ({ close() {}, reconnect() {}, send: () => true }),
}));
vi.mock("next/dynamic", () => ({
  default: () => () => null,
}));
vi.mock("./ProjectPanel", () => ({
  ProjectPanel: ({ project }: { project: ProjectDetail }) => (
    <div role="dialog">
      {project.title}
      <a href={project.appUrl}>웹앱 열기</a>
    </div>
  ),
}));
const projects = ["a", "b"].map((slug, index): ProjectDetail => ({
  id: slug,
  slug,
  title: `작품 ${slug}`,
  authorName: "작가",
  boothNumber: index + 1,
  summary: "소개",
  description: "설명",
  appUrl: `https://example.com/${slug}`,
  thumbnailKey: "",
  presentationKey: "",
  presentationUrl: "",
  isPublished: true,
  createdAt: 0,
  updatedAt: 0,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("shows all seven named booths before their works are published", () => {
  render(<ShowcaseEntry projects={[]} />);
  const listings = within(screen.getByRole("list", { name: "준비 중인 작품" }));
  expect(listings.getAllByRole("listitem").map((item) => item.querySelector("strong")?.textContent)).toEqual([
    "이양재 목사", "김재락 장로", "하수미 권사", "박영호 집사", "백진희 집사", "이하나 자매", "천현경 자매",
  ]);
  expect(listings.queryByRole("link")).not.toBeInTheDocument();
});
function openProjectList() {
  render(<ShowcaseEntry projects={projects} />);
  fireEvent.click(screen.getByRole("button", { name: "전시장 입장" }));
  fireEvent.click(screen.getByRole("button", { name: "작품 목록" }));
  return within(screen.getByRole("dialog", { name: "전시 중인 작품" }));
}
it("keeps the most recent selection when project responses arrive out of order", async () => {
  const resolve: ((value: ProjectDetail) => void)[] = [];
  vi.mocked(showcaseRequest).mockImplementation(
    () =>
      new Promise((done) =>
        resolve.push(done as (value: ProjectDetail) => void),
      ),
  );
  const list = openProjectList();
  fireEvent.click(list.getByRole("link", { name: /작품 a/ }));
  fireEvent.click(list.getByRole("link", { name: /작품 b/ }));
  await act(async () => resolve[1](projects[1]));
  await act(async () => resolve[0](projects[0]));
  expect(screen.getByRole("dialog")).toHaveTextContent("작품 b");
});
it("does not open a delayed project after closing the project list", async () => {
  let resolve!: (value: ProjectDetail) => void;
  vi.mocked(showcaseRequest).mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done as (value: ProjectDetail) => void;
      }),
  );
  const list = openProjectList();
  fireEvent.click(list.getByRole("link", { name: /작품 a/ }));
  fireEvent.click(list.getByRole("button", { name: "닫기" }));
  await act(async () => resolve(projects[0]));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
it("opens previously loaded public app links during a service outage", async () => {
  vi.mocked(showcaseRequest).mockRejectedValue(
    new ShowcaseApiError("잠시 연결할 수 없습니다", "UNAVAILABLE", 503),
  );
  const list = openProjectList();
  fireEvent.click(list.getByRole("link", { name: /작품 a/ }));
  expect(await screen.findByRole("link", { name: "웹앱 열기" })).toHaveAttribute(
    "href",
    projects[0].appUrl,
  );
});
it("respects an authoritative unpublished response even when cached content exists", async () => {
  vi.mocked(showcaseRequest).mockRejectedValue(
    new ShowcaseApiError("작품을 찾을 수 없습니다", "NOT_FOUND", 404),
  );
  const list = openProjectList();
  fireEvent.click(list.getByRole("link", { name: /작품 a/ }));
  await screen.findByRole("alert");
  expect(screen.queryByRole("link", { name: "웹앱 열기" })).not.toBeInTheDocument();
});
