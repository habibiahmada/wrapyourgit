import { expect, test } from "bun:test";
import { HERO_TAGS } from "../model";
import type { Box, Solid } from "../prims";
import type { V3 } from "../project";
import { board } from "./kit";
import { QUARTERS, quarterOf, SIGNS, type SignStyle } from "./signs";

/** WCAG 2.x contrast of two #rrggbb colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [0, 1, 2].map((i) => {
      const c = Number.parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (bl ?? 0);
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

const C: V3 = [10, 4, 0];
const LINES = ["A station", "Its name"];
const faceOf = (solids: Solid[]) =>
  solids.find((s): s is Box => s.kind === "box" && (s.texts?.length ?? 0) > 0);

test("every sign's words read on its face", () => {
  for (const [name, style] of Object.entries(SIGNS) as [string, SignStyle][]) {
    for (const ink of [style.ink, style.lead]) {
      expect({ name, ink, ratio: contrast(ink, style.face) >= 4.5 }).toEqual({
        name,
        ink,
        ratio: true,
      });
    }
  }
});

test("a style changes how a sign looks, never where its words are or how big", () => {
  const plain = faceOf(board(C, 0.4, 0, 0, 5, LINES, "across", 0.15));
  for (const style of Object.values(SIGNS)) {
    const styled = faceOf(board(C, 0.4, 0, 0, 5, LINES, "across", 0.15, "board", style));
    expect(styled?.at[1]).toBeCloseTo(plain?.at[1] ?? Number.NaN, 6);
    expect(styled?.at[2]).toBeCloseTo(plain?.at[2] ?? Number.NaN, 6);
    expect(styled?.size[1]).toBeCloseTo(plain?.size[1] ?? Number.NaN, 6);
    expect(styled?.size[2]).toBeCloseTo(plain?.size[2] ?? Number.NaN, 6);
    expect(styled?.texts?.map((t) => [t.text, t.rect])).toEqual(
      plain?.texts?.map((t) => [t.text, t.rect]) ?? [],
    );
  }
});

test("each station sign prints in its own ink on its own face", () => {
  for (const style of Object.values(SIGNS)) {
    const face = faceOf(board(C, 0, 0, 0, 5, LINES, "across", 0.15, "board", style));
    expect(face?.tone.left).toBe(style.face);
    expect(face?.texts?.map((t) => t.fill)).toEqual([style.lead, style.lead, style.ink, style.ink]);
  }
  const faces = new Set(Object.values(SIGNS).map((style) => style.face));
  expect(faces.size).toBe(Object.keys(SIGNS).length);
});

test("what dresses a sign never sets the shot", () => {
  for (const style of Object.values(SIGNS)) {
    const pieces = board(C, 0, 0, 0, 5, LINES, "across", 0.15, "board", style).filter(
      (s) => s.kind === "shape" || (s.kind === "box" && s.tag !== "board"),
    );
    for (const piece of pieces) {
      const tag = piece.kind === "ball" || piece.kind === "picture" ? "" : (piece.tag ?? "");
      expect(HERO_TAGS.includes(tag)).toBe(false);
    }
  }
});

test("month signs take the colour of their quarter", () => {
  expect(quarterOf(0)).toBe(quarterOf(2));
  expect(quarterOf(3)).not.toBe(quarterOf(2));
  expect(new Set([0, 3, 6, 9].map((m) => quarterOf(m).face)).size).toBe(4);
  for (const q of QUARTERS) {
    expect(contrast("#ffffff", q.face)).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#7ee08f", q.face)).toBeGreaterThanOrEqual(4.5);
  }
});

const dress = (style: SignStyle) =>
  board(C, 0, 0, 0, 5, LINES, "across", 1.2, "board", style).filter(
    (s) => (s.kind === "shape" || s.kind === "box") && s.tag === "sign-dress",
  );
const spread = (s: Solid) => {
  const pts: V3[] =
    s.kind === "shape"
      ? s.faces.flat()
      : s.kind === "box"
        ? [s.at, [s.at[0] + s.size[0], s.at[1] + s.size[1], s.at[2]]]
        : [];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
};

test("the languages clock has an hour and a minute hand, not a blank dial", () => {
  // Post, rim, dial, and two hands.
  expect(dress(SIGNS.languages).length).toBeGreaterThanOrEqual(5);
});

test("the versus board's fulcrum is broad enough to be seen, on a base of its own", () => {
  const pieces = dress(SIGNS.versus);
  expect(pieces.length).toBeGreaterThanOrEqual(2);
  expect(Math.max(...pieces.map(spread))).toBeGreaterThanOrEqual(5 * 0.2);
});
