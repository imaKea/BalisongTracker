import { describe, expect, it, vi } from "vitest";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

describe("getClientIp (Vercel deployment)", () => {
  it("trusts only the platform-provided x-real-ip header", () => {
    const headers = new Headers({
      "x-real-ip": "203.0.113.10",
      "x-forwarded-for": "198.51.100.99, 203.0.113.10",
      "cf-connecting-ip": "192.0.2.55",
    });
    expect(getClientIp(headers)).toBe("203.0.113.10");
  });

  it("ignores client-spoofable forwarded headers", () => {
    const headers = new Headers({
      "x-forwarded-for": "198.51.100.99",
      "cf-connecting-ip": "192.0.2.55",
    });
    expect(getClientIp(headers)).toBe("unknown");
  });

  it("falls back to unknown without a platform header", () => {
    expect(getClientIp(new Headers())).toBe("unknown");
  });
});

describe("checkRateLimit via atomic bump_rate_limit RPC", () => {
  it("calls the bump_rate_limit RPC once and maps its boolean result", async () => {
    const rpc = vi.fn(async () => ({ data: true, error: null }));
    const admin = { rpc } as never;
    const result = await checkRateLimit("k1", 5, 60, admin);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("bump_rate_limit", {
      p_key: "k1",
      p_limit: 5,
      p_window_seconds: 60,
    });
    expect(result.allowed).toBe(true);
  });

  it("denies when the RPC reports the limit is exceeded", async () => {
    const admin = {
      rpc: vi.fn(async () => ({ data: false, error: null })),
    } as never;
    const result = await checkRateLimit("k2", 5, 60, admin);
    expect(result.allowed).toBe(false);
  });

  it("fails closed when the RPC errors instead of silently allowing", async () => {
    const admin = {
      rpc: vi.fn(async () => ({
        data: null,
        error: { message: "function bump_rate_limit(text, int, int) does not exist" },
      })),
    } as never;
    const result = await checkRateLimit("k3", 5, 60, admin);
    expect(result.allowed).toBe(false);
  });
});
