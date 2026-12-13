"use client";

import Image from "next/image";
import { useState, type Ref } from "react";
import { assetUrl, type ProjectDetail } from "../../../shared/showcase/protocol";
import styles from "./showcase.module.css";

export function ProjectPreview({
  project,
  panelRef,
  onOpenGuestbook,
  onClose,
}: {
  project: ProjectDetail;
  panelRef?: Ref<HTMLElement>;
  onOpenGuestbook(): void;
  onClose(): void;
}) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const { boothNumber, title, summary, thumbnailKey } = project;
  const showImage = Boolean(thumbnailKey && thumbnailKey !== failedImage);

  return (
    <aside ref={panelRef} className={styles.projectPreview} aria-label="작품 미리보기">
      <header className={styles.previewHeader}>
        <span>작품 자료실 · {String(boothNumber).padStart(2, "0")}번</span>
        <button type="button" aria-label="닫기" title="닫기" onClick={onClose}>
          ×
        </button>
      </header>
      <div className={styles.previewBody} data-image={showImage}>
        <h2 className={styles.previewTitle}>{title}</h2>
        {showImage && (
          <Image
            className={styles.previewImage}
            src={assetUrl(thumbnailKey)}
            alt={`${title} 화면`}
            width={640}
            height={360}
            sizes="(max-width: 360px) 80vw, 270px"
            onError={() => setFailedImage(thumbnailKey)}
          />
        )}
        <p className={styles.previewSummary}>{summary}</p>
        <div className={styles.previewActions}>
          <a
            className={styles.previewAction}
            href={project.appUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            작품 보기
          </a>
          <button
            className={styles.previewAction}
            type="button"
            aria-haspopup="dialog"
            onClick={onOpenGuestbook}
          >
            방명록
          </button>
        </div>
      </div>
    </aside>
  );
}
