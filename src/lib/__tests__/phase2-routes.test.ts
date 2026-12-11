import { beforeEach, describe, expect, it, vi } from "vitest";

const state = {
  user: { id: "11111111-1111-1111-1111-111111111111", email: "a@example.test" } as {
    id: string;
    email?: string;
  } | null,
  upload: vi.fn(async (..._args: unknown[]) => ({ error: null })),
  signOut: vi.fn(async () => ({ error: null })),
};

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: state.user } }),
      signOut: state.signOut,
    },
  }),
  createAdminSupabaseClient: () => ({
    rpc: vi.fn(async () => ({ data: true, error: null })),
    storage: {
      from: () => ({
        upload: state.upload,
        getPublicUrl: (path: string) => ({
          data: { publicUrl: `https://storage.test/post-images/${path}` },
        }),
      }),
    },
  }),
}));

import { POST as uploadPost } from "@/app/api/community/upload/route";
import { DELETE as sessionsDelete } from "@/app/api/account/sessions/route";
import { updateCommunityPostSchema } from "@/lib/validations/community";

function pngBytes() {
  // Minimal PNG signature + IHDR header bytes (magic-byte check input).
  return new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d,
    0x49, 0x48, 0x44, 0x52, // IHDR
    0, 0, 0, 0, 0, 0, 0, 0,
  ]);
}

describe("community post PATCH validation", () => {
  const id = "22222222-2222-4222-8222-222222222222";

  it("rejects moderation status changes from authors", () => {
    expect(updateCommunityPostSchema.safeParse({ id, content: "x", status: "hidden" }).success).toBe(false);
  });

  it("accepts published/draft status transitions", () => {
    expect(updateCommunityPostSchema.safeParse({ id, content: "x", status: "draft" }).success).toBe(true);
    expect(updateCommunityPostSchema.safeParse({ id, content: "x", status: "published" }).success).toBe(true);
  });

  it("strips server-owned fields instead of passing them through", () => {
    const parsed = updateCommunityPostSchema.parse({
      id,
      content: "edited",
      author_id: "someone-else",
      deleted_at: "2026-01-01T00:00:00Z",
    } as never);
    expect("author_id" in parsed).toBe(false);
    expect("deleted_at" in parsed).toBe(false);
  });
});

describe("community upload route", () => {
  beforeEach(() => {
    state.upload.mockClear();
    state.user = { id: "11111111-1111-1111-1111-111111111111", email: "a@example.test" };
  });

  it("rejects a fake image (HTML bytes declared as PNG) before any upload", async () => {
    const html = Buffer.from("<html><script>alert(1)</script></html>", "utf8");
    const file = new File([html], "evil.png", { type: "image/png" });
    const form = new FormData();
    form.append("file", file);
    const res = await uploadPost(new Request("http://test/api/community/upload", { method: "POST", body: form }));
    expect(res.status).toBe(400);
    expect(state.upload).not.toHaveBeenCalled();
  });

  it("accepts a real PNG and uploads with the sniffed mime type", async () => {
    const file = new File([pngBytes()], "photo.png", { type: "image/png" });
    const form = new FormData();
    form.append("file", file);
    const res = await uploadPost(new Request("http://test/api/community/upload", { method: "POST", body: form }));
    expect(res.status).toBe(200);
    expect(state.upload).toHaveBeenCalledTimes(1);
    const call = state.upload.mock.calls[0] as unknown[];
    const options = call[2] as { contentType?: string };
    expect(options.contentType).toBe("image/png");
  });
});

describe("account sessions route", () => {
  beforeEach(() => {
    state.signOut.mockClear();
    state.user = { id: "11111111-1111-1111-1111-111111111111", email: "a@example.test" };
  });

  it("signs out other devices with scope 'others' and never lists sessions", async () => {
    const res = await sessionsDelete();
    expect(res.status).toBe(200);
    expect(state.signOut).toHaveBeenCalledWith({ scope: "others" });
  });
});
