import type { GlassEntrance, WaterTransfer } from "./water-motion";

interface PlaybackOptions { volume?: number; at?: number; duration?: number; loop?: boolean; pitch?: number; maxLateness?: number }

const garden = "/assets/home/color-sort/garden-party.wav";
const music = "/assets/home/color-sort/garden-loop.wav";
const pouring = "/assets/home/color-sort/sharbat-pour.wav";
const clink = "/assets/home/color-sort/glass-clink.wav";
const entry = "/assets/home/color-sort/glass-entry.wav";
const landing = "/assets/home/color-sort/glass-land.wav";
const colorReveal = "/assets/home/color-sort/color-reveal.wav";
const glassFull = "/assets/home/color-sort/glass-full.wav";

export function createWaterAudio(winClips: string[]) {
  let context: AudioContext | undefined;
  const requests = new AbortController();
  let backgroundGain: GainNode | undefined;
  let pendingEntrance: GlassEntrance | null = null;
  const buffers = new Map<string, Promise<AudioBuffer | null>>();
  const active = new Map<string, { source?: AudioBufferSourceNode }>();

  function setBackgroundVolume(volume: number) {
    if (!backgroundGain || !context) return;
    backgroundGain.gain.setTargetAtTime(volume, context.currentTime, .14);
  }

  function stop(channel: string) {
    const playback = active.get(channel);
    if (!playback) return;
    active.delete(channel);
    playback.source?.stop();
    if (channel === "win") setBackgroundVolume(1);
  }

  async function play(channel: string, clip: string, {
    volume = 1, at = performance.now(), duration, loop = false, pitch = 1, maxLateness = Infinity,
  }: PlaybackOptions = {}) {
    if (!context || !backgroundGain) return;
    stop(channel);
    const playback: { source?: AudioBufferSourceNode } = {};
    active.set(channel, playback);

    const buffer = await buffers.get(clip);
    if (active.get(channel) !== playback || !context || !backgroundGain) return;
    const delay = (at - performance.now()) / 1000;
    if (!buffer || (!loop && document.hidden) || delay < -maxLateness || (duration && delay <= -duration)) {
      active.delete(channel);
      return;
    }

    const source = context.createBufferSource();
    const gain = context.createGain();
    playback.source = source;
    source.buffer = buffer;
    source.loop = loop;
    const rate = duration ? buffer.duration / duration : pitch;
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    source.connect(gain);
    gain.connect(loop ? backgroundGain : context.destination);

    if (channel === "win") setBackgroundVolume(.4);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (active.get(channel) === playback) {
        active.delete(channel);
        if (channel === "win") setBackgroundVolume(1);
      }
    };
    const offset = duration ? rate * Math.max(0, -delay) : 0;
    source.start(context.currentTime + Math.max(0, delay), offset);
  }

  function scheduleEntrance() {
    if (!pendingEntrance || context?.state !== "running" || document.hidden) return;
    const { start, travel, count, stagger } = pendingEntrance;
    pendingEntrance = null;
    if (performance.now() > start + travel + (count - 1) * stagger + 50) return;
    play("entry", entry, { at: start, duration: travel / 1000, volume: .26, maxLateness: .14 });
    for (let order = 0; order < count; order++) {
      play(`land-${order}`, landing, {
        at: start + travel + order * stagger,
        volume: .31 + (order % 2) * .035,
        pitch: .94 + (order % 4) * .045,
        maxLateness: .05,
      });
    }
  }

  function resume() {
    if (context && !document.hidden) {
      scheduleEntrance();
      context.resume().then(scheduleEntrance).catch(() => {});
    }
  }

  function start() {
    if (document.hidden) return;
    if (!context) {
      const AudioContext = window.AudioContext;
      if (!AudioContext) return;
      try {
        context = new AudioContext();
      } catch {
        return;
      }
      backgroundGain = context.createGain();
      backgroundGain.connect(context.destination);

      const audioContext = context;
      for (const clip of [entry, landing, colorReveal, glassFull, garden, music, pouring, clink, ...winClips]) {
        const buffer = fetch(clip, { signal: requests.signal }).then(async response => {
          if (!response.ok) return null;
          return audioContext.decodeAudioData(await response.arrayBuffer());
        }).catch(() => null);
        buffers.set(clip, buffer);
      }
      play("garden", garden, { loop: true, volume: .26 });
      play("music", music, { loop: true, volume: .16 });
    }
    resume();
  }

  function stopTransient() {
    pendingEntrance = null;
    for (const channel of active.keys()) {
      if (channel !== "garden" && channel !== "music") stop(channel);
    }
  }

  return {
    start,
    dispose() {
      requests.abort();
      for (const channel of active.keys()) stop(channel);
      void context?.close().catch(() => {});
      context = undefined;
    },
    pause() {
      stopTransient();
      context?.suspend().catch(() => {});
    },
    stopTransient,
    stopPour() {
      stop("pour");
      stop("reveal");
      stop("full");
    },
    reject: () => play("clink", clink, { volume: .46 }),
    reveal: (at: number) => play("reveal", colorReveal, { at, volume: .24, maxLateness: .12 }),
    full: (at: number) => play("full", glassFull, { at, volume: .31, maxLateness: .12 }),
    enter(sequence: GlassEntrance) {
      pendingEntrance = sequence;
      scheduleEntrance();
    },
    pour(transfer: WaterTransfer, instant: boolean) {
      const at = instant ? performance.now() : transfer.start + transfer.liftTime + transfer.travelTime;
      const duration = (instant ? 280 : transfer.pourTime) / 1000;
      play("pour", pouring, { at, duration, volume: .55 });
    },
    win: (clip: string, at?: number) => play("win", clip, { at, volume: .8 }),
  };
}
