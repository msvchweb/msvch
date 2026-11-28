import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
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
  default: () =>
    function Game({
      onProjectSelect,
    }: {
      onProjectSelect(slug: string): void;
    }) {
      return (
        <>
          <button onClick={() => onProjectSelect("a")}>A 부스</button>
          <button onClick={() => onProjectSelect("b")}>B 부스</button>
        </>
      );
    },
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
function enter() {
  render(<ShowcaseEntry projects={projects} />);
  fireEvent.click(screen.getByRole("button", { name: "전시장 입장" }));
}
it("keeps the most recent selection when project responses arrive out of order", async () => {
  const resolve: ((value: ProjectDetail) => void)[] = [];
  vi.mocked(showcaseRequest).mockImplementation(
    () =>
      new Promise((done) =>
        resolve.push(done as (value: ProjectDetail) => void),
      ),
  );
  enter();
  fireEvent.click(screen.getByText("A 부스"));
  fireEvent.click(screen.getByText("B 부스"));
  await act(async () => resolve[1](projects[1]));
  await act(async () => resolve[0](projects[0]));
  expect(screen.getByRole("dialog")).toHaveTextContent("작품 b");
});
it("does not open a delayed project after leaving the room", async () => {
  let resolve!: (value: ProjectDetail) => void;
  vi.mocked(showcaseRequest).mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done as (value: ProjectDetail) => void;
      }),
  );
  enter();
  fireEvent.click(screen.getByText("A 부스"));
  fireEvent.click(screen.getByRole("button", { name: "나가기" }));
  await act(async () => resolve(projects[0]));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
it("opens previously loaded public app links during a service outage", async () => {
  vi.mocked(showcaseRequest).mockRejectedValue(
    new ShowcaseApiError("잠시 연결할 수 없습니다", "UNAVAILABLE", 503),
  );
  enter();
  fireEvent.click(screen.getByText("A 부스"));
  expect(await screen.findByRole("dialog")).toHaveTextContent("작품 a");
  expect(screen.getByRole("link", { name: "웹앱 열기" })).toHaveAttribute(
    "href",
    projects[0].appUrl,
  );
});
it("respects an authoritative unpublished response even when cached content exists", async () => {
  vi.mocked(showcaseRequest).mockRejectedValue(
    new ShowcaseApiError("작품을 찾을 수 없습니다", "NOT_FOUND", 404),
  );
  enter();
  fireEvent.click(screen.getByText("A 부스"));
  await screen.findByRole("alert");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
