import { describe, expect, test } from "bun:test";
import { GitHubApiError } from "@wyg/github";
import {
  canServeStale,
  canStartFetch,
  canStartRefresh,
  claimIsStale,
  firstForwardedAddress,
  fromGitHubProxy,
  hashClient,
  isFresh,
  isRateLimited,
  lookupSalt,
  lookupSubject,
  missIsFresh,
  previousIsCurrent,
  tokenExpiresSoon,
  underClientLimit,
} from "./public-policy";

const now = new Date("2026-11-11T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe("isFresh", () => {
  test("a recap fetched 11 h 59 m ago is fresh, 12 h 01 m ago is not", () => {
    expect(isFresh(ago(11 * HOUR + 59 * MINUTE), now)).toBe(true);
    expect(isFresh(ago(12 * HOUR + MINUTE), now)).toBe(false);
  });
});

describe("canServeStale", () => {
  test("a recap fetched 6 days 23 h ago may still stand in, one 7 days 1 h old may not", () => {
    expect(canServeStale(ago(6 * DAY + 23 * HOUR), now)).toBe(true);
    expect(canServeStale(ago(7 * DAY + HOUR), now)).toBe(false);
  });
});

describe("canStartFetch", () => {
  test("starts at 300 points left and stops at 299", () => {
    expect(canStartFetch(300)).toBe(true);
    expect(canStartFetch(299)).toBe(false);
  });

  test("also needs 300 REST requests left: star history spends that quota", () => {
    expect(canStartFetch(5000, 300)).toBe(true);
    expect(canStartFetch(5000, 299)).toBe(false);
  });

  test("an unknown REST quota does not block", () => {
    expect(canStartFetch(5000, null)).toBe(true);
    expect(canStartFetch(5000)).toBe(true);
  });
});

describe("missIsFresh", () => {
  test("a missing name is trusted for ten minutes", () => {
    const now = new Date("2026-11-11T12:00:00Z");
    expect(missIsFresh(new Date(now.getTime() - 9 * 60 * 1000), now)).toBe(true);
    expect(missIsFresh(new Date(now.getTime() - 10 * 60 * 1000), now)).toBe(false);
  });
});

describe("tokenExpiresSoon", () => {
  const now = new Date("2027-01-26T12:00:00Z");
  test("warns from 14 days before GitHub's expiration header", () => {
    expect(tokenExpiresSoon("2027-02-09 05:34:07 UTC", now)).toBe(true);
    expect(tokenExpiresSoon("2027-02-10 13:00:00 UTC", now)).toBe(false);
  });

  test("no header or an unreadable one: no warning", () => {
    expect(tokenExpiresSoon(null, now)).toBe(false);
    expect(tokenExpiresSoon("soon", now)).toBe(false);
  });
});

describe("underClientLimit", () => {
  test("allows a 20th new username in the hour, not a 21st", () => {
    expect(underClientLimit(19)).toBe(true);
    expect(underClientLimit(20)).toBe(false);
  });
});

describe("claimIsStale", () => {
  test("a claim held for 1 minute is live, for 3 minutes is abandoned", () => {
    expect(claimIsStale(ago(MINUTE), now)).toBe(false);
    expect(claimIsStale(ago(3 * MINUTE), now)).toBe(true);
  });
});

