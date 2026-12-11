import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Art } from "./art";

test("an archetype's block is one still picture, with no layers to stack (ADR-0039)", () => {
  const html = renderToStaticMarkup(<Art id="skin-builder" alt="" />);
  expect(html.match(/<picture>/g)).toHaveLength(1);
  expect(html).not.toContain("-base.");
  expect(html).toContain('srcSet="/art/skin-builder.avif"');
  expect(html).toContain('src="/art/skin-builder.webp"');
  // It is a still already: no reduced-motion sources, so nobody is sent the 1200 px PNG.
  expect(html).not.toContain("prefers-reduced-motion");
  expect(html).not.toContain("skin-builder.png");
});

test("a moving cut-out still swaps to its still under reduced motion", () => {
  const html = renderToStaticMarkup(<Art id="cutout-cell-wave" alt="" />);
  expect(html).toContain('srcSet="/art/cutout-cell-wave-still.avif"');
  expect(html).toContain('srcSet="/art/cutout-cell-wave.png"');
});

test("a landing diorama keeps its still layer and its moving Cell over it (ADR-0022)", () => {
  const html = renderToStaticMarkup(<Art id="iso-letter" alt="" />);
  expect(html.match(/<picture>/g)).toHaveLength(2);
  expect(html).toContain('src="/art/iso-letter-base.webp"');
  expect(html).toContain('src="/art/iso-letter.webp"');
});
