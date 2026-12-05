"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

import type { Color } from "@/modules/home/mini-games/color-sort/api/dto";
import { capacity } from "@/modules/home/mini-games/color-sort/constants/capacity";
import { hasMoves, isSortedTube, isWon, pourLiquid } from "@/modules/home/mini-games/color-sort/engine/puzzle";
import { getTubeArt } from "@/modules/home/mini-games/color-sort/engine/water-renderer";

import { BaristaFace, baristaScene, reactionArt, type Reaction } from "./barista-face";
import { interfaceCopy } from "./interface-copy";
import { DecorButton, Icon, Modal, Panel, Title } from "./interface";
import { boardForStage, cities, cityIndex, emptyProgress, firstStage, readProgress, stagesPerCity, totalStages, unlockedStage } from "./journey";
import { cafeMessages, cafeNumbers, type CafeLanguage } from "./messages";
import { Glass, PourAnimation, type Pour } from "./pour-animation";
import type { CafeOffer } from "./services";
import "./cafe-gard.css";

const art = "/assets/cafegard";
const cityArt = (index: number) => `${art}/ui/city-${index + 1}.webp`;
const audio = "/assets/home/color-sort";
const party = `${audio}/indoor-party.mp3`;
const skins = ["gold", "bright", "pressed", "teal", "red", "gray", "wood", "paper", "velvet", "order"];
const sounds = { start: "glass-entry.wav", select: "glass-clink.wav", pour: "sharbat-pour.wav", land: "glass-land.wav", filled: "glass-full.wav" } as const;
const routePoints = [[38.8, 79.1], [51.3, 71.1], [36.6, 63], [63.2, 54], [36.6, 45.2], [62.9, 37.3], [33.5, 28.9], [59.5, 21.5]] as const;
const perPage = 9;
type Screen = "loading" | "splash" | "lobby" | "route" | "levels" | "play" | "store";
type DialogName = "preview" | "win" | "stuck" | "settings" | "help" | "reward" | "purchase";

function preload(path: string) {
  const img = new Image();
  img.src = path;
  return img.decode();
}

function canContinue(board: Color[][]) {
  return hasMoves(board.map(tube => isSortedTube(tube) ? null : tube));
}

