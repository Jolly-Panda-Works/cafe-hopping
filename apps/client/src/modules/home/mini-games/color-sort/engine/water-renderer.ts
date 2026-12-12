import { capacity } from "../constants/capacity";
import { glassLiftHeight, sampleColorReveal, sampleFullGlassHop, sampleGlassRun, sampleWaterTransfer } from "./water-motion";

import type { Color, DisplayColor, Visibility } from "../api/dto";
import type { GlassBox, GlassEntrance, GlassExit, GlassPose, WaterSample, WaterTransfer } from "./water-motion";

type LayerColor = Color | "hidden";
interface Layer { color: LayerColor; amount: number; clarity?: number }
interface Edge { left: number; right: number; y: number; depth: number; wave: number; phase: number; free: boolean }
interface PaintOptions {
  selectedAt: number;
  visibility: Visibility;
  served: { index: number; start: number; duration: number } | null;
  fullGlass: { index: number; start: number } | null;
  entrance: GlassEntrance | null;
  departure: GlassExit | null;
  removedGlasses: ReadonlySet<number>;
  reveals: ReadonlyMap<number, number>;
}

let tubeArt: HTMLImageElement | undefined;

export function getTubeArt(): HTMLImageElement {
  if (!tubeArt) {
    tubeArt = new Image();
    tubeArt.src = "/assets/home/color-sort/sharbat-glass.png";
  }
  return tubeArt;
}

const colors: Record<LayerColor, [string, string, string]> = {
  apple: ["#ff7752", "#d52324", "#760b20"],
  pear: ["#ffec78", "#efb92a", "#945008"],
  grapes: ["#da80fa", "#9025ba", "#410b63"],
  lime: ["#c6ed65", "#65b321", "#214b12"],
  orange: ["#ffc456", "#f16e19", "#962b0d"],
  blue: ["#8cd4ff", "#267fda", "#133d89"],
  hidden: ["#6e7497", "#3b4569", "#252640"],
};

const clamp = (value: number) => Math.max(0, Math.min(value, 1));
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
const taper = .20;
const liquidHead = .105;
const liquidBase = .906;

function vessel(context: CanvasRenderingContext2D, width: number, height: number) {
  const half = width / 2;
  const foot = half * (1 - taper);
  const bend = width * .14;
  context.beginPath();
  context.moveTo(-half, 0);
  context.bezierCurveTo(-half * .88, height * .32, -foot, height * .72, -foot, height - bend);
  context.quadraticCurveTo(-foot, height, -foot * .63, height);
  context.lineTo(foot * .63, height);
  context.quadraticCurveTo(foot, height, foot, height - bend);
  context.bezierCurveTo(foot, height * .72, half * .88, height * .32, half, 0);
}

function surface(width: number, height: number, amount: number, slope: number) {
  const head = height * liquidHead;
  const base = height * liquidBase;
  const span = base - head;
  const fraction = clamp(amount / capacity);
  if (slope === 0) {
    const emptyArea = (1 - fraction) * (1 - taper / 2);
    return head + span * (1 - Math.sqrt(1 - 2 * taper * emptyArea)) / taper;
  }

  // Integrate tapered columns to find the horizontal cut containing the current volume.
  const edge = width * Math.abs(slope) / 2;
  let low = head - edge;
  let high = base + edge;
  for (let step = 0; step < 11; step++) {
    const level = (low + high) / 2;
    let filled = 0;
    let total = 0;
    for (let sample = 0; sample < 16; sample++) {
      const position = (sample + .5) / 16 - .5;
      const column = span * clamp((1 - 2 * Math.abs(position)) / taper);
      const x = width * position;
      filled += column * clamp((head + column - level + slope * x) / column);
      total += column;
    }
    if (filled / total > fraction) low = level;
    else high = level;
  }
  return (low + high) / 2;
}

