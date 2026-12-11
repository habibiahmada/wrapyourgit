/*
 * Paints the ride's primitives onto a canvas. The scene is a few thousand shapes that are rebuilt
 * on every frame; as SVG elements, @remotion/web-renderer has to write the whole <svg> out as
 * text and load it back as an image for each frame, which made the ride's export several times
 * slower than the story it replaces. A canvas is drawn by the renderer as it is.
 */
import type { Prim } from "./prims";

/** The part of a canvas 2D context the painter uses. */
export type Brush = Pick<
  CanvasRenderingContext2D,
  | "save"
  | "restore"
  | "beginPath"
  | "closePath"
  | "moveTo"
  | "lineTo"
  | "arc"
  | "fill"
  | "stroke"
  | "transform"
  | "fillText"
  | "drawImage"
  | "createLinearGradient"
  | "createRadialGradient"
  | "fillStyle"
  | "strokeStyle"
  | "globalAlpha"
  | "font"
  | "lineWidth"
  | "lineJoin"
  | "textAlign"
  | "textBaseline"
>;

export type PaintExtras = {
  fontFamily: string;
  /** Loaded pictures by the `href` their primitives carry. One that is missing is not drawn. */
  images: ReadonlyMap<string, CanvasImageSource>;
};

/**
 * Text is set at this size and scaled down to its size in world units: browsers round or refuse
 * the sub-pixel font sizes a face's matrix would otherwise need.
 */
const FONT_PX = 100;
/**
 * A face whose bottom and top edges are closer than this on screen is filled flat: a gradient
 * between two points that coincide paints nothing at all.
 */
const FLAT_BELOW_PX = 0.5;

/** `#rrggbb` at `alpha`, for a gradient stop. */
function rgba(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Paints `prims` in the order given (scenePrims returns them far to near). */
export function paintPrims(brush: Brush, prims: readonly Prim[], extras: PaintExtras): void {
  brush.lineWidth = 1;
  brush.lineJoin = "round";
  brush.textAlign = "center";
  brush.textBaseline = "middle";
  // A canvas parses every colour and font it is given, even the one it already holds; a frame has
  // about 1,400 shapes, most in a run of the same colour (issue #141). These remember what was
  // last set outside a save/restore, so it is set only when it changes.
  let fill: string | null = null;
  let stroke: string | null = null;
  let font: string | null = null;
  const fillWith = (colour: string) => {
    if (colour !== fill) brush.fillStyle = fill = colour;
  };
  for (const p of prims) {
    switch (p.kind) {
      case "poly": {
        brush.beginPath();
        p.pts.forEach(([x, y], i) => {
          if (i === 0) brush.moveTo(x, y);
          else brush.lineTo(x, y);
        });
        brush.closePath();
        const shading = p.fill && p.shade ? faceGradient(brush, p.pts, p.shade, p.fill) : null;
        if (shading) {
          // A gradient is a new object every time: the flat-colour memo no longer holds.
          brush.fillStyle = shading;
          fill = null;
          brush.fill();
        } else if (p.fill) {
          fillWith(p.fill);
          brush.fill();
        }
        if (p.stroke) {
          // The seam line between two faces takes the face's own shading, or it would show as
          // a line of the top colour round the darker bottom.
          if (shading && p.stroke === p.fill) {
            brush.strokeStyle = shading;
            stroke = null;
          } else if (p.stroke !== stroke) brush.strokeStyle = stroke = p.stroke;
          brush.stroke();
        }
        const [, , topRight, topLeft] = p.pts;
        if (p.rim && topRight && topLeft) {
          brush.beginPath();
          brush.moveTo(topRight[0], topRight[1]);
          brush.lineTo(topLeft[0], topLeft[1]);
          if (p.rim !== stroke) brush.strokeStyle = stroke = p.rim;
          brush.stroke();
        }
        break;
      }
      case "circle": {
        brush.globalAlpha = p.opacity;
        if (p.shade) {
          const light = brush.createRadialGradient(
            p.x - p.r * 0.35,
            p.y - p.r * 0.35,
            0,
            p.x,
            p.y,
            p.r,
          );
          light.addColorStop(0, p.fill);
          light.addColorStop(1, p.shade);
          brush.fillStyle = light;
          fill = null;
        } else fillWith(p.fill);
        brush.beginPath();
        brush.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        brush.fill();
        brush.globalAlpha = 1;
        break;
      }
      case "halo": {
        const glow = brush.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        glow.addColorStop(0, rgba(p.color, p.alpha));
        // Clear in the same colour, so the fade does not pass through grey.
        glow.addColorStop(1, rgba(p.color, 0));
        brush.fillStyle = glow;
        fill = null;
        brush.beginPath();
        brush.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        brush.fill();
        break;
      }
      case "image": {
        const image = extras.images.get(p.href);
        if (!image) break;
        brush.save();
        brush.transform(...p.matrix);
        brush.drawImage(image, 0, 0, 1, 1);
        brush.restore();
        break;
      }
      case "text": {
        const scale = p.size / FONT_PX;
        // Set before save, so restore keeps them and the next text in the same face skips it.
        const face = `${p.weight} ${FONT_PX}px ${extras.fontFamily}, sans-serif`;
        if (face !== font) brush.font = font = face;
        fillWith(p.fill);
        brush.save();
        brush.transform(...p.matrix);
        brush.transform(scale, 0, 0, scale, 0, 0);
        brush.fillText(p.text, (p.x * FONT_PX) / p.size, (p.y * FONT_PX) / p.size);
        brush.restore();
        break;
      }
      default:
        p satisfies never;
    }
  }
}

/**
 * A face's shading, from `shade` along its bottom edge to `top` along its top edge, or null when
 * the face is seen so nearly edge-on that the two edges meet on screen.
 */
function faceGradient(
  brush: Brush,
  pts: readonly [number, number][],
  shade: string,
  top: string,
): CanvasGradient | null {
  const [a, b, c, d] = pts;
  if (!a || !b || !c || !d) return null;
  const bx = (a[0] + b[0]) / 2;
  const by = (a[1] + b[1]) / 2;
  const tx = (c[0] + d[0]) / 2;
  const ty = (c[1] + d[1]) / 2;
  if (Math.hypot(tx - bx, ty - by) < FLAT_BELOW_PX) return null;
  const gradient = brush.createLinearGradient(bx, by, tx, ty);
  gradient.addColorStop(0, shade);
  gradient.addColorStop(1, top);
  return gradient;
}
