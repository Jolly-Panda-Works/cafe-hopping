import type { Color } from "../api/dto";

export interface GlassBox { x: number; y: number; w: number; h: number; lift: number; shake: number }
export interface GlassPose extends GlassBox { angle?: number; footX?: number; ground?: number; speed?: number; liquidTilt?: number }
export interface GlassLift { from: number; to: number; start: number }
export type GlassEntrance = ReturnType<typeof createGlassEntrance>;
export type GlassExit = ReturnType<typeof createGlassExit>;
export type WaterSample = ReturnType<typeof sampleWaterTransfer>;
export type WaterTransfer = ReturnType<typeof createWaterTransfer> & { revealAt?: number; revealColor?: Color; fullCueAt?: number };

const clamp = (value: number) => Math.max(0, Math.min(value, 1));
const ease = (amount: number) => amount * amount * (3 - 2 * amount);
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

export const selectionTime = 175;
export const rejectionTime = 280;
export const colorRevealTime = 620;
export const fullGlassHopTime = 385;
export const fullGlassLandingTime = 225;
export const glassLiftHeight = (height: number) => height * .113;
export const resultCloseTime = 110;

export function sampleColorReveal(start: number | undefined, now: number) {
  return start === undefined ? 1 : ease(clamp((now - start) / colorRevealTime));
}

export function sampleFullGlassHop(start: number, now: number) {
  const progress = clamp((now - start) / fullGlassHopTime);
  const landing = fullGlassLandingTime / fullGlassHopTime;
  const arc = Math.sin(Math.PI * clamp(progress / landing));
  const rebound = Math.sin(Math.PI * clamp((progress - .67) / .30));
  const impact = Math.sin(Math.PI * clamp((progress - landing) / .16));
  return { rise: .105 * arc + .024 * rebound, squash: .043 * impact };
}

export function createGlassEntrance(now: number, count: number, first = false) {
  const travel = first ? 500 : 385;
  const stagger = first ? 78 : 58;
  const settle = 165;
  const landing = travel + (count - 1) * stagger;
  return {
    start: now + (first ? 85 : 0),
    count, travel, stagger, settle,
    duration: landing + settle,
    first,
  };
}

export function createGlassExit(now: number, indices: number[], glassCount: number) {
  const travel = 295;
  const stagger = 54;
  const ordered = [...indices].sort((a, b) => glassRunOrder(glassCount, a) - glassRunOrder(glassCount, b));
  const order = new Map(ordered.map((index, step) => [index, step]));
  return { start: now, order, travel, stagger, duration: travel + (order.size - 1) * stagger };
}

function glassRunOrder(count: number, index: number) {
  // Fill and clear each row from right to left so a running glass never has to pass a stationary one.
  const split = Math.ceil(count / 2);
  return index < split ? 2 * (split - index - 1) : 2 * (count - index - 1) + 1;
}

export function sampleGlassRun(transition: GlassEntrance | GlassExit, index: number, box: GlassBox, sceneWidth: number, now: number) {
  const order = "order" in transition ? (transition.order.get(index) ?? 0) : glassRunOrder(transition.count, index);
  const elapsed = now - transition.start - order * transition.stagger;
  const progress = clamp(elapsed / transition.travel);
  const ground = box.y + box.h;
  if ("order" in transition) {
    const speed = Math.min(1, progress * 2.8);
    const anticipation = progress < .19 ? Math.sin(Math.PI * progress / .19) : 0;
    const x = mix(box.x, sceneWidth + box.w, progress ** 2.35) - anticipation * box.w * .17;
    const hop = Math.abs(Math.sin(progress * Math.PI * 3)) * speed * .09;
    const angle = speed * .28 - anticipation * .14;
    const stretch = speed * .10 - anticipation * .11;
    return runningPose(box, x, ground, hop, angle, stretch, speed, -speed * .09);
  }

  const settling = clamp((elapsed - transition.travel) / transition.settle);
  const speed = (1 - progress) ** .68;
  const rebound = Math.sin(settling * Math.PI * 2) * (1 - settling) ** 2;
  const brake = Math.sin(Math.PI * clamp((progress - .64) / .36));
  const x = mix(-1.25 * box.w, box.x, 1 - (1 - progress) ** 1.75) + box.w * .24 * (brake + rebound);
  const hop = .10 * Math.abs(Math.sin(progress * Math.PI * 3)) * speed + Math.max(0, rebound) * .045;
  const angle = speed * .27 - brake * .20 + rebound * .24;
  const stretch = speed * .12 - brake * .16 + rebound * .075;
  return runningPose(box, x, ground, hop, angle, stretch, speed, -.08 * speed + .16 * rebound);
}