function contactRange(half: number, height: number, y: number, slope: number,
  wallAt = (localY: number) => half * (1 - taper * localY / height),
) {
  // Find where this fluid plane meets the tapered interior walls.
  const leftWall = -half;
  const rightWall = half;
  let first = rightWall;
  let last = leftWall;
  for (let step = 0; step <= 28; step++) {
    const x = mix(leftWall, rightWall, step / 28);
    const localY = y - slope * x;
    if (localY < 0 || localY > height) continue;
    const wall = wallAt(localY);
    if (Math.abs(x) <= wall) {
      first = Math.min(first, x);
      last = Math.max(last, x);
    }
  }
  return first < last ? { left: first, right: last } : { left: 0, right: 0 };
}

function traceSurface(context: CanvasRenderingContext2D, half: number, edge: Edge, side: number, reverse = false, start = false) {
  for (let step = 0; step <= 20; step++) {
    const t = (reverse ? 20 - step : step) / 20;
    const x = (2 * t - 1) * half;
    const span = edge.right - edge.left;
    const offset = span ? 2 * clamp((x - edge.left) / span) - 1 : 1;
    const middle = Math.sqrt(Math.max(0, 1 - offset * offset));
    const ripple = middle * Math.sin(edge.phase + offset * 3.5) * edge.wave;
    const y = edge.y + side * edge.depth * middle + ripple;
    if (start && step === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
}

function layerPalette(color: LayerColor, clarity: number): [string, string, string] {
  if (clarity === 1 || color === "hidden") return colors[color];
  if (clarity === 0) return colors.hidden;
  function blend(tone: string, index: number) {
    const cloudy = colors.hidden[index]!;
    const channels = [1, 3, 5].map(offset => Math.round(mix(
      Number.parseInt(cloudy.slice(offset, offset + 2), 16),
      Number.parseInt(tone.slice(offset, offset + 2), 16),
      clarity,
    )).toString(16).padStart(2, "0"));
    return `#${channels.join("")}`;
  }
  const [light, body, dark] = colors[color];
  return [blend(light, 0), blend(body, 1), blend(dark, 2)];
}

function drawLiquidBand(context: CanvasRenderingContext2D, half: number, height: number, top: Edge, bottom: Edge | undefined, { color, clarity }: { color: LayerColor; clarity: number }) {
  const [light, body, dark] = layerPalette(color, clarity);
  const base = context.createLinearGradient(-half, 0, half, 0);
  base.addColorStop(0, dark);
  base.addColorStop(.13, body);
  base.addColorStop(.34, body);
  base.addColorStop(.68, body);
  base.addColorStop(.91, body);
  base.addColorStop(1, dark);

  context.save();
  context.beginPath();
  traceSurface(context, half, top, top.free ? -1 : 1, false, true);
  if (bottom) {
    traceSurface(context, half, { ...bottom, y: bottom.y + .45 }, 1, true);
  } else {
    context.lineTo(half, height * 2);
    context.lineTo(-half, height * 2);
  }
  context.closePath();
  context.clip();

  context.save();
  context.globalAlpha *= color === "hidden" ? 1 : .63;
  context.fillStyle = base;
  context.fillRect(-half, -height, half * 2, height * 3);
  context.restore();

  if (color !== "hidden") {
    // Transmitted light concentrates along the lower edge of each layer.
    const depth = context.createLinearGradient(0, top.y, 0, bottom?.y ?? height * .92);
    depth.addColorStop(0, dark + "38");
    depth.addColorStop(.33, body + "20");
    depth.addColorStop(.85, light + "45");
    depth.addColorStop(1, light + "54");
    context.fillStyle = depth;
    context.fillRect(-half, -height, half * 2, height * 3);
  }

  if (!top.free) {
    context.beginPath();
    traceSurface(context, half, { ...top, y: top.y + .45 }, 1, false, true);
    context.lineWidth = Math.max(.55, half * .035);
    context.strokeStyle = `${light}45`;
    context.stroke();
    context.restore();
    return;
  }

  const shine = context.createLinearGradient(-half, 0, half, 0);
  shine.addColorStop(0, body);
  shine.addColorStop(.29, light);
  shine.addColorStop(.77, body);
  shine.addColorStop(1, dark);

  context.beginPath();
  traceSurface(context, half, top, -1, false, true);
  traceSurface(context, half, top, 1, true);
  context.closePath();
  context.save();
  context.globalAlpha *= .46;
  context.fillStyle = shine;
  context.fill();
  context.restore();

  const rim = context.createLinearGradient(-half, 0, half, 0);
  rim.addColorStop(0, `${light}10`);
  rim.addColorStop(.12, "#d5faffec");
  rim.addColorStop(.24, "#e7ffff80");
  rim.addColorStop(.58, `${light}58`);
  rim.addColorStop(1, "#ffffff08");
  rim.addColorStop(.78, "#eaffff46");
  rim.addColorStop(.88, "#edfffffa");
  rim.addColorStop(.92, "#edffff60");
  context.beginPath();
  traceSurface(context, half, top, -1, false, true);
  context.strokeStyle = rim;
  context.lineWidth = Math.max(.5, half * .025);
  context.stroke();
  context.beginPath();
  traceSurface(context, half, top, 1, false, true);
  context.strokeStyle = rim;
  context.lineWidth = Math.max(.75, half * .04);
  context.stroke();
  context.restore();
}

function drawLiquidLayers(context: CanvasRenderingContext2D, half: number, h: number, layers: readonly Layer[],
  liquidAngle: number, wave: number, phase: number, surfaceAt: (level: number) => number,
  contactAt: (y: number) => { left: number; right: number }, view = .096,
) {
  const groups: { color: LayerColor; clarity: number; level: number }[] = [];
  let level = 0;
  for (const layer of layers) {
    if (layer.amount <= .001) continue;
    level += layer.amount;
    const previous = groups.at(-1);
    if (previous?.color === layer.color) previous.level = level;
    else groups.push({ color: layer.color, clarity: layer.clarity ?? 1, level });
  }
  if (groups.length === 0) return;

  const heights = groups.map(group => surfaceAt(group.level));
  const baseHeight = surfaceAt(0);
  const edges = heights.map((y, index) => {
    const free = index === heights.length - 1;
    const roomBelow = (heights[index - 1] ?? baseHeight) - y;
    const roomAbove = y - (heights[index + 1] ?? -Infinity);
    const room = Math.max(0, Math.min(roomBelow, roomAbove));
    const contact = contactAt(y);
    const spread = contact.right - contact.left;
    const viewDepth = spread * view * (free ? 1 : 5 / 6);
    return {
      ...contact,
      y,
      free,
      depth: Math.min(viewDepth / Math.cos(liquidAngle), room * .31),
      phase,
      wave: Math.min(free ? wave : wave * .16, room * .37),
    };
  });

  for (let index = groups.length - 1; index >= 0; index--) {
    drawLiquidBand(context, half, h, edges[index]!, edges[index - 1], groups[index]!);
  }

  return edges.at(-1);
}

// The caller sets the vessel clip and places the origin on its center line.
export function paintGlassLiquid(context: CanvasRenderingContext2D, half: number, height: number,
  layers: readonly Layer[], angle: number, surfaceAt: (level: number) => number,
  wallAt: (y: number) => number, view = .096,
) {
  const slope = Math.tan(angle);
  context.save();
  context.transform(1, -slope, 0, 1, 0, 0);
  drawLiquidLayers(context, half, height, layers, angle, 0, 0, surfaceAt,
    y => contactRange(half, height, y, slope, wallAt), view,
  );
  context.restore();
}

function drawLiquid(context: CanvasRenderingContext2D, w: number, h: number, layers: readonly Layer[], liquidAngle: number, wave: number, phase: number) {
  const width = w * .953;
  const half = width / 2;
  const slope = Math.tan(liquidAngle);
  context.save();
  const shoulder = h * .025;
  const cavityHeight = h * liquidBase - shoulder;
  context.translate(0, shoulder);
  vessel(context, width, cavityHeight);
  context.clip();
  // Shear the liquid surfaces under the glass mask so their depth and ripples follow gravity.
  context.transform(1, -slope, 0, 1, 0, 0);
  const top = drawLiquidLayers(context, half, h, layers, liquidAngle, wave, phase,
    level => surface(width, h, level, slope) - shoulder,
    y => contactRange(half, cavityHeight, y, slope),
  );
  if (top && hasTubeArt()) {
    context.beginPath();
    traceSurface(context, half, top, -1, false, true);
    context.lineTo(half, h * 2);
    context.lineTo(-half, h * 2);
    context.closePath();
    context.clip();
    context.transform(1, slope, 0, 1, 0, 0);
    context.translate(0, -shoulder);
    context.globalCompositeOperation = "screen";
    context.globalAlpha = .68;
    drawGlassArtPart(context, w, h, "body");
  }
  context.restore();
}

function layers(tube: readonly DisplayColor[]) {
  return tube.map(color => ({ color, amount: 1 }));
}

function visibleLayers(fill: Layer[], visibility: Visibility, clarity = 1): Layer[] {
  if (visibility === "simple") return fill;

  const topIndex = fill.findLastIndex(layer => layer.amount > .001);
  const top = fill[topIndex];
  if (!top) return [];
  if (visibility === "model-1") {
    return fill.map((layer, index) => index === topIndex ? { ...layer, clarity } : layer);
  }
  const total = fill.reduce((sum, layer) => sum + layer.amount, 0);
  let exposed = 0;
  for (let index = fill.lastIndexOf(top); index >= 0 && fill[index]?.color === top.color; index--) {
    exposed += fill[index]!.amount;
  }
  const visible = Math.min(1, exposed);
  return [{ color: "hidden", amount: total - visible }, { color: top.color, amount: visible, clarity }];
}

function hasTubeArt() {
  const art = getTubeArt();
  return art.complete && art.naturalWidth > 0;
}

function drawVolumeMarks(context: CanvasRenderingContext2D, w: number, h: number) {
  context.beginPath();
  for (let count = 1; count < capacity; count++) {
    const y = surface(w, h, count, 0);
    const wall = w * .5 * (1 - y / h * taper);
    context.moveTo(wall * .78, y);
    context.lineTo(wall * .94, y);
  }
  context.lineCap = "round";
  context.lineWidth = Math.max(.85, w * .021);
  context.strokeStyle = "#fff3c9b8";
  context.shadowColor = "#002832b0";
  context.shadowBlur = 1.5;
  context.stroke();
}

function drawGlassArtPart(context: CanvasRenderingContext2D, w: number, h: number, part: string) {
  const crown = w * .109;
  const width = w * 1.02;
  const height = h + crown;
  const left = -width / 2;
  const artY = (fraction: number) => height * fraction - crown;
  const collarEnd = artY(.107);

  context.save();
  context.beginPath();
  if (part === "body") {
    context.rect(left, collarEnd - .4, width, h - collarEnd + .4);
  } else {
    // Divide the bitmap at the near edge of the opening so a pour can pass between the two halves.
    const clipEnd = part === "front" ? collarEnd : -crown;
    context.moveTo(left, artY(.047));
    context.bezierCurveTo(left + width * .18, artY(.094),
      left + width * .82, artY(.094), -left, artY(.046));
    context.lineTo(-left, clipEnd);
    context.lineTo(left, clipEnd);
    context.closePath();
  }
  context.clip();
  context.drawImage(getTubeArt(), left, -crown, width, height);
  context.restore();
}

function drawTube(context: CanvasRenderingContext2D, box: GlassPose, tube: Layer[], { angle = 0, liquidTilt = 0, wave = 0, phase = 0 } = {}) {
  const { x, y, w, h } = box;
  context.save();
  context.translate(x, y);
  context.rotate(angle);

  const glass = context.createLinearGradient(-w / 2, 0, w / 2, 0);
  glass.addColorStop(0, "#fff4d63b");
  glass.addColorStop(.18, "#ffead115");
  glass.addColorStop(.42, "#68a7bf04");
  glass.addColorStop(.76, "#9dcbff12");
  glass.addColorStop(1, "#bce9ff3a");
  vessel(context, w, h);
  context.fillStyle = glass;
  context.fill();

  const artLoaded = hasTubeArt();
  if (artLoaded) {
    drawGlassArtPart(context, w, h, "body");
    drawGlassArtPart(context, w, h, "back");
  }
  drawLiquid(context, w, h, tube, angle + liquidTilt, wave, phase);
  if (!artLoaded) drawFallbackGlass(context, w, h);
  drawVolumeMarks(context, w, h);
  context.restore();
}

function drawFallbackGlass(context: CanvasRenderingContext2D, w: number, h: number) {
  const edge = context.createLinearGradient(-w / 2, 0, w / 2, 0);
  edge.addColorStop(0, "#e2f7ffe6");
  edge.addColorStop(.35, "#688bbba8");
  edge.addColorStop(.65, "#9fd2e0bf");
  edge.addColorStop(1, "#e8fbfff2");
  vessel(context, w, h);
  context.strokeStyle = edge;
  context.lineWidth = Math.max(1.6, w * .038);
  context.stroke();

  context.beginPath();
  context.moveTo(-w * .35, h * .11);
  context.lineTo(-w * .35, h * .37);
  context.moveTo(-w * .35, h * .45);
  context.lineTo(-w * .35, h * .51);
  context.strokeStyle = "#f2ffffb0";
  context.lineCap = "round";
  context.lineWidth = Math.max(1, w * .052);
  context.stroke();

  context.beginPath();
  context.ellipse(0, 0, w * .52, w * .116, 0, 0, Math.PI * 2);
  context.fillStyle = "#352e56";
  context.fill();
  context.beginPath();
  context.ellipse(0, 0, w * .52, w * .116, 0, Math.PI, Math.PI * 2);
  context.strokeStyle = "#dff7ffee";
  context.lineWidth = Math.max(2, w * .049);
  context.stroke();
}

function drawMouthFront(context: CanvasRenderingContext2D, { x, y, w, h }: GlassBox, angle = 0) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  if (hasTubeArt()) {
    drawGlassArtPart(context, w, h, "front");
  } else {
    context.beginPath();
    context.ellipse(0, 0, w * .52, w * .116, 0, 0, Math.PI);
    context.strokeStyle = "#dff7ffee";
    context.lineWidth = Math.max(2, w * .049);
    context.stroke();
  }
  context.restore();
}

function singleGlassBox({ width, height }: { width: number; height: number }): GlassBox {
  const w = (width - 2) / 1.02;
  const y = w * .109 + 1;
  return { x: width / 2, y, w, h: height - y - 1, lift: 0, shake: 0 };
}

export function glassLiquidSurface(size: { width: number; height: number }, amount: number) {
  const { y, w, h } = singleGlassBox(size);
  return y + surface(w, h, amount, 0);
}

export function glassLiquidColor(color: Color) {
  return colors[color][1];
}

export function paintSingleGlass(
  context: CanvasRenderingContext2D, size: { width: number; height: number }, fill: Layer[], liquidTilt = 0,
) {
  const box = singleGlassBox(size);
  context.clearRect(0, 0, size.width, size.height);
  if (box.w <= 0 || box.h <= 0) return;
  drawTube(context, box, fill, { liquidTilt });
  drawMouthFront(context, box);
}

function drawContactShadow(context: CanvasRenderingContext2D, { x, y, w, h }: GlassBox, opacity: number) {
  context.save();
  context.translate(x + w * .27, y + h + w * .022);
  context.rotate(.12);
  context.scale(w * .77, w * .14);
  const shadow = context.createRadialGradient(-.26, -.12, .07, 0, 0, 1);
  shadow.addColorStop(0, "#36180bb0");
  shadow.addColorStop(.58, "#57280e63");
  shadow.addColorStop(1, "#57280e00");
  context.globalAlpha = opacity;
  context.fillStyle = shadow;
  context.fillRect(-1, -1, 2, 2);
  context.restore();
}

function drawRunStreak(context: CanvasRenderingContext2D, { footX = 0, ground = 0, w, speed = 0 }: GlassPose) {
  if (speed < .45) return;
  context.save();
  context.strokeStyle = "#ffedb9";
  context.lineCap = "round";
  context.lineWidth = Math.max(1, w * .017);
  context.globalAlpha = (speed - .45) * .54;
  context.beginPath();
  context.moveTo(footX - w * 1.06, ground - w * .09);
  context.lineTo(footX - w * .51, ground - w * .09);
  context.moveTo(footX - w * .87, ground - w * .18);
  context.lineTo(footX - w * .60, ground - w * .18);
  context.stroke();
  context.restore();
}

function drawServingGlint(context: CanvasRenderingContext2D, box: GlassPose, progress: number) {
  if (progress < 0 || progress >= 1) return;
  const angle = Math.PI * mix(.91, .09, progress);
  const x = box.x + Math.cos(angle) * box.w * .49;
  const y = box.y + Math.sin(angle) * box.w * .11;
  const radius = Math.max(2, box.w * .12);
  const glow = context.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, "#fffdf1");
  glow.addColorStop(.22, "#fff0a7e8");
  glow.addColorStop(1, "#ffd26d00");
  context.save();
  context.globalAlpha = Math.sin(progress * Math.PI);
  context.fillStyle = glow;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  context.restore();
}

