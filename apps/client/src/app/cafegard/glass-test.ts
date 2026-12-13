import { capacity } from "@/modules/home/mini-games/color-sort/constants/capacity";
import type { DisplayColor } from "@/modules/home/mini-games/color-sort/api/dto";
import { paintGlassLiquid } from "@/modules/home/mini-games/color-sort/engine/water-renderer";

export const glassSets = [
  ["classic", "کلاسیک"], ["tea", "کمرباریک"], ["cut", "کریستال تراش‌دار"],
  ["flute", "شیاردار"], ["octagon", "هشت‌ضلعی"], ["mosaic", "کاشی آبی"],
  ["rose", "گل‌سرخ"], ["double", "دوجداره"], ["vintage", "پایه‌دار کلاسیک"], ["hammered", "چکش‌خورده"],
] as const;
export type GlassSet = typeof glassSets[number][0];
export const glassSetPath = (set: GlassSet) => `/assets/cafegard/glass-sets/${set}.png`;

// Interior half-widths relative to the visible sprite, sampled from rim toward the foot.
const interiors: Record<GlassSet, readonly [number, number, number, number]> = {
  classic: [.45,.40,.335,.878], tea: [.43,.28,.402,.91], cut: [.45,.44,.446,.911],
  flute: [.43,.42,.424,.898], octagon: [.45,.38,.31,.89], mosaic: [.44,.40,.344,.793],
  rose: [.44,.38,.29,.885], double: [.41,.39,.286,.86], vintage: [.44,.40,.252,.676],
  hammered: [.44,.38,.336,.866],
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

// Original lip depth and base width, measured as fractions of the sprite.
const profiles: Record<GlassSet, [number, number]> = {
  classic: [.068,.72], cut: [.067,.94], double: [.066,.84], flute: [.045,.94],
  hammered: [.068,.73], mosaic: [.06,.71], octagon: [.083,.65], rose: [.062,.61],
  tea: [.097,.77], vintage: [.052,.71],
};
const transparentArt = new Map<GlassSet, HTMLCanvasElement>();
function clearGlass(set: GlassSet, image: HTMLImageElement) {
  const cached = transparentArt.get(set);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  const h = canvas.height = Math.min(640, image.naturalHeight);
  const w = canvas.width = Math.round(h * image.naturalWidth / image.naturalHeight);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h);
  const data = pixels.data;
  // Suppress broad milky reflections, retaining sharp facets and colored inlays.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
      const chroma = Math.max(r,g,b) - Math.min(r,g,b);
      const detail = Math.max(Math.abs(g - data[i + 1 - 4 * Math.min(x, 2)]!),
        Math.abs(g - data[i + 1 - 4 * w * Math.min(y, 2)]!));
      const clarity = Math.min(1, Math.max(0, (chroma - 26) / 80, (detail - 12) / 85));
      const edge = y / h < profiles[set][0] || y / h > interiors[set][3] - .07;
      data[i + 3] = data[i + 3]! * ((edge ? .025 : .065) + clarity * .77);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  transparentArt.set(set, canvas);
  return canvas;
}

