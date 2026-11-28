"use client";
import Image from "next/image";
import Link from "next/link";
import {
  assetUrl,
  type ProjectDetail,
} from "../../../shared/showcase/protocol";
import { ProjectFeedback } from "./ProjectFeedback";
import { Modal } from "./Modal";
import styles from "./showcase.module.css";
export function ProjectContent({ project }: { project: ProjectDetail }) {
  return (
    <>
      <p className={styles.projectAuthor}>
        BOOTH {String(project.boothNumber).padStart(2, "0")} ·{" "}
        {project.authorName}
      </p>
      {project.thumbnailKey && (
        <Image
          className={styles.projectImage}
          src={assetUrl(project.thumbnailKey)}
          alt={`${project.title} 화면`}
          width={760}
          height={450}
        />
      )}
      <p className={styles.lead}>{project.summary}</p>
      <p className={styles.projectDescription}>{project.description}</p>
      <div className={styles.projectLinks}>
        <a
          className={styles.primary}
          href={project.appUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          웹앱 열기 <span aria-hidden>↗</span>
        </a>
        {(project.presentationKey || project.presentationUrl) && (
          <a
            className={styles.secondary}
            href={
              project.presentationKey
                ? assetUrl(project.presentationKey)
                : project.presentationUrl
            }
            target="_blank"
            rel="noopener noreferrer"
          >
            발표자료 보기 ↗
          </a>
        )}
        <Link
          className={styles.secondary}
          href={`/ai-course/showcase/${project.slug}`}
        >
          작품 상세 페이지
        </Link>
      </div>
      <ProjectFeedback key={project.slug} slug={project.slug} />
    </>
  );
}
export function ProjectPanel({
  project,
  onClose,
}: {
  project: ProjectDetail;
  onClose(): void;
}) {
  return (
    <Modal title={project.title} onClose={onClose}>
      <ProjectContent project={project} />
    </Modal>
  );
}