function drawPourLip(context: CanvasRenderingContext2D, sample: WaterSample, color: Color) {
  const { pose, angle, direction, strength, tail } = sample;
  const x = direction * pose.w * .428;
  const [light, main] = colors[color];
  context.save();
  context.translate(pose.x, pose.y);
  context.rotate(angle);
  const tint = context.createLinearGradient(0, 0, 0, pose.h * .40);
  tint.addColorStop(0, light);
  tint.addColorStop(.29, `${main}af`);
  tint.addColorStop(1, `${main}00`);
  context.globalAlpha = strength * (1 - tail) * .75;
  context.lineWidth = Math.max(1.2, pose.w * .047);
  context.strokeStyle = tint;
  context.beginPath();
  context.moveTo(x, 0);
  context.quadraticCurveTo(x * .96, pose.h * .21, x * .87, pose.h * .40);
  context.stroke();
  context.restore();
}

function drawStream(context: CanvasRenderingContext2D, end: { x: number; y: number }, w: number, color: Color, sample: WaterSample, phase: number) {
  const { lip: start, head, tail, strength, impact } = sample;
  const [light, main, dark] = colors[color];
  context.save();
  context.lineCap = "round";
  const gradient = context.createLinearGradient(start.x, start.y, end.x, end.y);
  gradient.addColorStop(0, main);
  gradient.addColorStop(.35, light);
  gradient.addColorStop(.72, main);
  gradient.addColorStop(1, dark);
  const line = strength * w * .079;
  context.beginPath();
  for (let point = 0; point <= 15; point++) {
    const time = mix(tail, head, point / 15);
    const x = mix(start.x, end.x, 1 - (1 - time) ** 2);
    const y = mix(start.y, end.y, time ** 1.53);
    if (point === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.strokeStyle = gradient;
  context.lineWidth = Math.max(.8, line);
  context.stroke();
  context.globalAlpha = .75;
  context.strokeStyle = light;
  context.lineWidth = Math.max(.6, line * .26);
  context.stroke();

  for (let index = 0; index < 6; index++) {
    const age = (phase * .58 + index / 6) % 1;
    const side = index % 2 ? 1 : -1;
    const x = end.x + side * age * w * .36;
    const y = end.y - Math.sin(age * Math.PI) * w * (.085 + index * .012);
    context.globalAlpha = (1 - age) * impact * .75;
    context.beginPath();
    context.ellipse(x, y, w * .032 * (1 - age) + .6, w * .039 * (1 - age) + .6, 0, 0, Math.PI * 2);
    context.fillStyle = light;
    context.fill();
  }
  context.restore();
}

export function paintWater(context: CanvasRenderingContext2D, size: { width: number; height: number }, boxes: GlassBox[], tubes: DisplayColor[][], selected: number | null, transfer: WaterTransfer | null, now: number, {
  selectedAt, visibility, served, fullGlass, entrance, departure, removedGlasses, reveals,
}: PaintOptions): void {
  context.clearRect(0, 0, size.width, size.height);
  const exits = departure && now >= departure.start ? departure : null;
  const runFor = (index: number) => entrance ?? (exits?.order.has(index) ? exits : null);
  const poses: GlassPose[] = boxes.map((box, index) => {
    const run = runFor(index);
    if (run) return sampleGlassRun(run, index, box, size.width, now);
    return {
      ...box,
      x: box.x + box.shake * box.w * .083,
      y: box.y - glassLiftHeight(box.h) * box.lift,
    };
  });
  const sample = transfer && sampleWaterTransfer(transfer, boxes[transfer.from]!, poses[transfer.to]!, size.width, now);
  const phase = now * .023;
  const hop = fullGlass && sampleFullGlassHop(fullGlass.start, now);
  if (fullGlass && hop) {
    const box = poses[fullGlass.index]!;
    poses[fullGlass.index] = {
      ...box,
      y: box.y + box.h * (hop.squash - hop.rise),
      w: box.w * (1 + hop.squash * .6),
      h: box.h * (1 - hop.squash),
    };
  }

  for (const [index, box] of boxes.entries()) {
    if (removedGlasses.has(index)) continue;
    if (runFor(index)) {
      const pose = poses[index]!;
      drawContactShadow(context, { ...box, x: pose.footX ?? box.x }, 1 - pose.lift / box.h * 4);
      drawRunStreak(context, pose);
      continue;
    }
    const opacity = transfer?.from === index ? 1 - sample!.reach * .72 - sample!.lift * .34 : 1 - box.lift * .34;
    const airborne = fullGlass?.index === index ? (hop?.rise ?? 0) : 0;
    drawContactShadow(context, box, opacity * (1 - airborne * 4));
  }

  const drawOrder = exits ? [...poses.keys()].sort((a, b) => Number(exits.order.has(a)) - Number(exits.order.has(b))) : poses.keys();
  for (const index of drawOrder) {
    if (removedGlasses.has(index) || transfer?.from === index) continue;
    const box = poses[index]!;
    const active = selected === index;
    const receiving = transfer?.to === index;
    const fill: Layer[] = layers(tubes[index]!);
    const elapsed = selectedAt ? now - selectedAt : 450;
    const slosh = active ? Math.max(0, 1 - elapsed / 410) * box.w * .042 : 0;
    const settling = receiving && sample!.received > 0 ? box.w * (.028 * sample!.settling + .025 * sample!.impact) : 0;
    if (receiving && sample!.received > 0) {
      fill.push({ color: transfer.color, amount: transfer.amount * sample!.received });
    }
    const clarity = sampleColorReveal(reveals.get(index), now);
    drawTube(context, box, visibleLayers(fill, visibility, clarity), {
      angle: box.angle,
      phase,
      liquidTilt: box.liquidTilt,
      wave: slosh + settling + ((box.speed ?? 0) * .025 + (fullGlass?.index === index ? (hop?.squash ?? 0) * .32 : 0)) * box.w,
    });
    if (!receiving) drawMouthFront(context, box, box.angle);
    if (served?.index === index) drawServingGlint(context, box, (now - served.start) / served.duration);
  }
  if (!transfer || !sample) return;

  const { from, to, amount, color } = transfer;
  const target = poses[to]!;
  const { pose, angle, drained, received, head, tail, reach } = sample;

  const remaining = layers(tubes[from]!.slice(0, -amount));
  const flowing = amount * (1 - drained);
  const exposed = remaining.at(-1);
  if (flowing <= .001 && exposed && transfer.revealColor) exposed.color = transfer.revealColor;
  remaining.push({ color, amount: flowing });
  const revealStart = flowing <= .001 && transfer.revealAt !== undefined ? transfer.revealAt : reveals.get(from);
  drawTube(context, pose, visibleLayers(remaining, visibility, sampleColorReveal(revealStart, now)), {
    angle, phase, wave: pose.w * .023 * Math.sin(Math.PI * reach / 2),
  });

  if (head > tail) {
    const level = tubes[to]!.length + amount * received;
    const end = { x: target.x, y: target.y + surface(target.w, target.h, level, 0) };
    drawPourLip(context, sample, color);
    drawStream(context, end, pose.w, color, sample, phase);
  }

  drawMouthFront(context, target);
  drawMouthFront(context, pose, angle);
}
