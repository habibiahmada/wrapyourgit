import { expect, test } from "bun:test";
import { type Brush, paintPrims } from "./paint";
import type { Prim } from "./prims";

/** A stand-in for a canvas context that writes down what it is asked to draw. */
function recorder() {
  const log: string[] = [];
  const state = { fillStyle: "", strokeStyle: "", globalAlpha: 1, font: "", lineWidth: 0 };
  const brush = {
    ...state,
    lineJoin: "miter",
    textAlign: "start",
    textBaseline: "alphabetic",
    save: () => log.push("save"),
    restore: () => log.push("restore"),
    beginPath: () => log.push("begin"),
    closePath: () => log.push("close"),
    moveTo: (x: number, y: number) => log.push(`M${x},${y}`),
    lineTo: (x: number, y: number) => log.push(`L${x},${y}`),
    arc: (x: number, y: number, r: number) => log.push(`arc ${x},${y},${r}`),
    fill() {
      log.push(`fill ${this.fillStyle} a${this.globalAlpha}`);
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
    createLinearGradient: (x0: number, y0: number, x1: number, y1: number) =>
      gradient(`lin ${x0},${y0}>${x1},${y1}`),
    createRadialGradient: (
      x0: number,
      y0: number,
      r0: number,
      x1: number,
      y1: number,
      r1: number,
    ) => gradient(`rad ${x0},${y0},${r0}>${x1},${y1},${r1}`),
  };
  function gradient(name: string) {
    log.push(name);
    return {
      addColorStop: (offset: number, colour: string) => log.push(`stop ${offset} ${colour}`),
      toString: () => "gradient",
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
  depth: 8,
};
const circle: Prim = { kind: "circle", x: 4, y: 5, r: 6, fill: "#abcdef", opacity: 0.5, depth: 7 };
const image: Prim = { kind: "image", matrix: [2, 0, 0, 2, 1, 1], href: "lang/x.svg", depth: 6 };
const extras = { fontFamily: "Test", images: new Map<string, CanvasImageSource>() };

test("paints primitives in the order given", () => {
  const { brush, log } = recorder();
  paintPrims(brush, [poly, circle], extras);
  expect(log.indexOf("fill #111111 a1")).toBeLessThan(log.indexOf("fill #abcdef a0.5"));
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
    "fill #111111 a1",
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
  expect(log).toContain("fill #abcdef a0.5");
  expect(log).toContain("fill #111111 a1");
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

const face: Prim = {
  kind: "poly",
  pts: [
    [0, 10],
    [10, 10],
    [10, 0],
    [0, 0],
  ],
  fill: "#888888",
  stroke: "#888888",
  shade: "#555555",
  depth: 5,
};

test("a shaded face fills with a gradient from its bottom edge up", () => {
  const { brush, log } = recorder();
  paintPrims(brush, [face], extras);
  expect(log.slice(log.indexOf("lin 5,10>5,0"))).toEqual([
    "lin 5,10>5,0",
    "stop 0 #555555",
    "stop 1 #888888",
    "fill gradient a1",
    "stroke gradient",
  ]);
});

test("a shaded face seen edge-on falls back to a flat fill", () => {
  const { brush, log } = recorder();
  const thin: Prim = {
    ...face,
    pts: [
      [0, 10.2],
      [10, 10.2],
      [10, 10],
      [0, 10],
    ],
  } as Prim;
  paintPrims(brush, [thin], extras);
  expect(log.some((l) => l.startsWith("lin"))).toBe(false);
  expect(log).toContain("fill #888888 a1");
});

test("a rim is one line along the face's top edge, after its fill", () => {
  const { brush, log } = recorder();
  paintPrims(brush, [{ ...face, rim: "#cfe9d4" } as Prim], extras);
  const at = log.indexOf("stroke #cfe9d4");
  expect(at).toBeGreaterThan(log.indexOf("fill gradient a1"));
  expect(log.slice(at - 3, at + 1)).toEqual(["begin", "M10,0", "L0,0", "stroke #cfe9d4"]);
});

test("a halo is a radial gradient fading to clear", () => {
  const { brush, log } = recorder();
  const halo: Prim = {
    kind: "halo",
    x: 20,
    y: 30,
    r: 8,
    color: "#ffd866",
    alpha: 0.28,
    depth: 4,
  };
  paintPrims(brush, [halo], extras);
  expect(log).toEqual([
    "rad 20,30,0>20,30,8",
    "stop 0 rgba(255,216,102,0.28)",
    "stop 1 rgba(255,216,102,0)",
    "begin",
    "arc 20,30,8",
    "fill gradient a1",
  ]);
});

test("a shaded circle is lit from the upper left", () => {
  const { brush, log } = recorder();
  const ball = { ...circle, x: 10, y: 20, r: 10, opacity: 1, shade: "#123456" } as Prim;
  paintPrims(brush, [ball], extras);
  expect(log).toContain("rad 6.5,16.5,0>10,20,10");
  expect(log.slice(log.indexOf("stop 0 #abcdef"))).toEqual([
    "stop 0 #abcdef",
    "stop 1 #123456",
    "begin",
    "arc 10,20,10",
    "fill gradient a1",
  ]);
});

test("after a gradient, a flat colour is set again even if it was the last flat one", () => {
  const { brush, log } = recorder();
  paintPrims(brush, [poly, face, poly], extras);
  expect(log.filter((l) => l === "fill #111111 a1")).toHaveLength(2);
});
