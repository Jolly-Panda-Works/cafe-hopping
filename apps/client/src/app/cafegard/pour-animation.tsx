"use client";

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";

import { lightOrder } from "./order-light";
import { visibleColor } from "./visibility";
import type { Color } from "@/modules/home/mini-games/color-sort/api/dto";
import {
  getTubeArt, glassLiquidColor, paintSingleGlass,
} from "@/modules/home/mini-games/color-sort/engine/water-renderer";
import { getTestGlass, paintTestGlass, glassGeometry, type GlassSet } from "./glass-test";

export function Glass({
  order, layers, added = 0, removed = 0, moving = false, extra = false, tray = false, reducedMotion = false, glassSet,
}: { order?:Color; layers: Color[]; added?: number; removed?: number; moving?: boolean; extra?: boolean; tray?: boolean; reducedMotion?: boolean; glassSet?: GlassSet }) {
  const drawing = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = drawing.current;
    // Keep static glasses on the same raster path as their pixel-processed textures.
    const context = canvas?.getContext("2d", { willReadFrequently: !moving && !added && !removed });
    if (!canvas || !context) return;

    const art = glassSet ? getTestGlass(glassSet) : getTubeArt();
    const duration = reducedMotion || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 240;
    const start = performance.now();
    const changing = added > 0 || removed > 0;
    let frame = 0;

    function paint(now: number) {
      const width = canvas!.clientWidth;
      const height = canvas!.clientHeight;
      const margin = extra ? width * .09 : 0;
      const scale = window.devicePixelRatio || 1;
      if (extra) canvas!.style.scale = `${1 + 2 * margin / width} ${1 + 2 * margin / height}`;
      const pixelWidth = Math.round((width + 2 * margin) * scale);
      const pixelHeight = Math.round((height + 2 * margin) * scale);
      if (canvas!.width !== pixelWidth) canvas!.width = pixelWidth;
      if (canvas!.height !== pixelHeight) canvas!.height = pixelHeight;
      context!.setTransform(scale, 0, 0, scale, margin * scale, margin * scale);
      if (extra) context!.clearRect(-margin, -margin, width + 2 * margin, height + 2 * margin);

      const progress = duration ? Math.min(1, (now - start) / duration) : 1;
      const eased = 1 - (1 - progress) ** 2;
      const boundary = layers.length - (added || removed);
      const fill = layers.map((_, index) => ({
        paintBand:order && layers[index]===order ? lightOrder : undefined, color: visibleColor(layers, index), amount: index < boundary ? 1 : added ? eased : 1 - eased,
      }));
      const transform = moving ? getComputedStyle(canvas!.parentElement!).transform : "none";
      const matrix = transform === "none" ? null : new DOMMatrixReadOnly(transform);
      const tilt = matrix ? Math.atan2(matrix.b, matrix.a) : 0;
      if (!glassSet || !paintTestGlass(context!, { width, height }, fill, glassSet, tilt, glassGeometry({ width, height }, glassSet, tray), extra)) {
        paintSingleGlass(context!, { width, height }, fill, tilt);
      }
    }

    let last = 0;
    function tick(now: number) {
      if (order && layers.includes(order) && duration && !moving && now-last < 40) { frame=requestAnimationFrame(tick); return; }
      last=now;
      paint(now);
      if ((order && layers.includes(order) && duration) || moving || (changing && now - start < duration)) frame = requestAnimationFrame(tick);
    }

    const repaint = () => paint(performance.now());
    const resize = new ResizeObserver(repaint);
    resize.observe(canvas);
    art.addEventListener("load", repaint);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      art.removeEventListener("load", repaint);
    };
  }, [order, layers, added, removed, moving, extra, tray, reducedMotion, glassSet]);

  return <canvas ref={drawing} className="cafe-glass" aria-hidden="true" />;
}

export type Pour = {
  release?:string;
  hasKey?: boolean; lockX?: number; lockY?: number;
  source: number;
  destination: number;
  amount: number;
  color: Color;
  before: Color[][];
  after: Color[][];
  origin: { x: number; y: number; width: number; height: number };
  target: { x: number; y: number; width: number; height: number };
};

type Props = {
  glassSet?: GlassSet;
  move: Pour;
  reducedMotion: boolean;
  onTransfer: () => void;
  onFinish: (move: Pour) => void;
};