// Measure the volume below a gravity-aligned plane in sprite coordinates.
export function glassGeometry(size: { width: number; height: number }, set: GlassSet, tray = false) {
  const art = getTestGlass(set);
  const scale = Math.min(size.width / art.naturalWidth, size.height / art.naturalHeight);
  const w = art.naturalWidth * scale;
  const h = art.naturalHeight * scale;
  const [rim, waist, foot, bottom] = interiors[set];
  const depth = tray ? .115 : .16;
  const mouth = w * depth / 2;
  // Project the inner floor through the same vertical mapping as the glass artwork.
  const [lip, footWidth] = profiles[set];
  const src = [0, lip, .90, 1] as const;
  const dst = [0, mouth * 2, h - w * footWidth * (depth + .055), h] as const;
  const band = bottom < .90 ? 1 : 2;
  const base = dst[band] + (bottom - src[band]) / (src[band + 1]! - src[band]) *
    (dst[band + 1]! - dst[band]);
  const floorDepth = foot * w * (depth + .025);
  const radius = rim * w;
  const wall = (y: number) => {
    const t = Math.max(0, Math.min(1, (y - mouth) / (base - mouth)));
    const u = 1 - t;
    return w * (u ** 3 * rim + 3 * t * u * waist + t ** 3 * foot);
  };
  const slices = 80;
  const dy = (base - mouth) / slices;
  const widths = Array.from({ length: slices }, (_, i) => wall(mouth + (i + .5) * dy));
  function volume(level: number, slope: number) {
    let area = 0;
    for (let i = 0; i < slices; i++) {
      const r = widths[i]!;
      const depth = mouth + (i + .5) * dy - level;
      // Integrate the partially submerged horizontal strip, including near-flat planes.
      const a = Math.abs(slope) * r;
      const b = dy / 2;
      if (depth >= a + b) area += 2 * r;
      else if (depth > -a - b) {
        const d = Math.abs(depth);
        const tail = d <= Math.abs(a - b) ? .5 - d / (2 * Math.max(a, b))
          : (a + b - d) ** 2 / (8 * a * b);
        area += 2 * r * (depth > 0 ? 1 - tail : tail);
      }
    }
    return area;
  }
  const unit = volume(.13 * h, 0) / capacity;
  function solve(low: number, high: number, excess: (v: number) => number) {
    for (let i = 0; i < 17; i++) {
      const mid = (low + high) / 2;
      if (excess(mid) > 0) low = mid;
      else high = mid;
    }
    return (low + high) / 2;
  }
  const surface = (amount: number, slope = 0) => {
    const reach = radius * Math.abs(slope);
    return solve(mouth - reach, base + reach, y => volume(y, slope) - amount * unit);
  };
  const tip = (amount: number) => solve(0, Math.PI / 2 - .012, angle => {
    const slope = Math.tan(angle);
    return volume(mouth + slope * radius, slope) - amount * unit;
  });
  return { w, h, top: size.height - h, radius, mouth, base, wall, surface, tip, depth, floorDepth, src, dst };
}

