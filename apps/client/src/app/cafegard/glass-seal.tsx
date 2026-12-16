import { useLayoutEffect, useRef } from "react";
import { getTestGlass, glassGeometry, type GlassSet } from "./glass-test";
import cloth from "../../lab/art/cloth.webp";
import ice from "../../lab/art/ice.webp";
import cracked from "../../lab/art/ice-crack.webp";
import broken from "../../lab/art/ice-break.webp";

// Measure the opaque span of each row, ignoring shadows and transparent padding.
function widths(image: HTMLImageElement, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  return Array.from({ length: height }, (_, y) => {
    let l = 0, r = width - 1;
    const visible = (x: number) => pixels[4 * (y * width + x) + 3]! > 75;
    while (l < r && !visible(l)) l++;
    while (r > l && !visible(r)) r--;
    return r - l + 1;
  });
}

function smooth(rows: number[], y: number, radius: number) {
  let total = 0;
  for (let i = -radius; i <= radius; i++)
    total += rows[Math.max(0, Math.min(rows.length - 1, y + i))]!;
  return total / (2 * radius + 1);
}

function fit(canvas: HTMLCanvasElement, set: GlassSet, texture: HTMLImageElement, fabric: boolean) {
  const box = canvas.parentElement!;
  if (!box.clientHeight || !box.clientWidth) return;
  const height = 480;
  const width = Math.round(height * box.clientWidth / box.clientHeight);
  const { w, h, top, src, dst } = glassGeometry({ width, height }, set);
  const glass = widths(getTestGlass(set), Math.round(w), height);
  const sw = texture.naturalWidth;
  const rows = widths(texture, sw, texture.naturalHeight);
  canvas.width = Math.round(width * 1.4);
  canvas.height = Math.round(height * 1.1);
  const ctx = canvas.getContext("2d")!;
  const pad = Math.round(h * .023);
  const length = Math.round(h) + 2 * pad;
  for (let i = 0; i < length; i++) {
    // Invert the same lip/body/base projection used to paint the glass.
    const y = Math.min(h * .955, Math.max(h * .045, i - pad));
    const k = y < dst[1] ? 0 : y < dst[2] ? 1 : 2;
    const t = (y - dst[k]!) / (dst[k + 1]! - dst[k]!);
    const row = Math.round(height * (src[k]! + t * (src[k + 1]! - src[k]!)));
    const u = i / length;
    let span = smooth(glass, row, fabric ? 12 : 4);
    if (fabric) span = Math.max(span, w * .32) + w * (.09 + .14 * u ** 4);
    else span += w * .075;
    // Keep the rounded crown and scalloped hem intact.
    const sy = u * rows.length;
    const sample = Math.round(Math.max(.075, Math.min(.9, u)) * rows.length);
    const size = span * sw / smooth(rows, sample, 6);
    ctx.drawImage(texture, 0, sy, sw, rows.length / length,
      (canvas.width - size) / 2, Math.round(top) + 24 - pad + i, size, 1);
  }
}

export function GlassSeal({ set, seal, turn = 0, releasing = false }: {
  set: GlassSet; seal: string; turn?: number; releasing?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fabric = seal === "پارچه";
  const url = fabric ? cloth : turn === 1 ? cracked : turn === 2 ? broken : ice;
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const texture = new Image();
    texture.src = url;
    const observer = new ResizeObserver(() => fit(canvas, set, texture, fabric));
    let cancelled = false;
    Promise.all([texture.decode(), getTestGlass(set).decode()]).then(() => {
      if (cancelled) return;
      canvas.style.backgroundImage = "";
      observer.observe(canvas.parentElement!);
    }).catch(() => { if (!cancelled) canvas.style.backgroundImage = 'url("' + url + '")'; });
    return () => { cancelled = true; observer.disconnect(); };
  }, [set, url, fabric, releasing, seal]);
  const props = { "data-turn": releasing ? undefined : turn, className: "stage-seal" + (releasing ? " stage-unseal" : ""), "data-seal": seal };
  return fabric || (seal === "یخ" && !releasing)
    ? <canvas {...props} ref={ref} aria-hidden="true" />
    : <span {...props} aria-hidden="true" />;
}
