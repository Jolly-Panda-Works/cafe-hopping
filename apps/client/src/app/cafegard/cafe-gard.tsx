"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { Color } from "@/modules/home/mini-games/color-sort/api/dto";
import { capacity } from "@/modules/home/mini-games/color-sort/constants/capacity";
import { hasMoves, isSortedTube, isWon, pourLiquid } from "@/modules/home/mini-games/color-sort/engine/puzzle";

import { colorNames, Glass, PourAnimation, type Pour } from "./pour-animation";
import "./cafe-gard.css";

const assets = "/assets/cafegard";
const audioFiles = "/assets/home/color-sort";
const numbers = new Intl.NumberFormat("fa-IR");
const guide = "اول لیوان مبدأ را انتخاب کن.";
const destinationGuide = "حالا یک لیوان خالی یا با رنگ بالایی یکسان را انتخاب کن.";
const sounds = {
  start: "glass-entry.wav",
  select: "glass-clink.wav",
  pour: "sharbat-pour.wav",
  land: "glass-land.wav",
  filled: "glass-full.wav",
} as const;
type Sound = keyof typeof sounds;
type Screen = "loading" | "splash" | "lobby" | "play" | "win";

function preloadImage(url: string) {
  const image = new Image();
  image.src = url;
  return image.decode().catch(() => undefined);
}

function Logo() {
  return (
    <div className="cafe-logo">
      <img src={`${assets}/icon.png`} alt="" width={100} height={100} />
      <h1>کافه‌گردی</h1>
    </div>
  );
}

