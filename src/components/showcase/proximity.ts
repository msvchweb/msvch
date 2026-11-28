import { BOOTHS, BOOTH_FOOTPRINT, type Position } from "../../../shared/showcase/map";
import type { ProjectDetail } from "../../../shared/showcase/protocol";

type BoothProject = Pick<ProjectDetail, "slug" | "boothNumber" | "isPublished">;

export function getNearbyProject(
  position: Position,
  projects: readonly BoothProject[],
  currentSlug: string | null,
): string | null {
  function isInFront(project: BoothProject, retaining: boolean) {
    if (!project.isPublished) return false;
    const booth = BOOTHS.find((entry) => entry.number === project.boothNumber);
    if (!booth) return false;
    const gap = position.y - (booth.y + BOOTH_FOOTPRINT.height / 2);
    return (
      Math.abs(position.x - booth.x) <= (retaining ? 114 : 102) &&
      gap >= (retaining ? 4 : 12) &&
      gap <= (retaining ? 100 : 76)
    );
  }

  const current = projects.find((project) => project.slug === currentSlug);
  if (current && isInFront(current, true)) return current.slug;
  return projects.find((project) => isInFront(project, false))?.slug ?? null;
}
