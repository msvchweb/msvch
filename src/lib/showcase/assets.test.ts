// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
vi.mock("@/lib/r2/client", () => ({
  getR2Config: () => ({
    endpoint: "https://r2.example.com",
    bucket: "bucket",
    credentials: {},
  }),
}));
vi.mock("@/lib/r2/sign", () => ({ signRequest: async () => ({}) }));
import { verifyShowcaseAsset } from "./assets";
afterEach(() => vi.unstubAllGlobals());
it("rejects cross-prefix keys before querying R2", async () => {
  await expect(
    verifyShowcaseAsset("gallery/a.jpg", "image"),
  ).rejects.toMatchObject({ status: 400 });
});
it("checks actual object size and media type rather than client metadata", async () => {
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(null, {
        headers: { "content-type": "image/jpeg", "content-length": "9000000" },
      }),
  );
  await expect(
    verifyShowcaseAsset("showcase-images/a.jpg", "image"),
  ).rejects.toMatchObject({ status: 400 });
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(null, {
        headers: { "content-type": "text/html", "content-length": "200" },
      }),
  );
  await expect(
    verifyShowcaseAsset("showcase-documents/a.pdf", "pdf"),
  ).rejects.toMatchObject({ status: 400 });
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(null, {
        headers: { "content-type": "application/pdf", "content-length": "200" },
      }),
  );
  await expect(
    verifyShowcaseAsset("showcase-documents/a.pdf", "pdf"),
  ).resolves.toBeUndefined();
});
