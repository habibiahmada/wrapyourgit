import { beforeEach, describe, expect, mock, test } from "bun:test";
import { SCHEMA_VERSION } from "@wyg/schema";
import { sampleRecap } from "@wyg/video";

mock.module("server-only", () => ({}));
const { readmeImageWith } = await import("./readme-images");
type Deps = Parameters<typeof readmeImageWith>[0];

const NOW = new Date("2026-12-02T12:00:00Z");
const HOUR = 60 * 60 * 1000;
const account = { id: "u1", githubId: 42 };

let reads: number[] = [];
let seen: string[] = [];
let signedInCalls: string[] = [];
let fetchedAt = new Date(NOW.getTime() - HOUR);
let schemaVersion: number = SCHEMA_VERSION;
let hidden = false;
let seenFails = false;

const deps: Deps = {
  findSignedIn: async (login) => {
    signedInCalls.push(login);
    return login.toLowerCase() === "habibiahmada" || login === "octo-sample" ? account : null;
  },
  markSeen: async (id) => {
    seen.push(id);
    if (seenFails) throw new Error("database down");
  },
  read: async (githubId) => {
    reads.push(githubId);
    return {
      login: "octo-sample",
      data: sampleRecap,
      schemaVersion,
      previous: null,
      fetchedAt,
      fetchingSince: null,
    };
  },
  isHidden: async () => hidden,
  now: () => NOW,
};

const get = (image: "badge" | "card" | "snake", login: string, query = "", userAgent?: string) =>
  readmeImageWith(
    deps,
    image,
    login,
    new Request(`https://wyg.test/${login}/${image}.svg${query}`, {
      headers: userAgent ? { "user-agent": userAgent } : {},
    }),
  );

beforeEach(() => {
  reads = [];
  seen = [];
  signedInCalls = [];
  fetchedAt = new Date(NOW.getTime() - HOUR);
  schemaVersion = SCHEMA_VERSION;
  hidden = false;
  seenFails = false;
});

describe("readmeImageWith", () => {
  test("serves an SVG of the stored public recap, cached for an hour", async () => {
    const response = await get("badge", "octo-sample");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/svg+xml; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("public, max-age=3600, s-maxage=3600");
    expect(await response.text()).toContain(">1,284<");
  });

  test("a login that never signed in draws the neutral image and reads no recap", async () => {
    const response = await get("badge", "never-signed-in");
    expect(await response.text()).toContain("See the 2026 recap");
    expect(signedInCalls).toEqual(["never-signed-in"]);
    expect(reads).toHaveLength(0);
  });

  test("a placeholder login (~123) draws the neutral image without a store call", async () => {
    const response = await get("badge", "~123");
    expect(await response.text()).toContain("See the 2026 recap");
    expect(signedInCalls).toHaveLength(0);
    expect(reads).toHaveLength(0);
  });

  test("an invalid name is neutral without a lookup", async () => {
    expect(await (await get("badge", "not a login")).text()).toContain("See the 2026 recap");
    expect(signedInCalls).toHaveLength(0);
  });

  test("a signed-in account's stored recap is read by github id and drawn", async () => {
    const body = await (await get("badge", "octo-sample")).text();
    expect(reads).toEqual([42]);
    expect(body).toContain(">1,284<");
  });

  test("the login is matched whatever its case", async () => {
    const body = await (await get("badge", "HabibiAhmada")).text();
    expect(body).toContain(">1,284<");
  });

  test("GitHub's image proxy marks the account as seen; a browser and a missing User-Agent do not", async () => {
    await get("badge", "octo-sample", "", "github-camo (abc123)");
    await get("badge", "octo-sample", "", "Mozilla/5.0 Firefox/130.0");
    await get("badge", "octo-sample");
    expect(seen).toEqual(["u1"]);
  });

  test("a failing markSeen still serves the image", async () => {
    seenFails = true;
    const response = await get("badge", "octo-sample", "", "github-camo (abc123)");
    expect(response.status).toBe(200);
    expect(await response.text()).toContain(">1,284<");
  });

  test("a recap older than seven days, of an old schema version, or hidden draws the neutral image", async () => {
    fetchedAt = new Date(NOW.getTime() - 8 * 24 * HOUR);
    expect(await (await get("badge", "octo-sample")).text()).toContain("See the 2026 recap");
    fetchedAt = new Date(NOW.getTime() - HOUR);
    schemaVersion = SCHEMA_VERSION - 1;
    expect(await (await get("badge", "octo-sample")).text()).toContain("See the 2026 recap");
    schemaVersion = SCHEMA_VERSION;
    hidden = true;
    expect(await (await get("badge", "octo-sample")).text()).toContain("See the 2026 recap");
  });

  test("passes the query to the image", async () => {
    const badge = await (await get("badge", "octo-sample", "?show=streak,language")).text();
    expect(badge).toContain("longest streak");
    expect(badge).toContain("TypeScript");
    const card = await (await get("card", "octo-sample", "?layout=compact&hide=archetype")).text();
    expect(card).toContain('width="360"');
    expect(card).not.toContain("data:image/webp");
  });
});
