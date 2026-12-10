import { LOGO_CELLS } from "./logo-cells";

/** The header's mark: the six cells of logo-cells.ts as a tiny grid. */

export function LogoMark() {
  return (
    <span aria-hidden className="grid grid-cols-3 gap-[2px]">
      {LOGO_CELLS.map((color, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed six-cell mark
        <span key={i} className="size-[6px] rounded-[1.5px]" style={{ background: color }} />
      ))}
    </span>
  );
}
