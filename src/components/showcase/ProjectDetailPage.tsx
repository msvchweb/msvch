"use client";
import Link from "next/link";
import type { ProjectDetail } from "../../../shared/showcase/protocol";
import { GuestProvider } from "./GuestNameForm";
import { ProjectContent } from "./ProjectPanel";
import { ShowcaseTheme } from "./ShowcaseTheme";
import { ShowcaseHeader } from "./ShowcaseHeader";
import styles from "./showcase.module.css";
export function ProjectDetailPage({ project }: { project: ProjectDetail }) {
  return (
    <GuestProvider>
      <main className={styles.page} data-showcase-page>
        <ShowcaseTheme view="detail" />
        <ShowcaseHeader />
        <div className={styles.detailWrap}>
          <Link className={styles.backLink} href="/ai-course/showcase">
            ← 작은 전시회로 돌아가기
          </Link>
          <p className={styles.eyebrow}>AI CREATIVE SHOWCASE</p>
          <h1 className={styles.detailTitle}>{project.title}</h1>
          <ProjectContent project={project} />
        </div>
      </main>
    </GuestProvider>
  );
}