// Trace the actual sprite silhouette once, including stems, feet and waists.
const extraTextures = new Map<GlassSet, HTMLCanvasElement>();
function goldenGlass(set: GlassSet, image: HTMLImageElement) {
  const cached = extraTextures.get(set);
  if (cached) return cached;
  const clear = clearGlass(set, image);
  const canvas = document.createElement("canvas");
  const w = canvas.width = clear.width;
  const h = canvas.height = clear.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const outline = new Path2D();
  for (const dir of [1, -1]) {
    for (let i = 0; i < h; i++) {
      const y = dir === 1 ? i : h - 1 - i;
      for (let x = dir === 1 ? 0 : w - 1; x >= 0 && x < w; x += dir) {
        if (pixels[(y * w + x) * 4 + 3]! < 96) continue;
        outline.lineTo(x, y);
        break;
      }
    }
  }
  outline.closePath();
  // Leave room outside the silhouette for the full gold stroke.
  const pad = Math.ceil(w * .04);
  canvas.width = w + pad * 2;
  canvas.height = h + pad * 2;
  ctx.translate(pad, pad);
  ctx.drawImage(clear, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = "#ffda79";
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
  ctx.lineJoin = "round";
  ctx.fillStyle = "#ffa80019";
  ctx.fill(outline);
  ctx.lineWidth = w * .046;
  ctx.strokeStyle = "#ffae25";
  ctx.stroke(outline);
  ctx.lineWidth = w * .021;
  ctx.strokeStyle = "#fff4ad";
  ctx.stroke(outline);
  extraTextures.set(set, canvas);
  return canvas;
}

export function prepareGlassTextures(set: GlassSet) {
  const image = getTestGlass(set);
  if (image.complete && image.naturalWidth) goldenGlass(set, image);
}

export function paintTestGlass(ctx: CanvasRenderingContext2D, size: { width: number; height: number },
  fill: readonly { color: DisplayColor; amount: number }[], set: GlassSet, tilt: number,
  geometry = glassGeometry(size, set), extra = false) {
  const art = getTestGlass(set);
  if (!art.complete || !art.naturalWidth) return false;
  const { w, h, top, radius, mouth, base, wall, surface } = geometry;
  const x = size.width / 2;
  ctx.clearRect(0, 0, size.width, size.height);
  ctx.save();
  ctx.translate(x, top);
  ctx.beginPath();
  for (const sign of [-1, 1]) {
    for (let i = 0; i <= 40; i++) {
      const y = mouth + (base - mouth) * (sign < 0 ? i : 40 - i) / 40;
      ctx.lineTo(sign * wall(y), y);
    }
    // Join the walls along the visible front half of the inner floor.
    if (sign < 0) ctx.ellipse(0, base, wall(base), geometry.floorDepth, 0, Math.PI, 0, true);
  }
  ctx.closePath();
  ctx.clip();
  const slope = Math.tan(tilt);
  paintGlassLiquid(ctx, radius, h + radius * Math.abs(slope), fill, tilt, amount => surface(amount, slope), wall, geometry.depth / 2);
  ctx.restore();
  // Match the projected ellipses to the viewing angle without stretching the entire glass.
  const clear = clearGlass(set, art);
  const texture = extra ? goldenGlass(set, art) : clear;
  const { src, dst } = geometry;
  const pad = (texture.width - clear.width) / 2;
  const bleed = pad * w / clear.width;
  for (let i = 0; i < 3; i++) {
    const above = i === 0 ? pad : 0;
    const below = i === 2 ? pad : 0;
    const band = (src[i+1]! - src[i]!) * clear.height;
    const ratio = (dst[i+1]! - dst[i]!) / band;
    ctx.drawImage(texture, 0, pad + src[i]! * clear.height - above, texture.width,
      band + above + below, x - w / 2 - bleed, top + dst[i]! - above * ratio,
      w + 2 * bleed, (band + above + below) * ratio);
  }
  ctx.save();
  ctx.translate(x, top);
  const windowLight = ctx.createLinearGradient(0, mouth, 0, base);
  windowLight.addColorStop(0, "#e1faff20");
  windowLight.addColorStop(.08, "#e1faffdb");
  windowLight.addColorStop(.62, "#cceeff92");
  windowLight.addColorStop(.94, "#eeffffc0");
  windowLight.addColorStop(1, "#ffffff00");
  ctx.fillStyle = windowLight;
  function reflection(offset: number, breadth: number, opacity: number) {
    ctx.save();
    ctx.globalAlpha *= opacity;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      for (let i = 0; i <= 24; i++) {
        const t = (side < 0 ? i : 24 - i) / 24;
        const y = mouth + t * (base - mouth);
        ctx.lineTo(wall(y) * (offset + side * breadth * (1 - .45 * t)), y);
      }
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  reflection(-.91, .024, .97);
  reflection(-.82, .038, .34);
  reflection(.72, .14, .42);
  reflection(.87, .022, .94);
  ctx.strokeStyle = "#ffe1a88c";
  ctx.lineWidth = Math.max(.65, w * .012);
  ctx.beginPath();
  ctx.ellipse(0, mouth, radius, mouth * .88, 0, .23, 2.92);
  ctx.stroke();
  if (extra) {
    ctx.strokeStyle = "#ffe778";
    ctx.lineWidth = Math.max(1, w * .018);
    ctx.stroke();
    const cy = (mouth + base) / 2;
    const r = Math.min(wall(cy) * .68, w * .21, h * .14);
    ctx.beginPath();
    ctx.moveTo(-r, cy);
    ctx.lineTo(r, cy);
    ctx.moveTo(0, cy - r);
    ctx.lineTo(0, cy + r);
    ctx.lineCap = "round";
    ctx.shadowColor = "#ff9d00";
    ctx.shadowBlur = r * .55;
    ctx.strokeStyle = "#fff7bd";
    ctx.lineWidth = r * .57;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffb320";
    ctx.lineWidth = r * .37;
    ctx.stroke();
  }
  ctx.restore();
  return true;
}