export function CafeGard({ initialBoard, language = "fa" }: { initialBoard: Color[][]; language?: CafeLanguage }) {
  const copy = cafeMessages[language];
  const ui = interfaceCopy[language];
  const n = (value: number) => cafeNumbers[language].format(value);
  const city = (index: number) => cities[index]![language === "fa" ? 0 : 1];
  const key = `cafe-hopping-progress-${language}`;

  const [screen, setScreen] = useState<Screen>("loading");
  const [loaded, setLoaded] = useState(0);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [progress, setProgress] = useState(emptyProgress);
  const [ready, setReady] = useState(false);
  const [isSystemReduced, setSystemReduced] = useState(false);
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [level, setLevel] = useState(1);
  const [chosenCity, setChosenCity] = useState(0);
  const [page, setPage] = useState(0);
  const [tubes, setTubes] = useState(initialBoard);
  const [selected, setSelected] = useState<number | null>(null);
  const [move, setMove] = useState<Pour | null>(null);
  const [transferred, setTransferred] = useState(false);
  const [invalid, setInvalid] = useState<{ index: number; count: number } | null>(null);
  const [message, setMessage] = useState(copy.guide);
  const [moves, setMoves] = useState(0);
  const [addedGlass, setAddedGlass] = useState(false);
  const [helpOrigin, setHelpOrigin] = useState<"stuck" | null>(null);
  const [reaction, setReaction] = useState<{ kind: Reaction } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [offers, setOffers] = useState<CafeOffer[]>([]);
  const [offer, setOffer] = useState<CafeOffer | null>(null);

  const playArea = useRef<HTMLDivElement>(null);
  const effect = useRef<HTMLAudioElement>(null);
  const ambience = useRef<HTMLAudioElement>(null);
  const servicePending = useRef(false);
  const currentLevel = unlockedStage(progress);
  const reducedMotion = isSystemReduced || progress.reducedMotion;

  useEffect(() => {
    setProgress(readProgress(key));
    setSystemReduced(matchMedia("(prefers-reduced-motion: reduce)").matches);
    setReady(true);
  }, [key]);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(key, JSON.stringify(progress)); } catch {}
  }, [key, progress, ready]);

  useEffect(() => {
    const images = [
      `${art}/icon.png`, `${art}/splash.png`, `${art}/lobby.png`, baristaScene, `${art}/ui/travel.webp`,
      ...skins.map(name => `${art}/ui/${name}.webp`),
    ];
    let active = true;
    setLoaded(0);
    setLoadFailed(false);
    const deadline = window.setTimeout(() => {
      if (!active) return;
      active = false;
      setLoadFailed(true);
    }, 12000);
    const jobs = [...images.map(preload), getTubeArt().decode(), document.fonts.ready];
    let count = 0;
    const min = new Promise(resolve => window.setTimeout(resolve, 420));
    void Promise.all([
      Promise.all(jobs.map(async job => {
        await job;
        if (active) setLoaded(Math.round(++count / jobs.length * 100));
      })),
      min,
    ]).then(() => { if (active) setScreen("splash"); })
      .catch(() => { if (active) setLoadFailed(true); })
      .finally(() => window.clearTimeout(deadline));
    return () => { active = false; window.clearTimeout(deadline); };
  }, [loadAttempt]);

  const sound = useCallback((name: keyof typeof sounds) => {
    const clip = effect.current;
    if (!clip || progress.muted) return;
    clip.src = `${audio}/${sounds[name]}`;
    void clip.play().catch(() => undefined);
  }, [progress.muted]);

  useEffect(() => {
    const clip = ambience.current;
    if (!clip) return;
    const sync = () => {
      clip.volume = dialog === "win" ? .19 : .38;
      if (screen !== "play" || progress.muted || document.hidden) clip.pause();
      else void clip.play().catch(() => undefined);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [screen, progress.muted, dialog]);

  function openLevels(index: number, requested = currentLevel) {
    const start = firstStage(index);
    const visible = Math.max(start, Math.min(start + stagesPerCity - 1, requested));
    setChosenCity(index);
    setLevel(visible);
    setPage(Math.floor((visible - start) / perPage));
    setDialog(null);
    setScreen("levels");
  }

  function start(next = level) {
    setLevel(next);
    setTubes(next === 1 ? initialBoard : boardForStage(next));
    setSelected(null);
    setMove(null);
    setTransferred(false);
    setInvalid(null);
    setReaction(null);
    setAddedGlass(false);
    setMessage(copy.guide);
    setMoves(0);
    setDialog(null);
    setScreen("play");
    if (!progress.muted) void ambience.current?.play().catch(() => undefined);
    sound("start");
  }

  const transfer = useCallback(() => {
    setTransferred(true);
    setReaction({ kind: "correct" });
    sound("pour");
  }, [sound]);

  const finish = useCallback(() => {
    if (!move) return;
    const next = move.after;
    const count = moves + 1;
    setTubes(next);
    setMoves(count);
    setMove(null);
    setTransferred(false);
    const filled = isSortedTube(next[move.destination]!);
    sound(filled ? "filled" : "land");
    if (isWon(next)) {
      const colors = next.filter(tube => tube.length).length;
      const stars = count <= colors + 2 ? 3 : count <= colors * 3 ? 2 : 1;
      setProgress(state => ({ ...state, stars: { ...state.stars, [level]: Math.max(state.stars[level] ?? 0, stars) } }));
      setReaction({ kind: "win" });
      setMessage(copy.victory);
      setDialog("win");
    } else if (!canContinue(next)) {
      setMessage(copy.noMoves);
      setDialog("stuck");
    } else {
      setMessage(filled ? copy.glassComplete : copy.guide);
    }
  }, [copy, level, move, moves, sound]);

  function reject(index: number, hint: string) {
    setInvalid(previous => ({ index, count: (previous?.count ?? 0) + 1 }));
    setReaction({ kind: "incorrect" });
    setMessage(hint);
    sound("select");
  }

  function choose(index: number) {
    if (move || dialog || screen !== "play") return;
    if (index === selected) {
      setSelected(null);
      setInvalid(null);
      setMessage(copy.guide);
      return;
    }
    const tube = tubes[index]!;
    if (selected === null) {
      if (!tube.length) { reject(index, copy.chooseFilled); return; }
      setInvalid(null);
      setSelected(index);
      setMessage(copy.destination);
      sound("select");
      return;
    }

    const next = pourLiquid(tubes, selected, index);
    if (next === tubes) { reject(index, tube.length === capacity ? copy.full : copy.destination); return; }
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
      source: selected, destination: index, amount: next[index]!.length - tube.length,
      color: tubes[selected]!.at(-1)!, before: tubes, after: next,
      origin: localRect(source), target: localRect(target),
    });
    setInvalid(null);
    setSelected(null);
    setMessage(copy.pouring);
  }

  function leaveGame() {
    setDialog(null);
    setScreen("lobby");
  }

  function openHelp(from: "stuck" | null) {
    if (move || addedGlass) return;
    setNotice("");
    setHelpOrigin(from);
    setDialog("help");
  }

  async function service(action: () => Promise<void>, fallback: string) {
    if (servicePending.current) return;
    servicePending.current = true;
    setBusy(true);
    setNotice("");
    try { await action(); } catch { setNotice(fallback); }
    finally { servicePending.current = false; setBusy(false); }
  }

  function watchReward() {
    if (addedGlass) return;
    void service(async () => {
      const result = await window.cafeHoppingServices?.rewardedGlass?.();
      if (result !== "earned") { setNotice(ui.adFailed); return; }
      setTubes(board => [...board, []]);
      setAddedGlass(true);
      setDialog("reward");
      setMessage(copy.guide);
    }, ui.adFailed);
  }

  function openStore() {
    setNotice("");
    setOffers([]);
    setOffer(null);
    setScreen("store");
  }

  function loadPrices() {
    void service(async () => {
      const bridge = window.cafeHoppingServices;
      const list = bridge?.purchase ? await bridge.getOffers?.() : [];
      const available = (list ?? []).filter(item => item.id && item.title && item.items && item.formattedPrice);
      if (!available.length) { setNotice(ui.storeUnavailable); return; }
      setOffers(available);
    }, ui.storeUnavailable);
  }

  function buy() {
    if (!offer) return;
    void service(async () => {
      const result = await window.cafeHoppingServices?.purchase?.(offer.id);
      if (result !== "purchased") { setNotice(ui.purchaseFailed); return; }
      setDialog(null);
      setNotice(ui.purchased);
    }, ui.purchaseFailed);
  }

  function toggleSound() {
    if (progress.muted) void ambience.current?.play().catch(() => undefined);
    else { effect.current?.pause(); ambience.current?.pause(); }
    setProgress(state => ({ ...state, muted: !state.muted }));
  }

  const first = firstStage(chosenCity);
  const pageCount = Math.ceil(stagesPerCity / perPage);
  const pageFirst = first + page * perPage;
  const stageNumbers = Array.from({length: Math.min(perPage, first + stagesPerCity - pageFirst)}, (_, index) => pageFirst + index);
  const shownTubes = move && transferred ? move.after : tubes;
  const visibleCity = cityIndex(currentLevel);
  const gameplayCity = cityIndex(level);
  const canDismissHelp = busy ? undefined : () => setDialog(helpOrigin);
  const nav = (
    <nav className="cafe-nav" aria-label={ui.navigate}>
      <DecorButton tone="teal" icon="home" aria-current={screen === "lobby" ? "page" : undefined} disabled={busy} onClick={leaveGame}>{ui.home}</DecorButton>
      <DecorButton tone="teal" icon="map" aria-current={screen === "route" ? "page" : undefined} disabled={busy} onClick={() => setScreen("route")}>{ui.route}</DecorButton>
      <DecorButton tone="red" icon="shop" aria-current={screen === "store" ? "page" : undefined} disabled={busy} onClick={openStore}>{ui.store}</DecorButton>
    </nav>
  );

  return (
    <div className="cafe-surround">
      <section className={`cafe-shell cafe-screen-${screen}`} lang={language} dir={language === "fa" ? "rtl" : "ltr"}
        aria-label={copy.title} data-screen={screen} data-reduced-motion={reducedMotion}>
        <audio ref={effect} preload="none" />
        <audio ref={ambience} src={party} loop preload="none" />

        {screen === "loading" && (
          <div className="cafe-entry cafe-loading">
            <img className="cafe-loading-icon" src={`${art}/icon.png`} alt="" />
            <Title>{copy.title}</Title>
            {loadFailed ? (
              <><p role="alert">{ui.loadingFailed}</p><DecorButton onClick={() => setLoadAttempt(value => value + 1)}>{ui.retry}</DecorButton></>
            ) : (
              <><progress max={100} value={loaded} aria-label={copy.loading} /><p role="status">{copy.loading}</p></>
            )}
          </div>
        )}
        {screen === "splash" && (
          <div className="cafe-entry cafe-splash">
            <Title>{copy.title}</Title>
            <Panel className="cafe-splash-action"><DecorButton onClick={leaveGame}>{ui.enter}</DecorButton></Panel>
          </div>
        )}
        {screen === "lobby" && (
          <div className="cafe-entry cafe-lobby"
            style={visibleCity ? { backgroundImage: `linear-gradient(180deg,#071d26b3,transparent 30%,#082129ed),url("${cityArt(visibleCity)}")` } : undefined}>
            <Title>{copy.title}</Title>
            <div className="cafe-menu-bottom">
              <Panel className="cafe-city-card">
                <img src={cityArt(visibleCity)} alt="" />
                <h2>{city(visibleCity)}</h2>
                <DecorButton onClick={() => openLevels(visibleCity)}>{ui.start}</DecorButton>
              </Panel>
              {nav}
            </div>
          </div>
        )}
        {screen === "route" && (
          <div className="cafe-entry cafe-route">
            <Title>{ui.route}</Title>
            <div className="cafe-route-nodes">
              {cities.map((_, index) => {
                const [x, y] = routePoints[index]!;
                const locked = firstStage(index) > currentLevel;
                return (
                  <button key={index} type="button" className="cafe-route-node" style={{ "--x": `${x}%`, "--y": `${y}%` } as CSSProperties}
                    disabled={locked} aria-current={index === visibleCity ? "step" : undefined}
                    aria-label={`${city(index)}، ${locked ? ui.locked : ui.available}`} onClick={() => openLevels(index)}>
                    <b>{locked ? <Icon name="lock" /> : n(index + 1)}</b><span>{city(index)}</span>
                  </button>
                );
              })}
            </div>
            <div className="cafe-menu-bottom">
              <DecorButton onClick={() => openLevels(visibleCity)}>{ui.continue}</DecorButton>
              {nav}
            </div>
          </div>
        )}
        {screen === "levels" && (
          <div className="cafe-entry cafe-levels"
            style={chosenCity ? { backgroundImage: `linear-gradient(180deg,#071d2677,transparent 30%,#082129ed),url("${cityArt(chosenCity)}")` } : undefined}>
            <header><DecorButton tone="teal" icon="back" className="icon-control" aria-label={ui.back} onClick={() => setScreen("route")} /><Title>{city(chosenCity)}</Title></header>
            <Panel className="cafe-level-panel">
              <h2>{ui.chooseStage}</h2>
              <p>{ui.stageRange(n(first), n(first + stagesPerCity - 1))}</p>
              <div className="cafe-stage-grid" aria-label={ui.chooseStage}>
                {stageNumbers.map(stage => {
                  const stars = progress.stars[stage] ?? 0;
                  const locked = stage > currentLevel;
                  return (
                    <DecorButton key={stage} tone={stage === level ? "gold" : "teal"} className="stage-button"
                      disabled={locked} aria-pressed={stage === level}
                      aria-label={`${ui.level(n(stage))}، ${locked ? ui.locked : stars ? ui.completed : stage === currentLevel ? ui.current : ui.available}`}
                      onClick={() => setLevel(stage)}>
                      <strong>{n(stage)}</strong>
                      {locked ? <Icon name="lock" /> : <small aria-hidden="true">{"★".repeat(stars)}{"☆".repeat(3 - stars)}</small>}
                    </DecorButton>
                  );
                })}
              </div>
              <div className="cafe-pagination">
                <DecorButton tone="teal" icon="back" className="icon-control" aria-label={ui.stagePages(n(page), n(pageCount))}
                  disabled={page === 0} onClick={() => setPage(value => value - 1)} />
                <span>{ui.stagePages(n(page + 1), n(pageCount))}</span>
                <DecorButton tone="teal" icon="next" className="icon-control" aria-label={ui.stagePages(n(page + 2), n(pageCount))}
                  disabled={page >= pageCount - 1} onClick={() => setPage(value => value + 1)} />
              </div>
              <DecorButton disabled={!stageNumbers.includes(level) || level > currentLevel} onClick={() => setDialog("preview")}>{ui.start}</DecorButton>
            </Panel>
          </div>
        )}
        {screen === "play" && (
          <div className="cafe-play" ref={playArea} style={gameplayCity ? undefined : { backgroundImage: `url("${baristaScene}")` }}>
            {gameplayCity ? (
              <img className="cafe-city-backdrop" src={cityArt(gameplayCity)} alt="" />
            ) : <BaristaFace cue={reaction} />}
            <header className="cafe-hud">
              <DecorButton tone="teal" icon="back" className="icon-control" onClick={leaveGame} disabled={!!move} aria-label={ui.back} />
              <div className="cafe-stage"><strong>{ui.level(n(level))}</strong><span>{city(gameplayCity)}</span></div>
              <DecorButton tone="teal" icon={progress.muted ? "mute" : "gear"} className="icon-control"
                onClick={() => setDialog("settings")} disabled={!!move} aria-label={ui.settings} />
            </header>
            <div className="cafe-board" role="group" aria-label={copy.board}
              style={{ "--columns": Math.ceil(shownTubes.length / 2) } as CSSProperties}>
              {[0, 1].map(row => {
                const split = Math.ceil(shownTubes.length / 2);
                return (
                  <div className="cafe-board-row" key={row}>
                    {shownTubes.slice(row === 0 ? 0 : split, row === 0 ? split : undefined).map((tube, offset) => {
                      const index = row * split + offset;
                      const filled = isSortedTube(tube);
                      const changed = transferred && move?.destination === index;
                      return (
                        <button key={index} type="button" data-glass={index}
                          className={`cafe-cup${selected === index ? " is-selected" : ""}${filled ? " is-filled" : ""}${move?.source === index ? " is-in-flight" : ""}${move?.destination === index ? " is-destination" : ""}`}
                          aria-label={[`${copy.glass} ${n(index + 1)}`, ...(filled ? [copy.complete] : []), [...tube].reverse().map(layer => copy.colors[layer]).join(copy.separator) || copy.empty].join(copy.separator)}
                          aria-pressed={selected === index} disabled={!!move || filled} onClick={() => choose(index)}>
                          {invalid?.index === index && <span key={invalid.count} className="cafe-invalid" aria-hidden="true" />}
                          <Glass layers={tube} added={changed ? move.amount : 0} reducedMotion={reducedMotion} />
                          {filled && <span className="cafe-complete-mark"><Icon name="tick" /></span>}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
            <footer className="cafe-actions">
              <p role="status">{message}</p>
              <div>
                <DecorButton tone="teal" icon="plus" onClick={() => openHelp(null)} disabled={!!move || addedGlass}>{ui.extra}</DecorButton>
                <DecorButton icon="restart" onClick={() => start()} disabled={!!move}>{ui.restart}</DecorButton>
              </div>
            </footer>
            {move && <PourAnimation move={move} transferred={transferred} reducedMotion={reducedMotion} onTransfer={transfer} onFinish={finish} />}
          </div>
        )}
        {screen === "store" && (
          <div className="cafe-entry cafe-store">
            <Title>{ui.store}</Title>
            <Panel tone="velvet" className="cafe-shop-card">
              <h2>{ui.pack}</h2><img className="cafe-tray" src={`${art}/ui/order.webp`} alt="" />
              {offers.length ? offers.map(item => (
                <DecorButton key={item.id} disabled={busy} onClick={() => { setNotice(""); setOffer(item); setDialog("purchase"); }}>{item.title} · {item.formattedPrice}</DecorButton>
              )) : <DecorButton disabled={busy} onClick={loadPrices}>{busy ? ui.waiting : ui.prices}</DecorButton>}
              {!dialog && notice && <p role="status">{notice}</p>}
            </Panel>
            {nav}
          </div>
        )}

        {dialog === "preview" && (
          <Modal title={level === 1 ? copy.firstOrder : ui.order(n(level))} dismiss={() => setDialog(null)}>
            <img className="cafe-medallion" src={`${art}/icon.png`} alt="" />
            <p>{copy.objective}</p>
            <DecorButton onClick={() => start()} autoFocus>{ui.play}</DecorButton>
            <DecorButton tone="teal" onClick={() => setDialog(null)}>{ui.back}</DecorButton>
          </Modal>
        )}
        {dialog === "win" && (
          <Modal title={copy.victory} tone="paper">
            <span className="cafe-result-seal"><Icon name="tick" /></span>
            <p className="cafe-stars" aria-label={n(progress.stars[level] ?? 0)}>{"★".repeat(progress.stars[level] ?? 0)}</p>
            <p>{ui.moveCount(n(moves))}</p>
            <img className="cafe-tray" src={`${art}/ui/order.webp`} alt="" />
            <DecorButton autoFocus onClick={() => level < totalStages ? start(level + 1) : leaveGame()}>{level < totalStages ? ui.nextStage : ui.done}</DecorButton>
            <DecorButton tone="teal" onClick={leaveGame}>{copy.lobby}</DecorButton>
          </Modal>
        )}
        {dialog === "stuck" && (
          <Modal title={ui.stuck}>
            <div className="cafe-dialog-glass cafe-dialog-pair"><Glass layers={[]} /><Glass layers={[]} /></div>
            <DecorButton onClick={() => start()} autoFocus>{ui.retry}</DecorButton>
            <DecorButton tone="teal" onClick={leaveGame}>{copy.lobby}</DecorButton>
            {!addedGlass && <DecorButton tone="teal" icon="plus" onClick={() => openHelp("stuck")}>{ui.extra}</DecorButton>}
          </Modal>
        )}
        {dialog === "settings" && (
          <Modal title={ui.settings} dismiss={() => setDialog(null)}>
            <button type="button" role="switch" className="cafe-switch" aria-checked={!progress.muted} onClick={toggleSound}>
              <Icon name={progress.muted ? "mute" : "sound"} />{ui.sound}<span aria-hidden="true" />
            </button>
            <button type="button" role="switch" className="cafe-switch" aria-checked={reducedMotion} disabled={isSystemReduced}
              onClick={() => setProgress(state => ({ ...state, reducedMotion: !state.reducedMotion }))}>
              <Icon name="motion" />{ui.reduced}<span aria-hidden="true" />
            </button>
            <DecorButton onClick={() => setDialog(null)} autoFocus>{ui.resume}</DecorButton>
          </Modal>
        )}
        {dialog === "help" && (
          <Modal title={ui.offer} dismiss={canDismissHelp}>
            <div className="cafe-dialog-glass"><Glass layers={[]} /></div>
            {notice && <p role="status">{notice}</p>}
            <DecorButton onClick={watchReward} disabled={busy || addedGlass}>{busy ? ui.waiting : ui.watch}</DecorButton>
            <DecorButton tone="teal" disabled={busy} onClick={() => setDialog(helpOrigin)}>{ui.skip}</DecorButton>
          </Modal>
        )}
        {dialog === "reward" && (
          <Modal title={ui.granted} tone="paper">
            <span className="cafe-result-seal"><Icon name="tick" /></span>
            <div className="cafe-dialog-glass"><Glass layers={[]} /></div>
            <DecorButton onClick={() => setDialog(null)} autoFocus>{ui.resume}</DecorButton>
          </Modal>
        )}
        {dialog === "purchase" && offer && (
          <Modal title={offer.title} tone="velvet" dismiss={busy ? undefined : () => setDialog(null)}>
            <p>{offer.items}</p><p>{offer.formattedPrice}</p>
            {notice && <p role="status">{notice}</p>}
            <DecorButton onClick={buy} disabled={busy}>{busy ? ui.waiting : ui.purchase}</DecorButton>
            <DecorButton tone="teal" onClick={() => setDialog(null)} disabled={busy}>{ui.back}</DecorButton>
          </Modal>
        )}
      </section>
    </div>
  );
}
