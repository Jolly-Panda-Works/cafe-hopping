/// <reference types="vite/client" />
import wasmUrl from "@rive-app/canvas-advanced/rive.wasm?url";

// Match the Open timeline in scripts/build-panel-motion.mjs.
const fps = 60;
const endFrame = 20;

type Pose = { opacity: number; lift: number; scale: number };

async function readMotion() {
  const [{ default: Rive }, data] = await Promise.all([
    import("@rive-app/canvas-advanced"),
    fetch("/assets/cafegard/panels.riv").then(response => response.arrayBuffer()),
  ]);
  const rive = await Rive({ locateFile: () => wasmUrl });
  const file = await rive.load(new Uint8Array(data));
  const board = file.defaultArtboard();
  const timeline = new rive.LinearAnimationInstance(board.animationByName("Open"), board);
  try {
    const panel = board.node("Panel");
    const poses: Pose[] = [];
    for (let frame = 0; frame <= endFrame; frame++) {
      timeline.time = frame / fps;
      timeline.apply(1);
      board.advance(0);
      poses.push({ opacity: panel.x, lift: panel.y, scale: panel.scaleX });
    }
    return { poses, duration: 1000 * endFrame / fps };
  } finally {
    timeline.delete();
    board.delete();
    file.unref();
  }
}

// Sample Rive once. Native compositor animations keep buttons, text and focus live.
let motion: Awaited<ReturnType<typeof readMotion>> | undefined;
let loading: Promise<void> | undefined;
export function preparePanelMotion() {
  return loading ??= readMotion().then(result => { motion = result; }).catch(error => {
    console.warn("Rive panel animation unavailable", error);
  });
}

export function openPanel(element: Element, strength = 1, delay = 0) {
  if (!motion || !element.animate || element.closest('[data-reduced-motion="true"]') ||
      matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const frames = motion.poses.map(({ opacity, lift, scale }) => ({
    opacity, translate: "0 " + lift * strength + "px", scale: String(1 + (scale - 1) * strength),
  }));
  return element.animate(frames, {
    id: "rive-open", duration: motion.duration * (.6 + .4 * strength), delay, fill: "backwards",
  });
}