function runningPose(box: GlassBox, x: number, ground: number, hop: number, angle: number, stretch: number, speed: number, liquidTilt: number) {
  const w = box.w * (1 - stretch * .65);
  const h = box.h * (1 + stretch);
  const lift = hop * box.h;
  return {
    ...box, ground, footX: x, lift,
    x: x + Math.sin(angle) * h,
    y: ground - lift - Math.cos(angle) * h,
    w, h, angle, speed, liquidTilt,
  };
}

export function sampleGlassLift(lift: GlassLift | undefined, now: number) {
  if (!lift) return 0;
  return mix(lift.from, lift.to, ease(clamp((now - lift.start) / selectionTime)));
}

export function sampleGlassShake(start: number, now: number) {
  const progress = clamp((now - start) / rejectionTime);
  if (progress === 0 || progress === 1) return 0;
  return Math.sin(progress * Math.PI * 6) * (1 - progress) ** 2;
}

export function createWaterTransfer(from: number, to: number, amount: number, color: Color, start: number, startLift = 0) {
  const liftTime = 290;
  const pourTime = 330 + amount * 55;
  const travelTime = 95;
  const returnTime = 290;
  return { from, to, amount, color, start, startLift, liftTime, pourTime, travelTime, returnTime,
    duration: liftTime + pourTime + travelTime + returnTime };
}

export function sampleWaterTransfer(transfer: WaterTransfer, origin: GlassBox, destination: GlassBox, sceneWidth: number, now: number) {
  const { start, liftTime, pourTime, travelTime, returnTime } = transfer;
  const elapsed = now - start;
  const flow = elapsed - liftTime;
  const returnElapsed = flow - pourTime - travelTime;
  const reach = elapsed < liftTime
    ? ease(clamp(elapsed / liftTime))
    : 1 - ease(clamp(returnElapsed / returnTime));
  const lift = elapsed < liftTime ? transfer.startLift * (1 - reach) : 0;
  const release = clamp(flow / pourTime);
  const arrival = clamp((flow - travelTime) / pourTime);
  const direction = destination.x < sceneWidth / 2 ? -1 : 1;
  const atSpout = direction * (1.14 + .14 * ease(release));
  const edge = direction * origin.w * .466;
  const lipGoal = {
    x: destination.x - direction * destination.w * .1,
    y: destination.y - origin.h * .24,
  };
  const pose = {
    ...origin,
    x: mix(origin.x, lipGoal.x - Math.cos(atSpout) * edge, reach),
    y: mix(origin.y, lipGoal.y - Math.sin(atSpout) * edge, reach) -
      Math.sin(Math.PI * reach) * origin.h * .075 - glassLiftHeight(origin.h) * lift,
  };
  const angle = reach * atSpout;
  const lip = {
    x: pose.x + Math.cos(angle) * edge,
    y: pose.y + Math.sin(angle) * edge,
  };
  const head = clamp(flow / travelTime);
  const tail = clamp((flow - pourTime) / travelTime);
  const strength = Math.min(1, head * 2.4, (1 - tail) * 2.4);
  const impact = head === 1 ? strength : 0;
  const settling = returnElapsed > 0 ? 1 - clamp(returnElapsed / returnTime) : 1;

  return {
    pose, angle, direction, lip, head, tail, strength, impact, reach, settling, lift,
    drained: ease(release),
    received: ease(arrival),
  };
}