describe("client key", () => {
  test("takes the first x-forwarded-for address, trimmed", () => {
    expect(firstForwardedAddress(" 203.0.113.7 , 10.0.0.1")).toBe("203.0.113.7");
    expect(firstForwardedAddress(null)).toBe("unknown");
    expect(firstForwardedAddress("  ")).toBe("unknown");
  });

  test("a signed-in visitor is counted as themself, from any address", () => {
    const user = "6f1c2a4e-0000-4000-8000-000000000001";
    expect(lookupSubject("203.0.113.7", user)).toBe(lookupSubject("198.51.100.9", user));
    expect(lookupSubject("203.0.113.7", user)).not.toBe(lookupSubject("203.0.113.7", "other"));
    // Nobody signed in: each address is its own client.
    expect(lookupSubject("203.0.113.7", null)).toBe("203.0.113.7");
    expect(lookupSubject("203.0.113.7", null)).not.toBe(lookupSubject("198.51.100.9", null));
  });

  test("no address a header can carry is mistaken for a signed-in visitor", () => {
    const user = "6f1c2a4e-0000-4000-8000-000000000001";
    // Header values cannot hold NUL, which separates the user's subject from any address.
    expect(lookupSubject(`user:${user}`, null)).not.toBe(lookupSubject("203.0.113.7", user));
    expect(lookupSubject("203.0.113.7", user)).toContain("\0");
  });

  test("hashes the address with the salt and never contains it", () => {
    const key = hashClient("203.0.113.7", "salt-a");
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).not.toContain("203.0.113.7");
    expect(hashClient("203.0.113.7", "salt-a")).toBe(key);
    expect(hashClient("203.0.113.7", "salt-b")).not.toBe(key);
    expect(hashClient("203.0.113.8", "salt-a")).not.toBe(key);
  });

  test("the salt is derived from the encryption key under its own label, never the key itself", () => {
    const key = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const salt = lookupSalt(key);
    expect(salt).toMatch(/^[0-9a-f]{64}$/);
    expect(salt).not.toContain(key);
    expect(lookupSalt(key)).toBe(salt);
    expect(lookupSalt(`${key.slice(0, -1)}0`)).not.toBe(salt);
    // HMAC-SHA256(key, "public-lookups"): a known vector, so the label can't drift silently.
    expect(lookupSalt("k")).toBe(
      "7a84134dd7264363b9e744268a5f8cbda111c45bbac99059646efe06eb595564",
    );
  });
});

describe("previousIsCurrent", () => {
  const nov = new Date("2026-11-11T12:00:00Z");

  test("missing last year is never current", () => {
    expect(previousIsCurrent(null, 2026, nov)).toBe(false);
  });

  test("during the year, a span ending before today's span end is refetched", () => {
    expect(previousIsCurrent("2025-03-01", 2026, nov)).toBe(false);
    expect(previousIsCurrent("2025-11-10", 2026, nov)).toBe(false);
  });

  test("during the year, a span ending today last year is kept", () => {
    expect(previousIsCurrent("2025-11-11", 2026, nov)).toBe(true);
  });

  test("after the year, a mid-year span is refetched, one at 31 December is kept", () => {
    const after = new Date("2027-01-02T00:00:00Z");
    expect(previousIsCurrent("2025-03-01", 2026, after)).toBe(false);
    expect(previousIsCurrent("2025-12-31", 2026, after)).toBe(true);
    expect(previousIsCurrent("2025-12-31", 2026, new Date("2027-06-01T00:00:00Z"))).toBe(true);
  });
});

describe("isRateLimited", () => {
  test("GraphQL's RATE_LIMITED error and the secondary limits (403, 429) count", () => {
    expect(isRateLimited(new GitHubApiError("x", 200, [{ type: "RATE_LIMITED" }]))).toBe(true);
    expect(isRateLimited(new GitHubApiError("x", 403))).toBe(true);
    expect(isRateLimited(new GitHubApiError("x", 429))).toBe(true);
  });

  test("other failures do not", () => {
    expect(isRateLimited(new GitHubApiError("x", 401))).toBe(false);
    expect(isRateLimited(new GitHubApiError("x", 200, [{ type: "NOT_FOUND" }]))).toBe(false);
    expect(isRateLimited(new GitHubApiError("x", 502))).toBe(false);
    expect(isRateLimited(new Error("boom"))).toBe(false);
  });
});

describe("canStartRefresh", () => {
  test("needs half the token's allowance on each counter", () => {
    expect(canStartRefresh(2500, 2500)).toBe(true);
    expect(canStartRefresh(2499, 5000)).toBe(false);
    expect(canStartRefresh(5000, 2499)).toBe(false);
  });

  test("an unknown REST counter does not block", () => {
    expect(canStartRefresh(5000, null)).toBe(true);
    expect(canStartRefresh(5000)).toBe(true);
  });
});

describe("fromGitHubProxy", () => {
  test("recognises GitHub's image proxy by its user agent prefix", () => {
    expect(fromGitHubProxy("github-camo (7d8e4e)")).toBe(true);
  });

  test("anything else is not the proxy", () => {
    expect(fromGitHubProxy(null)).toBe(false);
    expect(fromGitHubProxy("Mozilla/5.0")).toBe(false);
    expect(fromGitHubProxy("GitHub-Camo")).toBe(false);
  });
});
