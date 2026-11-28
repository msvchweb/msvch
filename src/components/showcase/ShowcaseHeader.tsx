import Link from "next/link";
import styles from "./showcase.module.css";

export function ShowcaseHeader() {
  return (
    <header className={`${styles.topbar} nav`}>
      <div className={`${styles.navInner} wrap`}>
        <Link href="/ai-course/showcase" className={styles.brand}>
          <span className={styles.brandIcon} aria-hidden><i /><i /><i /><i /></span>
          우리의 작은 전시회
        </Link>
        <nav className={styles.topActions} aria-label="전시회 안내">
          <Link href="/ai-course/showcase#showcase-works">출품작</Link>
          <Link href="/ai-course">AI 강의 소개 <span aria-hidden>↗</span></Link>
        </nav>
      </div>
    </header>
  );
}
