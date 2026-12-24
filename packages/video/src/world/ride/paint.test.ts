import { expect, test } from "bun:test";
import { type Brush, paintPrims } from "./paint";
import type { Prim } from "./prims";

/** A stand-in for a canvas context that writes down what it is asked to draw. */
function recorder() {
  const log: string[] = [];
  const saved: [unknown, number, string][] = [];
  const state = {
    fillStyle: "" as unknown,
    strokeStyle: "",
    globalAlpha: 1,
    font: "",
    lineWidth: 0,
  };
  const brush = {
    ...state,
    lineJoin: "miter",
    textAlign: "start",
    textBaseline: "alphabetic",
    // As a canvas does: restore brings back the styles saved, so a leak would show in the log.
    save() {
      log.push("save");
      saved.push([this.fillStyle, this.globalAlpha, this.globalCompositeOperation]);
    },
    restore() {
      log.push("restore");
      const last = saved.pop();
      if (last) [this.fillStyle, this.globalAlpha, this.globalCompositeOperation] = last;
    },
    beginPath: () => log.push("begin"),
    closePath: () => log.push("close"),
    moveTo: (x: number, y: number) => log.push(`M${x},${y}`),
    lineTo: (x: number, y: number) => log.push(`L${x},${y}`),
    arc: (x: number, y: number, r: number) => log.push(`arc ${x},${y},${r}`),
    fill() {
      log.push(
        `fill ${String(this.fillStyle)} a${this.globalAlpha} ${this.globalCompositeOperation}`,
      );
    },
    stroke() {
      log.push(`stroke ${this.strokeStyle}`);
    },
    transform: (...m: number[]) => log.push(`transform ${m.join(" ")}`),
    fillText(text: string, x: number, y: number) {
      log.push(`text ${text} @${x},${y} ${this.font} ${this.fillStyle}`);
    },
    drawImage: (image: unknown, x: number, y: number, w: number, h: number) =>
      log.push(`image ${String(image)} ${x},${y},${w},${h}`),
    globalCompositeOperation: "source-over",
    createLinearGradient: (...at: number[]) => gradient(`linear ${at.join(",")}`),
    createRadialGradient: (...at: number[]) => gradient(`radial ${at.join(",")}`),
  };
  function gradient(name: string) {
    log.push(name);
    return {
      addColorStop: (at: number, colour: string) => log.push(`stop ${at} ${colour}`),
      toString: () => name,
    };
  }
  return { brush: brush as unknown as Brush, log };
}

const poly: Prim = {
  kind: "poly",
  pts: [
    [0, 0],
    [10, 0],
    [10, 10],
  ],
  fill: "#111111",
  stroke: "#000000",
  depth: 9,
};
const text: Prim = {
  kind: "text",
  matrix: [1, 0, 0, 1, 5, 6],
  text: "42%",
  x: 1,
  y: 2,
  size: 0.5,
  fill: "#ffffff",
  weight: 800,
  capHeightPx: 20,
  alpha: 1,
  depth: 8,
};
const circle: Prim = { kind: "circle", x: 4, y: 5, r: 6, fill: "#abcdef", opacity: 0.5, depth: 7 };
const image: Prim = { kind: "image", matrix: [2, 0, 0, 2, 1, 1], href: "lang/x.svg", depth: 6 };
const extras = { fontFamily: "Test", images: new Map<string, CanvasImageSource>() };

test("paints primitives in the order given", () => {
  const { brush, log } = recorder();
  paintPrims(brush, [poly, circle], extras);
  expect(log.indexOf("fill #111111 a1 source-over")).toBeLessThan(
    log.indexOf("fill #abcdef a0.5 source-over"),
  );
});

test("a polygon is filled, then edged", () => {
  const { brush, log } = recorder();
  paintPrims(brush, [poly], extras);
  expect(log).toEqual([
    "begin",
    "M0,0",
    "L10,0",
    "L10,10",
    "close",
    "fill #111111 a1 source-over",
    "stroke #000000",
  ]);
});

test("an outline polygon is edged and not filled", () => {
  const { brush, log } = recorder();
  paintPrims(brush, [{ ...poly, fill: null }], extras);
  expect(log.some((l) => l.startsWith("fill"))).toBe(false);
  expect(log).toContain("stroke #000000");
});

test("a circle's opacity does not leak into what follows", () => {
  const { brush, log } = recorder();
  paintPrims(brush, [circle, poly], extras);
  expect(log).toContain("fill #abcdef a0.5 source-over");
  expect(log).toContain("fill #111111 a1 source-over");
});

