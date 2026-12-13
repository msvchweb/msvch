import type { ProjectDetail } from "../../../shared/showcase/protocol";

export function exhibitedProjects(projects: ProjectDetail[]) {
  return projects.filter(({ slug, appUrl, isPublished }) => {
    const demo = /^test-ai-level-comics-lesson-([1-3])$/.exec(slug);
    return isPublished && (!demo || appUrl !== `https://ai-level-comics.nursechatdev.chatgpt.site/#lesson-${demo[1]}`);
  });
}
