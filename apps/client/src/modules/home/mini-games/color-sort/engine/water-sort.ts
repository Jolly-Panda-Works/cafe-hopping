import { requireElement } from "./elements";
import type { DisplayColor, GameAction, GameReply, GameView } from "../api/dto";
import { sendCommand } from "./commands";
import type { GlassEntrance, GlassExit, GlassLift, WaterTransfer } from "./water-motion";
import { createWaterAudio } from "./water-audio";
import {
  colorRevealTime, createGlassEntrance, createGlassExit, createWaterTransfer, fullGlassHopTime,
  fullGlassLandingTime, rejectionTime, resultCloseTime,
  sampleGlassLift, sampleGlassShake, selectionTime,
} from "./water-motion";
import { paintWater, getTubeArt } from "./water-renderer";

export function mountWaterSort(root: HTMLElement, requestedLevel?: number): () => void {
  const listeners = new AbortController();
  const { signal } = listeners;
  const board = requireElement(root, "#water-board");
  const canvas = requireElement<HTMLCanvasElement>(root, "#water-canvas");
  const status = requireElement(root, "#water-status");
  const restart = requireElement(root, "#water-restart");
  const stageArrival = requireElement(root, "#water-stage-arrival");
  const resultScreen = requireElement<HTMLDialogElement>(root, "#water-result");
  const resultStage = requireElement(root, "#water-result-stage");
  const resultTitle = requireElement(root, "#water-result-title");
  const resultDetail = requireElement(root, "#water-result-detail");
  const resultAction = requireElement(root, "#water-result-action");
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => listeners.abort();
  const context = ctx;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const initialMessage = "لیوان مبدأ و سپس مقصد رو انتخاب کن.";
  const number = new Intl.NumberFormat("fa");
  const names: Record<DisplayColor, string> = { hidden: "پنهان", apple: "قرمز", pear: "زرد", grapes: "بنفش", lime: "سبز", orange: "نارنجی", blue: "آبی" };
  const winLines = [
    { text: "شربت‌ها آماده‌ان!", clip: "/assets/home/color-sort/stage-win-1.wav" },
    { text: "عالی شد، آمادهٔ سروه!", clip: "/assets/home/color-sort/stage-win-2.wav" },
    { text: "همهٔ لیوان‌ها آماده‌ان!", clip: "/assets/home/color-sort/stage-win-3.wav" },
    { text: "به‌به، وقت پذیراییه!", clip: "/assets/home/color-sort/stage-win-4.wav" },
  ];
  const audio = createWaterAudio(winLines.map(line => line.clip));
  let game: GameView | undefined;
  let pending = false;
  let pendingMove: GameReply | undefined;
  let advancing = false;
  let tubes: DisplayColor[][] = [];
  let buttons: HTMLButtonElement[] = [];
  let selected: number | null = null;
  let selectedAt = 0;
  const lifts = new Map<number, GlassLift>();
  const reveals = new Map<number, number>();
  const removedGlasses = new Set<number>();
  let rejection: { index: number; start: number } | null = null;
  let transfer: WaterTransfer | null = null;
  let fullGlass: { index: number; start: number } | null = null;
  let served: { index: number; start: number; duration: number } | null = null;
  let departure: GlassExit | null = null;
  let stageTransition: (GlassEntrance & { closingResult?: false }) | { closingResult: true; start: number; duration: number } | null = null;
  let frame: number | null = null;
  let outcome: "win" | "loss" | null = null;
  let nextWinLine = 0;
  let winLine = winLines[0]!;
  let size = { width: 0, height: 0 };

  function buildRows() {
    buttons = [];
    for (const layout of board.querySelectorAll<HTMLElement>("[data-glass-count]")) {
      layout.hidden = Number(layout.dataset.glassCount) !== tubes.length;
      if (!layout.hidden) buttons = [...layout.querySelectorAll<HTMLButtonElement>(".tube")];
    }
  }

  for (const layout of board.querySelectorAll("[data-glass-count]")) {
    for (const [index, button] of [...layout.querySelectorAll(".tube")].entries()) {
      button.addEventListener("click", () => choose(index), { signal });
    }
  }

  function stepHint() {
    if (game?.visibility === "model-1") return "رنگ‌هایی که آشکار می‌شن، معلوم می‌مونن.";
    if (game?.visibility === "model-2") return "فقط رنگِ بالای هر لیوان دیده می‌شه.";
    return initialMessage;
  }

  function updateButtons() {
    restart.setAttribute("aria-disabled", String(stageTransition !== null || departure !== null));
    for (const [index, button] of buttons.entries()) {
      const removed = removedGlasses.has(index);
      button.classList.toggle("is-removed", removed);
      if (removed) button.setAttribute("aria-hidden", "true");
      else button.removeAttribute("aria-hidden");
      const detail = selected === index ? "، مبدأ" : "";
      const tube = tubes[index]!;
      let contents = "خالی";
      if (tube.length && game?.visibility === "model-2" && outcome !== "win") {
        const concealed = tube.length > 1 ? `، ${number.format(tube.length - 1)} لایهٔ پنهان` : "";
        contents = `رنگ بالا: ${names[tube.at(-1)!]}${concealed}`;
      } else if (tube.length) {
        contents = `از بالا به پایین: ${tube.toReversed().map(color => names[color]).join("، ")}`;
      }
      button.setAttribute("aria-label", `لیوان ${number.format(index + 1)}، ${contents}${detail}`);
      button.setAttribute("aria-pressed", String(selected === index));
      button.setAttribute("aria-disabled", String(removed || outcome !== null || stageTransition !== null || fullGlass !== null || departure !== null));
    }
  }

  function measure() {
    const rect = board.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * scale);
    canvas.height = Math.round(rect.height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    size = { width: rect.width, height: rect.height };
    draw();
  }

  function draw(now = performance.now()) {
    if (stageTransition && !stageArrival.hidden) {
      const elapsed = now - stageTransition.start;
      stageArrival.style.opacity = String(Math.max(0, Math.min(1, elapsed / 110, (stageTransition.duration - elapsed) / 135)));
    }
    const bounds = board.getBoundingClientRect();
    const boxes = buttons.map((button, index) => {
      const box = button.getBoundingClientRect();
      return {
        x: box.left - bounds.left + box.width / 2,
        y: box.top - bounds.top + box.height * .058,
        w: box.width * .94,
        h: box.height * .937,
        lift: motion.matches ? Number(index === selected) : sampleGlassLift(lifts.get(index), now),
        shake: rejection?.index === index ? sampleGlassShake(rejection.start, now) : 0,
      };
    });
    paintWater(context, size, boxes, tubes, selected, transfer, now, {
      selectedAt: motion.matches ? 0 : selectedAt,
      visibility: outcome === "win" ? "simple" : game?.visibility ?? "simple",
      served,
      fullGlass,
      entrance: stageTransition?.closingResult ? null : stageTransition,
      departure,
      removedGlasses,
      reveals,
    });
  }

  function animate(now: number) {
    if (stageTransition) {
      const elapsed = now - stageTransition.start;
      if (stageTransition.closingResult) {
        if (elapsed >= stageTransition.duration) {
          void finishAdvance(now);
          return;
        }
      } else if (elapsed >= stageTransition.duration) {
        finishArrival();
      }
    }
    if (served && now >= served.start + served.duration) served = null;
    if (fullGlass && now >= fullGlass.start + fullGlassHopTime) {
      fullGlass = null;
      settleBoard();
    }
    if (departure && now >= departure.start + departure.duration) {
      finishDeparture(now);
    }
    if (rejection && now >= rejection.start + rejectionTime) rejection = null;
    for (const [index, start] of reveals) {
      if (now >= start + colorRevealTime) reveals.delete(index);
    }
    draw(now);
    if (transfer && now >= transfer.start + transfer.duration) {
      finishPour();
    }
    if (hasAnimation(now)) {
      frame = requestAnimationFrame(animate);
      return;
    }
    frame = null;
  }

  function hasAnimation(now: number) {
    return stageTransition || transfer || fullGlass || departure || served || rejection || reveals.size ||
      (selected !== null && now - selectedAt < 440) ||
      [...lifts.values()].some(lift => now - lift.start < selectionTime);
  }

  function refresh() {
    updateButtons();
    const now = performance.now();
    draw(now);
    if (frame === null && !motion.matches && hasAnimation(now)) {
      frame = requestAnimationFrame(animate);
    }
  }

  function rejectGlass(index: number, message: string) {
    status.textContent = message;
    audio.reject();
    if (!motion.matches) {
      rejection = { index, start: performance.now() };
      refresh();
    }
  }

  async function request(action: GameAction) {
    if (pending) return;
    pending = true;
    try {
      return await sendCommand(action, signal, status);
    } finally {
      pending = false;
    }
  }

  async function choose(index: number) {
    if (!game || pending || outcome || transfer || fullGlass || departure || stageTransition) return;

    const reply = await request({ type: "select", index, revision: game.revision });
    if (!reply) return;
    if (reply.reason === "stale") {
      showBoard(reply.game);
      return;
    }
    if (reply.reason) {
      const messages = {
        empty: "اول یک لیوانِ دارای شربت رو انتخاب کن.",
        full: "این لیوان پُره.",
        mismatch: "رنگ بالای دو لیوان باید یکسان باشه.",
        unavailable: "این لیوان فعلاً در دسترس نیست.",
      };
      rejectGlass(index, messages[reply.reason]);
      return;
    }

    const now = performance.now();
    const previous = selected;
    selected = reply.game.selected;
    if (!reply.move) {
      game = reply.game;
      lifts.set(index, { from: sampleGlassLift(lifts.get(index), now), to: Number(selected === index), start: now });
      selectedAt = selected === index ? now : 0;
      status.textContent = selected === index ? "مقصد خالی یا لیوانی با رنگِ بالای یکسان رو انتخاب کن." : stepHint();
      refresh();
      return;
    }

    const { from, to, amount, color, filled } = reply.move;
    pendingMove = reply;
    transfer = createWaterTransfer(from, to, amount, color, now, sampleGlassLift(lifts.get(from), now));
    const streamEnd = now + transfer.liftTime + transfer.pourTime;
    const nextColor = reply.game.tubes[from]?.at(-1);
    const oldExposed = tubes[from]?.at(-amount - 1);
    const revealsColor = game.visibility !== "simple" && nextColor && nextColor !== "hidden" && oldExposed === "hidden";
    audio.pour(transfer, motion.matches);
    if (revealsColor) {
      if (!motion.matches) {
        transfer.revealAt = streamEnd;
        transfer.revealColor = nextColor;
      }
      audio.reveal(motion.matches ? now + 55 : streamEnd + 35);
    }
    if (filled) {
      if (motion.matches) {
        transfer.fullCueAt = now + (revealsColor ? 290 : 150);
      } else {
        const start = streamEnd + transfer.travelTime;
        fullGlass = { index: to, start };
        transfer.fullCueAt = start + fullGlassLandingTime;
      }
      audio.full(transfer.fullCueAt);
    }
    if (previous !== null) lifts.delete(previous);
    rejection = null;
    if (motion.matches) {
      finishPour();
      return;
    }
    status.textContent = "در حال ریختن شربت…";
    board.setAttribute("aria-busy", "true");
    refresh();
  }

  function finishPour() {
    if (!transfer || !pendingMove) return;
    const { from, to, revealAt, fullCueAt } = transfer;
    if (revealAt !== undefined && !motion.matches) reveals.set(from, revealAt);
    game = pendingMove.game;
    tubes = game.tubes;
    outcome = game.outcome;
    const filled = pendingMove.move?.filled;
    pendingMove = undefined;
    transfer = null;
    if (filled) {
      if (motion.matches) {
        removedGlasses.add(to);
        if (outcome === "win") removeRemainingGlasses();
      } else {
        const now = performance.now();
        const start = fullGlass ? Math.max(now, fullGlass.start + fullGlassHopTime) : now;
        served = { index: to, start: now, duration: 460 };
        departure = createGlassExit(start, [to], tubes.length);
      }
    }
    if (outcome === "win") {
      winLine = winLines[nextWinLine]!;
      nextWinLine = (nextWinLine + 1) % winLines.length;
      if (canAdvance()) restart.textContent = "نتیجهٔ مرحله";
    }
    status.textContent = outcome === "win" ? "آفرین! این مرحله کامل شد." :
      outcome === "loss" ? "حرکت مجازی باقی نمانده است." : stepHint();
    refresh();
    if (outcome === "win") audio.win(winLine.clip, fullCueAt === undefined ? undefined : fullCueAt + 260);
    settleBoard();
  }

  function remainingGlasses() {
    return [...tubes.keys()].filter(index => !removedGlasses.has(index));
  }

  function removeRemainingGlasses() {
    for (const index of remainingGlasses()) removedGlasses.add(index);
  }

  function finishDeparture(now: number) {
    if (!departure) return;
    for (const index of departure.order.keys()) removedGlasses.add(index);
    const remaining = outcome === "win" ? remainingGlasses() : [];
    departure = remaining.length ? createGlassExit(now, remaining, tubes.length) : null;
    if (departure) updateButtons();
    else settleBoard();
  }

  function settleBoard() {
    if (transfer || fullGlass || departure || stageTransition) return;
    const removedFocus = removedGlasses.has(buttons.findIndex(button => button === document.activeElement));
    board.removeAttribute("aria-busy");
    updateButtons();
    if (outcome) showResult();
    else if (removedFocus) buttons.find((_, index) => !removedGlasses.has(index))?.focus({ preventScroll: true });
  }

  function canAdvance() {
    return Boolean(game && outcome === "win" && game.level < game.levelCount);
  }

  function showResult() {
    if (resultScreen.open || !outcome || !game) return;
    resultScreen.dataset.outcome = outcome;
    resultStage.textContent = `مرحلهٔ ${number.format(game.level)} از ${number.format(game.levelCount)}`;
    requireElement(root, ".water-result-emblem").textContent = outcome === "win" ? "✓" : "↻";
    resultTitle.textContent = outcome === "win" ? "مرحله کامل شد!" : "مرحله حل نشد";
    resultDetail.textContent = outcome === "loss" ? "هیچ حرکت مجازی برای ادامه باقی نمونده." : winLine.text;
    resultAction.textContent = canAdvance() ? "مرحلهٔ بعد" : outcome === "win" ? "دوباره بازی کن" : "تلاش دوباره";
    resultScreen.showModal();
  }

  function finishArrival() {
    const focusGlass = stageTransition && !stageTransition.closingResult && !stageTransition.first;
    stageTransition = null;
    stageArrival.hidden = true;
    board.removeAttribute("aria-busy");
    status.textContent = stepHint();
    updateButtons();
    if (focusGlass) buttons[0]?.focus({ preventScroll: true });
  }

  function showBoard(next: GameView, enterAt?: number, first = false) {
    audio.stopTransient();
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    game = next;
    tubes = next.tubes;
    const arrival = enterAt === undefined || next.outcome ? null : createGlassEntrance(enterAt, tubes.length, first);
    if (buttons.length !== tubes.length) buildRows();
    selected = next.selected;
    selectedAt = 0;
    lifts.clear();
    if (selected !== null) lifts.set(selected, { from: 1, to: 1, start: 0 });
    reveals.clear();
    removedGlasses.clear();
    for (const index of next.served) removedGlasses.add(index);
    rejection = null;
    pendingMove = undefined;
    transfer = null;
    fullGlass = null;
    served = null;
    departure = null;
    outcome = next.outcome;
    if (outcome === "win") removeRemainingGlasses();
    stageTransition = arrival;
    if (arrival) audio.enter(arrival);
    if (resultScreen.open) resultScreen.close();
    resultScreen.classList.remove("is-leaving");
    stageArrival.hidden = !arrival || arrival.first;
    if (arrival) {
      board.setAttribute("aria-busy", "true");
      stageArrival.textContent = `مرحلهٔ ${number.format(next.level)}`;
    } else {
      board.removeAttribute("aria-busy");
    }
    restart.textContent = canAdvance() ? "نتیجهٔ مرحله" : "شروع دوباره";
    const url = new URL(location.href);
    url.searchParams.delete("mode");
    url.searchParams.set("level", String(next.level));
    history.replaceState(history.state, "", url);
    status.textContent = arrival ? `${stageArrival.textContent}، در حال چیدن لیوان‌ها…` : stepHint();
    measure();
    refresh();
    if (outcome) showResult();
  }

  async function loadBoard() {
    const reply = await request({ type: "start", level: requestedLevel });
    if (reply) showBoard(reply.game, motion.matches ? undefined : performance.now(), true);
  }

  async function finishAdvance(enterAt?: number) {
    if (!game || advancing) return;
    advancing = true;
    stageTransition = null;
    frame = null;
    try {
      const reply = await request({ type: "advance", revision: game.revision });
      if (reply) showBoard(reply.game, enterAt);
      else {
        board.removeAttribute("aria-busy");
        resultScreen.classList.remove("is-leaving");
      }
    } finally {
      advancing = false;
    }
  }

  async function restartBoard() {
    if (!game) return loadBoard();
    const reply = await request({ type: "restart", revision: game.revision });
    if (reply) {
      showBoard(reply.game);
      buttons[0]?.focus();
    }
  }

  restart.addEventListener("click", () => {
    if (stageTransition || departure || transfer || pending) return;
    if (canAdvance()) showResult();
    else void restartBoard();
  }, { signal });

  resultAction.addEventListener("click", () => {
    if (pending || stageTransition || departure) return;
    if (!canAdvance()) {
      void restartBoard();
      return;
    }
    if (motion.matches) {
      void finishAdvance();
      return;
    }
    audio.stopTransient();
    stageTransition = { closingResult: true, start: performance.now(), duration: resultCloseTime };
    resultScreen.classList.add("is-leaving");
    board.setAttribute("aria-busy", "true");
    refresh();
  }, { signal });
  requireElement(root, "#water-result-dismiss").addEventListener("click", () => {
    resultScreen.close();
    restart.focus();
  }, { signal });

  motion.addEventListener("change", () => {
    if (motion.matches) {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      if (stageTransition?.closingResult) {
        void finishAdvance();
        buttons[0]?.focus();
        return;
      }
      if (stageTransition) {
        audio.stopTransient();
        finishArrival();
      }
      const wasResolving = Boolean(transfer || fullGlass || departure);
      served = null;
      if (departure) {
        for (const index of departure.order.keys()) removedGlasses.add(index);
        if (outcome === "win") removeRemainingGlasses();
        departure = null;
      }
      if (fullGlass) {
        fullGlass = null;
        if (!transfer) board.removeAttribute("aria-busy");
        updateButtons();
      }
      rejection = null;
      lifts.clear();
      reveals.clear();
      if (selected !== null) lifts.set(selected, { from: 1, to: 1, start: 0 });
      if (transfer) {
        audio.stopPour();
        delete transfer.fullCueAt;
      }
      finishPour();
      if (wasResolving) settleBoard();
      draw();
    }
  }, { signal });

  const observer = new ResizeObserver(measure);
  observer.observe(board);
  getTubeArt().addEventListener("load", () => draw(), { signal });
  document.addEventListener("pointerdown", audio.start, { capture: true, signal });
  document.addEventListener("pointerup", audio.start, { capture: true, signal });
  document.addEventListener("keydown", audio.start, { capture: true, signal });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) audio.pause();
    else audio.start();
  }, { signal });
  window.addEventListener("pagehide", audio.pause, { signal });
  window.addEventListener("pageshow", audio.start, { signal });
  audio.start();
  void loadBoard();

  return () => {
    listeners.abort();
    observer.disconnect();
    if (frame !== null) cancelAnimationFrame(frame);
    if (resultScreen.open) resultScreen.close();
    audio.dispose();
  };
}
