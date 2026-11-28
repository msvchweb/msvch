import { expect, it } from "vitest";
import { getNearbyProject } from "./proximity";

const project = { slug: "reading-notes", boothNumber: 1, isPublished: true };

it("opens only in front of a published booth", () => {
  const front = { x: 240, y: 430 };
  expect(getNearbyProject(front, [project], null)).toBe("reading-notes");
  expect(getNearbyProject({ x: 370, y: 430 }, [project], null)).toBeNull();
  expect(getNearbyProject({ x: 240, y: 220 }, [project], null)).toBeNull();
  expect(getNearbyProject(front, [{ ...project, isPublished: false }], null)).toBeNull();
});

it("retains the same booth at the exit margin and releases it beyond it", () => {
  expect(getNearbyProject({ x: 240, y: 470 }, [project], null)).toBeNull();
  expect(getNearbyProject({ x: 240, y: 470 }, [project], project.slug)).toBe(project.slug);
  expect(getNearbyProject({ x: 240, y: 484 }, [project], project.slug)).toBeNull();
});
