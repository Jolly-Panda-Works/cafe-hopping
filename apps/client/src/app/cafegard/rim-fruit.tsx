import { useId } from "react";
import type { GlassSet } from "./glass-test";

// Shop images use a fixed .86 aspect box, with the artwork bottom aligned.
// Values are visible width, front rim centre and rim thickness in box-width units.
const shopRims: Record<GlassSet, [number, number, number]> = {
  classic: [96, 15, 4], tea: [80, 12, 4], cut: [99, 14, 4],
  double: [100, 15, 4], flute: [94, 14, 4], hammered: [98, 17, 5],
  mosaic: [97, 16, 5], octagon: [94, 16, 5], rose: [94, 15, 5], vintage: [85, 12, 4],
};

function GlassMouth({ preview, children }: { preview?: GlassSet; children: React.ReactNode }) {
  const id = useId();
  const [width, rim, thickness] = preview ? shopRims[preview] : [100, 14.5, 2.4];
  const left = (100 - width) / 2 + 1.5;
  const side = rim * .53;
  const surface = preview ? (preview === "vintage" ? 27 : rim >= 16 ? 36 : 32) : 24;
  // Reveal the original glass through the garnish, keeping the mask fixed during the drop.
  const front = `M${left} ${side} C${left} ${rim * 1.15} ${100-left} ${rim * 1.15} ${100-left} ${side}`;
  const face = front + ` L${96-left} 70 H${left+4}Z`;
  return <svg className="rim-fruit" viewBox="0 -50 100 100" aria-hidden="true">
    <defs>
      <linearGradient id={id + "-depth"} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={surface-1} y2={surface+9}>
        <stop stopOpacity="0" />
        <stop offset=".2" stopOpacity=".7" />
        <stop offset="1" />
      </linearGradient>
      <mask id={id} maskUnits="userSpaceOnUse" x="-50" y="-160" width="200" height="240">
        <rect x="-50" y="-160" width="200" height="240" fill="white" />
        <path d={face} fill="#ccc" />
        <path d={face} fill={`url(#${id}-depth)`} />
        <path d={front} stroke="black" strokeWidth={thickness} fill="none" />
        <path d={`M${left} ${side}l3 45`} stroke="black" strokeWidth="2" />
      </mask>
    </defs>
    <g mask={`url(#${id})`}>{children}</g>
  </svg>;
}

export function RimFruit({ src, preview, cluster }: { src: string; preview?: GlassSet; cluster?: boolean }) {
  const [width, rim] = preview ? shopRims[preview] : [100, 14.5];
  const size = width * .59;
  const lime = src.endsWith("/lime.webp");
  return <GlassMouth preview={preview}>
    <g transform={`translate(${50-width*.4} ${rim*.53}) rotate(${cluster ? 0 : lime ? 12 : 22})`}>
      <image className="cafe-fruit" href={src} x={-size*.5} y={-size*(cluster ? .61 : lime ? .57 : .49)} width={size} height={size} />
    </g>
  </GlassMouth>;
}

export function DrinkDecor({ src, preview }: { src: string; preview?: GlassSet }) {
  const size = preview ? 102 : 86;
  return <GlassMouth preview={preview}>
    <image className="cup-decor" href={src} x={65-size/2} y={preview ? -54 : -44} width={size} height={size} />
  </GlassMouth>;
}
