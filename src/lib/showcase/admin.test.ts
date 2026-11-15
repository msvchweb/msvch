// @vitest-environment node
import { expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  role: "member",
  roleError: false,
}));
vi.mock("@/lib/supabase/api", () => ({
  createApiClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: state.user }, error: null }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => ({
            data: { role: state.role },
            error: state.roleError ? new Error("offline") : null,
          }),
        }),
      }),
    }),
  }),
}));
import { requireShowcaseAdmin } from "./admin";
it("requires a verified admin/master and fails closed on role lookup failures", async () => {
  await expect(requireShowcaseAdmin()).rejects.toMatchObject({ status: 401 });
  state.user = { id: "test-user" };
  for (const role of ["member", "staff"]) {
    state.role = role;
    await expect(requireShowcaseAdmin()).rejects.toMatchObject({ status: 403 });
  }
  for (const role of ["admin", "master"]) {
    state.role = role;
    await expect(requireShowcaseAdmin()).resolves.toEqual({
      userId: "test-user",
    });
  }
  state.roleError = true;
  await expect(requireShowcaseAdmin()).rejects.toMatchObject({ status: 503 });
});
