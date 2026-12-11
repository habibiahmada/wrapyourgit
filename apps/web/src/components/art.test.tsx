import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Art } from "./art";

test("an archetype's block is one still picture, with no layers to stack (ADR-0039)", () => {
  const html = renderToStaticMarkup(<Art id="skin-builder" alt="" />);
  expect(html.match(/<picture>/g)).toHaveLength(1);
  expect(html).not.toContain("-base.");
  expect(html).toContain('srcSet="/art/skin-builder.avif"');
  expect(html).toContain('src="/art/skin-builder.webp"');
  expect(html).toContain('srcSet="/art/skin-builder-still.avif"');
});

test("a landing diorama keeps its still layer and its moving Cell over it (ADR-0022)", () => {
  const html = renderToStaticMarkup(<Art id="iso-letter" alt="" />);
  expect(html.match(/<picture>/g)).toHaveLength(2);
  expect(html).toContain('src="/art/iso-letter-base.webp"');
  expect(html).toContain('src="/art/iso-letter.webp"');
});
