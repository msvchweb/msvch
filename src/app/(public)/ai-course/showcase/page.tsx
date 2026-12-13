import type { Metadata } from "next";
import ShowcaseEntry from "@/components/showcase/ShowcaseEntry";
import { callShowcaseWorker } from "@/lib/showcase/worker-client";
import { exhibitedProjects } from "@/lib/showcase/projects";
import type { ProjectDetail } from "../../../../../shared/showcase/protocol";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "우리의 작은 전시회 | AI 강의 작품전", description: "AI 강의 수강생이 만든 첫 웹앱을 만나 보세요. 2D 전시장을 함께 걷고 작품에 응원을 남길 수 있습니다." };
export default async function ShowcasePage() {
  const projects = await callShowcaseWorker<ProjectDetail[]>({ method: "GET", path: "/projects" }).catch(() => []);
  return <ShowcaseEntry projects={exhibitedProjects(projects)} />;
}
