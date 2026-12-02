import { describe, expect, mock, test } from "bun:test";
import type { RefreshResult } from "./public-recaps";

mock.module("server-only", () => ({}));
const { bearerMatches, runRefresh } = await import("./readme-refresh");

describe("bearerMatches", () => {
  test("false without a usable secret, header or token", () => {
    expect(bearerMatches("Bearer abc", undefined)).toBe(false);
    expect(bearerMatches("Bearer ", "")).toBe(false);
    expect(bearerMatches(null, "abc")).toBe(false);
    expect(bearerMatches("Basic abc", "abc")).toBe(false);
    expect(bearerMatches("Bearer ", "abc")).toBe(false);
  });
  test("false for a wrong token or one of another length", () => {
    expect(bearerMatches("Bearer abd", "abc")).toBe(false);
    expect(bearerMatches("Bearer abcd", "abc")).toBe(false);
  });
  test("ignores whitespace around the configured secret, never a blank one", () => {
    // A value pasted into Vercel can carry a trailing newline (issue #256).
    expect(bearerMatches("Bearer abc", "abc\n")).toBe(true);
    expect(bearerMatches("Bearer abc", "  abc ")).toBe(true);
    expect(bearerMatches("Bearer x", " \n")).toBe(false);
  });
  test("true for the right token", () => {
    expect(bearerMatches("Bearer abc", "abc")).toBe(true);
  });
});

function deps(picked: boolean, result: RefreshResult) {
  const calls: string[] = [];
  return {
    calls,
    deps: {
      pick: async () => (picked ? { userId: "u1", githubId: 7, login: "ada" } : null),
      markTried: async () => {
        calls.push("markTried");
      },
      refresh: async () => {
        calls.push("refresh");
        return result;
      },
      now: () => new Date(0),
    },
  };
}

describe("runRefresh", () => {
  test("done when nothing is due, without refreshing", async () => {
    const t = deps(false, "refreshed");
    expect(await runRefresh(t.deps)).toEqual({ done: true });
    expect(t.calls).toEqual([]);
  });
  test("marks the try before refreshing", async () => {
    const t = deps(true, "refreshed");
    expect(await runRefresh(t.deps)).toEqual({ done: false, result: "refreshed" });
    expect(t.calls).toEqual(["markTried", "refresh"]);
  });
  test("busy ends the run", async () => {
    expect(await runRefresh(deps(true, "busy").deps)).toEqual({ done: true, result: "busy" });
  });
  test("renamed continues", async () => {
    expect(await runRefresh(deps(true, "renamed").deps)).toEqual({
      done: false,
      result: "renamed",
    });
  });
});
