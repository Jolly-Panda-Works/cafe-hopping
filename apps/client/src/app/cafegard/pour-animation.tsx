"use client";

import { useEffect, useRef, type CSSProperties } from "react";

import type { Color } from "@/modules/home/mini-games/color-sort/api/dto";
import {
  getTubeArt, glassLiquidColor, glassLiquidSurface, paintSingleGlass,
} from "@/modules/home/mini-games/color-sort/engine/water-renderer";

export const colorNames: Record<Color, string> = {
  apple: "قرمز", pear: "زرد", grapes: "بنفش", lime: "سبز", orange: "نارنجی", blue: "آبی",
};

export function Glass({
  layers, added = 0, removed = 0, moving = false,
}: { layers: Color[]; added?: number; removed?: number; moving?: boolean }) {
  const drawing = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = drawing.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const art = getTubeArt();
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 380;
    const start = performance.now();
    const changing = added > 0 || removed > 0;
    let frame = 0;

    function paint(now: number) {
      const width = canvas!.clientWidth;
      const height = canvas!.clientHeight;
      const scale = window.devicePixelRatio || 1;
      const pixelWidth = Math.round(width * scale);
      const pixelHeight = Math.round(height * scale);
      if (canvas!.width !== pixelWidth) canvas!.width = pixelWidth;
      if (canvas!.height !== pixelHeight) canvas!.height = pixelHeight;
      context!.setTransform(scale, 0, 0, scale, 0, 0);

      const progress = duration ? Math.min(1, (now - start) / duration) : 1;
      const eased = 1 - (1 - progress) ** 2;
      const boundary = layers.length - (added || removed);
      const fill = layers.map((color, index) => ({
        color, amount: index < boundary ? 1 : added ? eased : 1 - eased,
      }));
      const transform = moving ? getComputedStyle(canvas!.parentElement!).transform : "none";
      const matrix = transform === "none" ? null : new DOMMatrixReadOnly(transform);
      const tilt = matrix ? Math.atan2(matrix.b, matrix.a) : 0;
      paintSingleGlass(context!, { width, height }, fill, tilt);
    }

    function tick(now: number) {
      paint(now);
      if (moving || (changing && now - start < duration)) frame = requestAnimationFrame(tick);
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
  }, [layers, added, removed, moving]);

  return <canvas ref={drawing} className="cafe-glass" aria-hidden="true" />;
}

export type Pour = {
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
  move: Pour;
  transferred: boolean;
  onTransfer: () => void;
  onFinish: () => void;
};

export function PourAnimation({ move, transferred, onTransfer, onFinish }: Props) {
  const glass = useRef<HTMLDivElement>(null);
  const stream = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const glassElement = glass.current;
    const streamElement = stream.current;
    if (!glassElement || !streamElement) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onTransfer();
      onFinish();
      return;
    }

    const { origin, target, before, destination } = move;
    const direction = target.x < origin.x ? -1 : 1;
    const targetX = target.x + target.width / 2;
    const lipY = target.y - origin.height * .44;
    const angle = 66 * direction;
    const dx = targetX - (origin.x + origin.width / 2) - direction * origin.height * .44;
    const dy = lipY - origin.y - origin.height * .29;
    const tipped = `translate(${dx}px, ${dy}px) rotate(${angle}deg)`;
    const lift = `translate(0, ${-origin.height * .24}px)`;
    const level = before[destination]!.length;
    const streamEnd = target.y + glassLiquidSurface(target, level);
    const finalStreamEnd = target.y + glassLiquidSurface(target, level + move.amount);
    streamElement.style.left = `${targetX}px`;
    streamElement.style.top = `${lipY}px`;
    streamElement.style.height = `${streamEnd - lipY}px`;

    let active = true;
    let animation: Animation | undefined;
    async function animate() {
      try {
        animation = glassElement!.animate(
          [{ transform: "none" }, { transform: lift, offset: .36 }, { transform: tipped }],
          { duration: 440, easing: "cubic-bezier(.22,.7,.25,1)", fill: "forwards" },
        );
        await animation.finished;
        if (!active) return;
        animation = streamElement!.animate(
          [
            { opacity: 0, transform: "scaleY(.04)" },
            { opacity: 1, transform: "scaleY(1)", offset: .2 },
            { opacity: 1, transform: `scaleY(${Math.max(.15, (finalStreamEnd - lipY) / (streamEnd - lipY))})`, offset: .78 },
            { opacity: 0, transform: "scaleY(.1)" },
          ],
          { duration: 450, easing: "ease-out" },
        );
        onTransfer();
        await animation.finished;
        if (!active) return;
        animation = glassElement!.animate(
          [{ transform: tipped }, { transform: lift, offset: .66 }, { transform: "none" }],
          { duration: 340, easing: "ease-in-out", fill: "forwards" },
        );
        await animation.finished;
        if (active) onFinish();
      } catch {
        if (active) onFinish();
      }
    }
    if (typeof glassElement.animate === "function") void animate();
    else onFinish();
    return () => {
      active = false;
      animation?.cancel();
    };
  }, [move, onTransfer, onFinish]);

  const { x, y, width, height } = move.origin;
  const direction = move.target.x < x ? "left" : "right";
  return (
    <div className="cafe-pour" aria-hidden="true">
      <div className="cafe-flying-glass" ref={glass} data-direction={direction} style={{ left: x, top: y, width, height }}>
        <Glass layers={move.before[move.source]!} removed={transferred ? move.amount : 0} moving />
        <span className="cafe-pour-hand" />
      </div>
      <div className="cafe-stream" ref={stream} style={{ "--liquid": glassLiquidColor(move.color) } as CSSProperties} />
    </div>
  );
}
