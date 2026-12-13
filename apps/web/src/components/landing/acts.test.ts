import { expect, test } from "bun:test";
import { STOP_TITLES } from "@wyg/video/copy";
import { ACT_KINDS } from "./acts";

test("the landing's three acts list every stop of the story once, in story order", () => {
  expect<string[]>([...ACT_KINDS.flat()]).toEqual(Object.keys(STOP_TITLES));
});
