import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { callShowcaseWorker } from "@/lib/showcase/worker-client";
import { ProjectDetailPage } from "@/components/showcase/ProjectDetailPage";
import { ShowcaseError } from "../../../../../../shared/showcase/errors";
import type { ProjectDetail } from "../../../../../../shared/showcase/protocol";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "작품 소개 | 우리의 작은 전시회" };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let project: ProjectDetail;
  try { project = await callShowcaseWorker<ProjectDetail>({ method: "GET", path: `/projects/${encodeURIComponent(slug)}` }); }
  catch (error) { if (error instanceof ShowcaseError && error.status === 404) notFound(); throw error; }
  return <ProjectDetailPage project={project} />;
}
