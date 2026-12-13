import { useId } from "react";
import type { GlassSet } from "./glass-test";

// Shop images use a fixed .86 aspect box, with the artwork bottom aligned.
// Values are visible width, front rim centre and rim thickness in box-width units.
const shopRims: Record<GlassSet, [number, number, number]> = {
  classic: [96, 15, 4], tea: [80, 12, 4], cut: [99, 14, 4],
  double: [100, 15, 4], flute: [94, 14, 4], hammered: [98, 17, 5],
  mosaic: [97, 16, 5], octagon: [94, 16, 5], rose: [94, 15, 5], vintage: [85, 12, 4],
};

export function RimFruit({ src, preview, cluster }: { src: string; preview?: GlassSet; cluster?: boolean }) {
  const id = useId();
  const [width, rim, thickness] = preview ? shopRims[preview] : [100, 14.5, 2.4];
  const size = width * .68;
  const cut = 50 - width * .31;
  const y = rim - 1.6;
  const lime = src.endsWith("/lime.webp");
  const notch = cluster ? 3 : 5;
  // The cut travels with the fruit. The front rim stays fixed during the drop.
  const face = `M${cut + 2} ${y} Q32 ${rim} 50 ${rim} H100 V100 H${cut + 2}Z`;
  return <svg className="rim-fruit" viewBox="0 -50 100 100" aria-hidden="true">
    <defs>
      <mask id={id} maskUnits="userSpaceOnUse" x="-50" y="-100" width="200" height="200">
        <rect x="-50" y="-100" width="200" height="200" fill="white" />
        <path d={face} transform={`translate(0 ${-thickness / 2})`} fill="black" />
        <path d={face} transform={`translate(0 ${thickness / 2})`} fill="#aaa" />
      </mask>
      <clipPath id={id + "-cut"}>
        <path d={`M-50 -60H50V60H${notch * 2}L0 -4L${-notch * 2} 60H-50Z`} />
      </clipPath>
    </defs>
    <g mask={`url(#${id})`}>
      <g transform={`translate(${cut} ${y}) scale(${size / 100})`}>
        <g className="cafe-fruit" clipPath={`url(#${id}-cut)`}>
          <image href={src} x="-50" y={cluster ? -65 : lime ? -61 : -52} width="100" height="100"
            transform={`rotate(${cluster ? 0 : lime ? 12 : 22})`} />
        </g>
      </g>
    </g>
  </svg>;
}
