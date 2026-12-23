import { describe, expect, it } from "vitest";
import { getSessionSecret } from "@/lib/env";
import {
  generateRandomToken,
  safeEqual,
  sealPayload,
  unsealPayload,
} from "@/lib/security/crypto";

const TEST_SECRET = "a-very-strong-test-secret-that-is-32-plus-chars";

describe("AES-256-GCM cookie sealing", () => {
  it("seals and unseals JSON payloads losslessly", () => {
    const payload = {
      accessToken: "gho_example_token",
      user: { login: "octocat", name: "The Octocat", avatarUrl: "https://avatars.githubusercontent.com/u/1" },
    };

    const sealed = sealPayload(payload, TEST_SECRET);
    expect(sealed).not.toContain("gho_example_token");

    const unsealed = unsealPayload<typeof payload>(sealed, TEST_SECRET);
    expect(unsealed).toEqual(payload);
  });

  it("rejects tampered tokens or wrong secrets", () => {
    const sealed = sealPayload({ ok: true }, TEST_SECRET);
    const [iv, tag, data] = sealed.split(".");
    const tampered = `${iv}.${tag}.${data!.slice(0, -2)}AA`;

    expect(unsealPayload(tampered, TEST_SECRET)).toBeNull();
    expect(unsealPayload(sealed, "wrong-secret-that-is-also-at-least-32-chars")).toBeNull();
    expect(unsealPayload("not-a-valid-token", TEST_SECRET)).toBeNull();
  });

  it("compares tokens with constant-time helper safely", () => {
    const token = generateRandomToken(24);
    expect(safeEqual(token, token)).toBe(true);
    expect(safeEqual(token, `${token}x`)).toBe(false);
    expect(safeEqual(token, generateRandomToken(24))).toBe(false);
  });

  it("generates a stable ephemeral session secret when SESSION_SECRET env is unset", () => {
    const original = process.env.SESSION_SECRET;
    delete process.env.SESSION_SECRET;
    try {
      const first = getSessionSecret();
      const second = getSessionSecret();
      expect(first.length).toBeGreaterThanOrEqual(32);
      expect(first).toBe(second);
    } finally {
      if (original === undefined) delete process.env.SESSION_SECRET;
      else process.env.SESSION_SECRET = original;
    }
  });
});
