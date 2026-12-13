"use client";
import { useEffect, useRef, type RefObject } from "react";
import styles from "./showcase.module.css";
export function Modal({
  title,
  className,
  onClose,
  returnFocusRef,
  children,
}: {
  title: string;
  className?: string;
  onClose(): void;
  returnFocusRef?: RefObject<HTMLElement | null>;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement as HTMLElement | null;
    const returnFocus = returnFocusRef?.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (returnFocus?.isConnected)
        returnFocus.focus({ preventScroll: true });
      else previous?.focus();
    };
  }, [returnFocusRef]);
  return (
    <dialog
      ref={ref}
      className={className ? `${styles.dialog} ${className}` : styles.dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className={styles.dialogTitle}>
        <h2>{title}</h2>
        <button
          type="button"
          className={styles.closeButton}
          onClick={onClose}
          aria-label="닫기"
        >
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