test("text lies on its face through its matrix, at a font size the browser draws well", () => {
  const { brush, log } = recorder();
  paintPrims(brush, [text], extras);
  // The matrix, then a scale that turns a 100px font into the text's size in world units.
  expect(log).toContain("transform 1 0 0 1 5 6");
  expect(log).toContain("transform 0.005 0 0 0.005 0 0");
  // A generic family follows the story's own, so a face that has not loaded falls back to sans-serif.
  expect(log).toContain("text 42% @200,400 800 100px Test, sans-serif #ffffff");
  expect(log[0]).toBe("save");
  expect(log.at(-1)).toBe("restore");
});

test("an image is drawn as a unit square under its matrix, once it has loaded", () => {
  const first = recorder();
  paintPrims(first.brush, [image], extras);
  expect(first.log.some((l) => l.startsWith("image"))).toBe(false);
  const loaded = recorder();
  const images = new Map<string, CanvasImageSource>([
    ["lang/x.svg", "LOGO" as unknown as CanvasImageSource],
  ]);
  paintPrims(loaded.brush, [image], { ...extras, images });
  expect(loaded.log).toContain("transform 2 0 0 2 1 1");
  expect(loaded.log).toContain("image LOGO 0,0,1,1");
});

/** A brush that counts how often each style is set, the work a canvas does to parse it. */
function counter() {
  const sets = { fillStyle: 0, strokeStyle: 0, font: 0 };
  const values: Record<string, unknown> = {};
  const noop = () => {};
  const brush = new Proxy(
    {},
    {
      get: (_t, key) => (typeof key === "string" && key in values ? values[key] : noop),
      set: (_t, key, value) => {
        if (key in sets) sets[key as keyof typeof sets]++;
        values[key as string] = value;
        return true;
      },
    },
  );
  return { brush: brush as unknown as Brush, sets };
}

test("a style the brush already holds is not set again", () => {
  const { brush, sets } = counter();
  const same = (fill: string): Prim => ({ ...poly, fill, stroke: fill });
  paintPrims(brush, [same("#222222"), same("#222222"), same("#333333"), text, text], {
    fontFamily: "Test",
    images: new Map(),
  });
  // Two colours for the polygons and one for the text; one font for both texts.
  expect(sets.fillStyle).toBe(3);
  expect(sets.strokeStyle).toBe(2);
  expect(sets.font).toBe(1);
});

test("a wash fills the face's own path again with its gradient, then the edge goes on top", () => {
  const { brush, log } = recorder();
  const washed: Prim = {
    ...poly,
    wash: {
      from: [5, 10],
      to: [5, 0],
      stops: [
        [0, "rgba(0,0,0,0.5)"],
        [1, "rgba(0,0,0,0)"],
      ],
      blend: "source-over",
    },
  };
  paintPrims(brush, [washed], extras);
  const fills = log.filter((line) => line.startsWith("fill"));
  expect(fills).toEqual(["fill #111111 a1 source-over", "fill linear 5,10,5,0 a1 source-over"]);
  // One path for both fills, and the edge after them.
  expect(log.filter((line) => line === "begin")).toHaveLength(1);
  expect(log.indexOf("stroke #000000")).toBeGreaterThan(
    log.lastIndexOf("fill linear 5,10,5,0 a1 source-over"),
  );
});

test("a shadow fills all its shapes in one go, at its alpha, and leaves no alpha behind", () => {
  const { brush, log } = recorder();
  const shadow: Prim = {
    kind: "shadow",
    paths: [
      [
        [0, 0],
        [4, 0],
        [4, 4],
      ],
      [
        [2, 2],
        [6, 2],
        [6, 6],
      ],
    ],
    fill: "#040a26",
    alpha: 0.6,
    depth: 5,
  };
  paintPrims(brush, [shadow, poly], extras);
  const fills = log.filter((line) => line.startsWith("fill"));
  expect(fills).toEqual(["fill #040a26 a0.6 source-over", "fill #111111 a1 source-over"]);
  expect(log.filter((line) => line === "close").length).toBeGreaterThanOrEqual(2);
});

test("a glow is a radial gradient that adds light, and leaves the blend as it was", () => {
  const { brush, log } = recorder();
  const glow: Prim = {
    kind: "glow",
    x: 10,
    y: 20,
    r: 30,
    squash: 0.5,
    stops: [
      [0, "rgba(255,220,140,0.6)"],
      [1, "rgba(255,220,140,0)"],
    ],
    blend: "lighter",
    depth: 4,
  };
  paintPrims(brush, [glow, poly], extras);
  expect(log).toContain("radial 10,20,0,10,20,30");
  const fills = log.filter((line) => line.startsWith("fill"));
  expect(fills).toEqual(["fill radial 10,20,0,10,20,30 a1 lighter", "fill #111111 a1 source-over"]);
});