export function CafeGard({ initialBoard }: { initialBoard: Color[][] }) {
  const [screen, setScreen] = useState<Screen>("loading");
  const [tubes, setTubes] = useState(initialBoard);
  const [selected, setSelected] = useState<number | null>(null);
  const [move, setMove] = useState<Pour | null>(null);
  const [transferred, setTransferred] = useState(false);
  const [invalid, setInvalid] = useState<{ index: number; count: number } | null>(null);
  const [message, setMessage] = useState(guide);
  const [moves, setMoves] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [muted, setMuted] = useState(false);

  const playArea = useRef<HTMLDivElement>(null);
  const currentAudio = useRef<HTMLAudioElement>(null);

  const sound = useCallback((name: Sound) => {
    const audio = currentAudio.current;
    if (!audio || muted) return;
    audio.src = `${audioFiles}/${sounds[name]}`;
    void audio.play().catch(() => undefined);
  }, [muted]);

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => {
      if (active) setScreen("splash");
    }, 3500);
    const minimum = window.setTimeout(() => {
      void Promise.all([
        preloadImage(`${assets}/icon.png`),
        preloadImage(`${assets}/tehran.png`),
        preloadImage(`${assets}/hand.png`),
        document.fonts.ready,
      ]).then(() => {
        if (!active) return;
        window.clearTimeout(timeout);
        setScreen(current => current === "loading" ? "splash" : current);
      });
    }, 450);
    return () => {
      active = false;
      window.clearTimeout(minimum);
      window.clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    if (screen !== "splash") return;
    const timer = window.setTimeout(() => setScreen("lobby"), 1550);
    return () => window.clearTimeout(timer);
  }, [screen]);

  function start() {
    setTubes(initialBoard);
    setSelected(null);
    setMove(null);
    setTransferred(false);
    setInvalid(null);
    setMessage(guide);
    setMoves(0);
    setScreen("play");
    sound("start");
  }

  const transfer = useCallback(() => {
    setTransferred(true);
    sound("pour");
  }, [sound]);

  const finish = useCallback(() => {
    if (!move) return;
    const next = move.after;
    const won = isWon(next);
    setTubes(next);
    setMoves(count => count + 1);
    setMove(null);
    setTransferred(false);
    const filled = isSortedTube(next[move.destination]!);
    sound(filled ? "filled" : "land");
    if (won) {
      setCompleted(true);
      setScreen("win");
      setMessage("آفرین! مرحلهٔ اول را کامل کردی.");
    } else if (!hasMoves(next.map(tube => isSortedTube(tube) ? null : tube))) {
      setMessage("حرکت مجازی باقی نمانده. مرحله را از نو شروع کن.");
    } else {
      setMessage(filled ? "یک لیوان کامل شد! لیوان بعدی را انتخاب کن." : guide);
    }
  }, [move, sound]);

  function reject(index: number, hint: string) {
    setInvalid(previous => ({ index, count: (previous?.count ?? 0) + 1 }));
    setMessage(hint);
  }

  function choose(index: number) {
    if (move || screen !== "play") return;
    if (index === selected) {
      setSelected(null);
      setMessage(guide);
      return;
    }

    const tube = tubes[index]!;
    if (selected === null) {
      if (!tube.length) {
        reject(index, "اول یک لیوان رنگی را بردار.");
        return;
      }
      setInvalid(null);
      setSelected(index);
      setMessage(destinationGuide);
      sound("select");
      return;
    }

    const next = pourLiquid(tubes, selected, index);
    if (next === tubes) {
      reject(index, tube.length === capacity ? "این لیوان پر است. مقصد دیگری را انتخاب کن." : destinationGuide);
      return;
    }

    const board = playArea.current;
    const source = board?.querySelector(`[data-glass="${selected}"] .cafe-glass`);
    const target = board?.querySelector(`[data-glass="${index}"] .cafe-glass`);
    if (!board || !source || !target) return;
    const bounds = board.getBoundingClientRect();
    const localRect = (element: Element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x: x - bounds.x, y: y - bounds.y, width, height };
    };

    setMove({
      source: selected,
      destination: index,
      amount: next[index]!.length - tube.length,
      color: tubes[selected]!.at(-1)!,
      before: tubes,
      after: next,
      origin: localRect(source),
      target: localRect(target),
    });
    setInvalid(null);
    setSelected(null);
    setMessage("در حال ریختن نوشیدنی…");
  }

  const inGame = screen === "play" || screen === "win";
  const shownTubes = move && transferred ? move.after : tubes;

  return (
    <div className="cafe-surround">
      <section className={`cafe-shell cafe-screen-${screen}`} aria-label="کافه‌گردی" data-screen={screen}>
        <audio ref={currentAudio} preload="none" />
        {screen === "loading" && (
          <div className="cafe-intro" role="status">
            <Logo />
            <div className="cafe-loader" aria-hidden="true"><span /><span /><span /></div>
            <p>در حال آماده‌کردن کافه…</p>
          </div>
        )}
        {screen === "splash" && (
          <button type="button" className="cafe-intro cafe-splash" onClick={() => setScreen("lobby")} aria-label="ورود به لابی">
            <Logo />
          </button>
        )}
        {screen === "lobby" && (
          <div className="cafe-lobby">
            <Logo />
            <div className="cafe-lobby-card">
              <span className="cafe-city">تهران</span>
              <h2>اولین سفارش</h2>
              <p>{completed ? "مرحلهٔ اول را کامل کردی." : "رنگ‌ نوشیدنی‌ها را در لیوان‌های جدا جمع کن."}</p>
              <button type="button" className="cafe-primary" onClick={start}>
                {completed ? "دوباره بازی کن" : "شروع مرحلهٔ اول"}
              </button>
            </div>
          </div>
        )}
        {inGame && (
          <div className="cafe-play" ref={playArea} inert={screen === "win"}>
            <header className="cafe-hud">
              <button type="button" className="cafe-pill" onClick={() => setScreen("lobby")} disabled={!!move}>لابی</button>
              <div className="cafe-stage"><strong>مرحلهٔ ۱</strong><span>تهران</span></div>
              <button
                type="button" className="cafe-pill"
                onClick={() => {
                  if (!muted) currentAudio.current?.pause();
                  setMuted(value => !value);
                }}
                aria-pressed={muted} disabled={!!move}
              >{muted ? "وصل صدا" : "قطع صدا"}</button>
            </header>
            <div className="cafe-board" role="group" aria-label="لیوان‌های مرحله">
              {shownTubes.map((tube, index) => {
                const filled = isSortedTube(tube);
                const changed = transferred && move?.destination === index;
                const colors = [...tube].reverse().map(layer => colorNames[layer]).join("، ");
                return (
                  <button
                    key={index}
                    type="button"
                    data-glass={index}
                    className={`cafe-cup${selected === index ? " is-selected" : ""}${filled ? " is-filled" : ""}${move?.source === index ? " is-in-flight" : ""}`}
                    aria-label={`لیوان ${numbers.format(index + 1)}، ${filled ? "کامل، " : ""}${colors || "خالی"}`}
                    aria-pressed={selected === index}
                    disabled={!!move || filled || screen === "win"}
                    onClick={() => choose(index)}
                  >
                    {invalid?.index === index && <span key={invalid.count} className="cafe-invalid" aria-hidden="true" />}
                    <Glass layers={tube} added={changed ? move.amount : 0} />
                    {filled && <span className="cafe-complete-mark" aria-hidden="true">✓</span>}
                  </button>
                );
              })}
            </div>
            <footer className="cafe-actions">
              <p aria-live="polite" role="status">{message}</p>
              <button className="cafe-pill" type="button" onClick={start} disabled={!!move || screen === "win"}>از نو</button>
            </footer>
            {move && <PourAnimation move={move} transferred={transferred} onTransfer={transfer} onFinish={finish} />}
          </div>
        )}
        {screen === "win" && (
          <div className="cafe-victory" role="dialog" aria-modal="true" aria-labelledby="cafe-win-title">
            <div className="cafe-confetti" aria-hidden="true">
              {Array.from({ length: 18 }, (_, index) => <i key={index} style={{ "--i": index } as React.CSSProperties} />)}
            </div>
            <div className="cafe-victory-card">
              <img src={`${assets}/icon.png`} alt="" width={104} height={104} />
              <h2 id="cafe-win-title">سفارش آماده شد!</h2>
              <p>مرحلهٔ اول را با {numbers.format(moves)} حرکت کامل کردی.</p>
              <button type="button" className="cafe-primary" onClick={() => setScreen("lobby")} autoFocus>بازگشت به لابی</button>
              <button type="button" className="cafe-pill" onClick={start}>بازی دوباره</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