export function PourAnimation({ move, reducedMotion, onTransfer, onFinish, glassSet = "classic" }: Props) {
  const source = useRef<HTMLCanvasElement>(null);
  const target = useRef<HTMLCanvasElement>(null);
  const keyIcon = useRef<HTMLSpanElement>(null);
  const stream = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const src = source.current!;
    const dst = target.current!;
    const jet = stream.current!;
    const { origin: a, target: b, before, amount, color } = move;
    const from = before[move.source]!;
    const to = before[move.destination]!;
    let frame = 0;
    if (reducedMotion || !getTestGlass(glassSet).naturalWidth) {
      frame = requestAnimationFrame(() => { onTransfer(); onFinish(move); });
      return () => cancelAnimationFrame(frame);
    }
    function prepare(canvas: HTMLCanvasElement, box: Pour["origin"]) {
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(box.width * ratio);
      canvas.height = Math.round(box.height * ratio);
      const ctx = canvas.getContext("2d")!;
      ctx.scale(canvas.width / box.width, canvas.height / box.height);
      return ctx;
    }
    const sourceCtx = prepare(src, a);
    const targetCtx = prepare(dst, b);
    const g = glassGeometry(a, glassSet);
    const receiver = glassGeometry(b, glassSet);
    const center = b.x + b.width / 2;
    const sign = center < src.parentElement!.clientWidth / 2 ? -1 : 1;
    const inlet = b.y + receiver.top + receiver.mouth;
    const exitY = inlet - g.h * .32;
    const pivotX = a.width / 2 + sign * g.radius;
    const pivotY = g.top + g.mouth;
    src.style.transformOrigin = `${pivotX}px ${pivotY}px`;
    jet.style.left = `${center}px`;
    const lift = 290;
    const drain = 300 + 85 * amount;
    const travel = 115;
    const start = performance.now();
    const clamp = (x: number) => Math.max(0, Math.min(1, x));
    const smooth = (x: number) => x * x * (3 - 2 * x);
    const layers = (colors: Color[], count: number) => colors.map((_, i) => ({
      color: visibleColor(colors, i), amount: clamp(count - i),
    })).filter(layer => layer.amount > 0);
    let started = false;
    function tick(now: number) {
      const t = now - start - lift;
      const back = t - drain - travel;
      const reach = smooth(clamp(1 + t / lift)) - smooth(clamp(back / lift));
      const remaining = from.length - amount * smooth(clamp(t / drain));
      const received = to.length + amount * smooth(clamp((t - travel) / drain));
      const tilt = sign * reach * g.tip(remaining);
      // The lower edge of the rotated mouth is the pivot, fixed above the receiving opening.
      const dx = (center - a.x - pivotX) * reach;
      const dy = (exitY - a.y - pivotY) * reach - Math.sin(Math.PI * reach) * g.h * .23;
      src.style.transform = `translate(${dx}px,${dy}px) rotate(${tilt}rad)`;
      paintTestGlass(sourceCtx, a, layers(from, remaining), glassSet, tilt, g);
      paintTestGlass(targetCtx, b, layers(move.after[move.destination]!, received), glassSet, 0, receiver);
      if (t >= 0 && !started) { started = true; onTransfer(); }
      const head = clamp(t / travel);
      const tail = clamp((t - drain) / travel);
      const distance = b.y + receiver.top + receiver.surface(received) - exitY;
      jet.style.top = `${exitY + distance * tail ** 2}px`;
      jet.style.height = `${distance * (head ** 2 - tail ** 2)}px`;
      jet.style.width = `${g.w * .085 * Math.min(1, head * 3, (1 - tail) * 3)}px`;
      jet.style.opacity = head > tail ? "1" : "0";
      const key = keyIcon.current;
      if (key) {
        const slide = color==="blue" ? smooth(clamp((t/drain-.06)/.5)) : 0;
        const x = sign*g.radius*(.32*reach+.68*slide);
        const slope = Math.tan(tilt);
        const y = g.top+g.surface(Math.min(2.5,remaining),slope)-x*slope;
        const flight = smooth(clamp((back+50)/320));
        if (slide < 1) {
          key.style.left = a.x+a.width/2+x+"px";
          key.style.top = a.y+Math.max(pivotY,y*(1-slide)+pivotY*slide)+"px";
          key.style.transformOrigin = "calc(50% + "+(pivotX-a.width/2-x)+"px) calc(50% + "+(pivotY-parseFloat(key.style.top)+a.y)+"px)";
          key.style.transform = "translate("+dx+"px,"+dy+"px) rotate("+tilt+"rad)";
        } else {
          key.style.transform = "rotate("+(flight*270)+"deg)";
          key.style.transformOrigin = "center";
          const fall = clamp((t-drain*.56)/travel);
          const ty = exitY+distance*fall**2;
          key.style.left = center+((move.lockX ?? center)-center)*flight+"px";
          key.style.top = ty+((move.lockY ?? ty)-ty)*flight-52*Math.sin(Math.PI*flight)+"px";
        }
      }
      if (back >= lift) onFinish(move);
      else frame = requestAnimationFrame(tick);
    }
    tick(start);
    return () => cancelAnimationFrame(frame);
  }, [move, reducedMotion, onTransfer, onFinish, glassSet]);

  const position = ({ x, y, width, height }: Pour["origin"]) => ({ left: x, top: y, width, height });
  return (
    <div className="cafe-pour" aria-hidden="true">
      <canvas className="cafe-flying-glass" ref={target} style={position(move.target)} />
      <canvas className="cafe-flying-glass" ref={source} style={position(move.origin)} />
      {move.hasKey && <span ref={keyIcon} style={{position:"absolute",width:move.origin.width*.42,aspectRatio:"303/350",translate:"-50% -50%",zIndex:5}}><span className="stage-key" style={{width:"100%",top:"50%"}}/></span>}
      <div className="cafe-stream" ref={stream} style={{ "--liquid": glassLiquidColor(move.color) } as CSSProperties} />
    </div>
  );
}
