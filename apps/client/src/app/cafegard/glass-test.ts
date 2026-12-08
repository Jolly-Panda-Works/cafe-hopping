import { capacity } from "@/modules/home/mini-games/color-sort/constants/capacity";
import type { Color } from "@/modules/home/mini-games/color-sort/api/dto";
import { glassLiquidColor, glassLiquidSurface } from "@/modules/home/mini-games/color-sort/engine/water-renderer";

export const glassSets = [
  ["classic", "کلاسیک"], ["tea", "کمرباریک"], ["cut", "کریستال تراش‌دار"],
  ["flute", "شیاردار"], ["octagon", "هشت‌ضلعی"], ["mosaic", "کاشی آبی"],
  ["rose", "گل‌سرخ"], ["double", "دوجداره"], ["vintage", "پایه‌دار کلاسیک"], ["hammered", "چکش‌خورده"],
] as const;
export type GlassSet = typeof glassSets[number][0];
export const glassSetPath = (set: GlassSet) => `/assets/cafegard/glass-sets/${set}.png`;

// Interior half-widths relative to the visible sprite, sampled from rim toward the foot.
const interiors: Record<GlassSet, readonly [number, number, number, number]> = {
  classic: [.45,.40,.35,.96], tea: [.43,.28,.36,.95], cut: [.45,.44,.43,.96],
  flute: [.43,.42,.41,.96], octagon: [.45,.38,.31,.95], mosaic: [.44,.40,.34,.86],
  rose: [.44,.38,.32,.95], double: [.41,.39,.34,.92], vintage: [.44,.40,.28,.72],
  hammered: [.44,.38,.33,.95],
};
const images = new Map<GlassSet, HTMLImageElement>();
export function getTestGlass(set: GlassSet) {
  let image = images.get(set);
  if (!image) {
    image = new Image();
    image.src = glassSetPath(set);
    images.set(set, image);
  }
  return image;
}

export function testGlassSurface(size: { width: number; height: number }, amount: number, set?: GlassSet) {
  if (!set) return glassLiquidSurface(size, amount);
  const art = getTestGlass(set);
  if (!art.naturalWidth) return glassLiquidSurface(size, amount);
  const h = Math.min(size.height, size.width * art.naturalHeight / art.naturalWidth);
  return size.height - h + liquidSurface(h, amount, set);
}

function liquidSurface(height: number, amount: number, set: GlassSet) {
  const bottom = interiors[set][3];
  return height * (bottom - (bottom - .13) * amount / capacity);
}

export function paintTestGlass(ctx: CanvasRenderingContext2D, size: { width: number; height: number },
  fill: readonly { color: Color; amount: number }[], set: GlassSet, tilt: number) {
  const { width, height } = size;
  const art = getTestGlass(set);
  if (!art.complete || !art.naturalWidth) return false;
  const scale = Math.min(width / art.naturalWidth, height / art.naturalHeight);
  const w = art.naturalWidth * scale;
  const h = art.naturalHeight * scale;
  const left = (width - w) / 2;
  const top = height - h;
  const x = width / 2;
  const [rim, waist, foot, bottom] = interiors[set];
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - w * rim, top + h * .09);
  ctx.bezierCurveTo(x - w * waist, top + h * .43, x - w * waist, top + h * .58, x - w * foot, top + h * bottom);
  ctx.lineTo(x + w * foot, top + h * bottom);
  ctx.bezierCurveTo(x + w * waist, top + h * .58, x + w * waist, top + h * .43, x + w * rim, top + h * .09);
  ctx.closePath();
  ctx.clip();
  const slope = -Math.tan(tilt) * width / 2;
  let amount = 0;
  for (const layer of fill) {
    if (layer.amount <= 0) continue;
    const from = top + liquidSurface(h, amount, set);
    amount += layer.amount;
    const to = top + liquidSurface(h, amount, set);
    ctx.fillStyle = glassLiquidColor(layer.color);
    ctx.beginPath();
    ctx.moveTo(0, from - slope);
    ctx.lineTo(width, from + slope);
    ctx.lineTo(width, to + slope);
    ctx.lineTo(0, to - slope);
    ctx.fill();
  }
  ctx.restore();
  ctx.drawImage(art, left, top, w, h);
  return true;
}
