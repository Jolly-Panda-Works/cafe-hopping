"use client";

import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";

import type { Color } from "@/modules/home/mini-games/color-sort/api/dto";
import { capacity } from "@/modules/home/mini-games/color-sort/constants/capacity";
import { hasMoves, isSortedTube, isWon, pourLiquid } from "@/modules/home/mini-games/color-sort/engine/puzzle";
import { getTubeArt } from "@/modules/home/mini-games/color-sort/engine/water-renderer";

import { LobbyInterior, CityScene, cityAssets } from "./city-scenes";
import { interfaceCopy } from "./interface-copy";
import { WarningPopup, DecorButton, Icon, Modal, Title } from "./interface";
import { boardForStage, cities, cityIndex, emptyProgress, firstStage, readProgress, stagesPerCity, totalStages, unlockedStage } from "./journey";
import { cafeMessages, cafeNumbers, type CafeLanguage } from "./messages";
import { Glass, PourAnimation, type Pour } from "./pour-animation";
import { SceneTransitionManager } from "./scene-transition-manager";
import { getTestGlass, glassSets, type GlassSet } from "./glass-test";
import type { CafeOffer } from "./services";
import "./cafe-gard.css";
import "./scene-transition.css";

import { packs, adLimit, adReward, dayKey, remainingAds, creditAd, winStage, stageReward, equipSet, glassPrices } from "./economy";
import "./coins.css";
import { GameHeader, headerImages, type ShopTab } from "./game-header";

const art = "/assets/cafegard";
const sceneArt = (name: string) => `${art}/scenes/${name}.webp`;
const settingsArt = (name: string) => `${art}/scenes/settings-${name}.png`;
const extraGlassCost = 50;
const coinArt = (index: number) => sceneArt("coins-" + (index + 1));
const glassNamesEn = ["Classic", "Tulip", "Cut crystal", "Fluted", "Octagonal", "Blue tile", "Rose", "Double wall", "Stemmed", "Hammered"] as const;
const sampleDrink: Color[] = Array(capacity).fill("apple");
const emptyDrink: Color[] = [];
const ticketArt = (index: number) => sceneArt(`ticket-${cities[index]![2]}`);
const garnish = (color: Color) => "/assets/cafegard/garnish/" + color + ".webp";
const garnishColors: Color[] = ["apple", "pear", "grapes", "lime", "orange", "blue"];

function Fruit({ color, set }: { color: Color; set: GlassSet }) {
  const art = getTestGlass(set);
  const ratio = art.naturalWidth / art.naturalHeight || .55;
  const scale = Math.min(1, ratio / .55);
  const top = 1 - .95 * Math.min(1, .55 / ratio);
  return <img className="cafe-fruit" alt="" src={garnish(color)}
    style={{ width: scale * 69 + "%", left: (50 - scale * 30) + "%", top: top * 100 + "%" }} />;
}

const audio = "/assets/home/color-sort";
const party = `${audio}/indoor-party.mp3`;
const skins = ["gold", "bright", "pressed", "teal", "red", "gray"];
const sounds = { start: "glass-entry.wav", select: "glass-clink.wav", pour: "sharbat-pour.wav", land: "glass-land.wav", filled: "glass-full.wav" } as const;
type Screen = "intro" | "loading" | "lobby" | "complete" | "route" | "play" | "store" | "win" | "loss";
type DialogName = "settings" | "help" | "reward" | "purchase" | "warning";
type BoardMotion = "enter" | "exit" | null;
const entryDuration = 480;
const exitDuration = 230;

function preload(path: string) {
  const img = new Image();
  img.src = path;
  return img.decode();
}

async function preloadAudio(path: string, signal: AbortSignal) {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response.blob();
}

function canContinue(board: Color[][]) {
  return hasMoves(board.map(tube => isSortedTube(tube) ? null : tube));
}

export function CafeGard({ initialBoard, language = "fa" }: { initialBoard: Color[][]; language?: CafeLanguage }) {
  const copy = cafeMessages[language];
  const ui = interfaceCopy[language];
  const n = (value: number) => cafeNumbers[language].format(value);
  const city = (index: number) => cities[index]![language === "fa" ? 0 : 1];
  const [glassTest, setGlassTest] = useState<boolean | null>(null);
  const [glassSet, setGlassSet] = useState<GlassSet>("classic");
  const previewCity = typeof window !== "undefined" && location.hostname === "127.0.0.1"
    ? cities.findIndex(([, , id]) => id === new URLSearchParams(location.search).get("city-test")) : -1;
  const key = `cafe-hopping-progress-${language}${glassTest ? "-glass-test" : ""}`;

  const [screen, setScreen] = useState<Screen>("intro");
  const [studioLogoReady, setStudioLogoReady] = useState(false);
  const [loaded, setLoaded] = useState(0);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [progress, setProgress] = useState(emptyProgress);
  const activeGlassSet = glassTest ? glassSet : progress.equippedGlassSet;
  const [ready, setReady] = useState(false);
  const [isSystemReduced, setSystemReduced] = useState(false);
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [level, setLevel] = useState(1);
  const [boardMotion, setBoardMotion] = useState<BoardMotion>(null);
  const [attempt, setAttempt] = useState(0);
  const [tubes, setTubes] = useState(initialBoard);
  const [selected, setSelected] = useState<number | null>(null);
  const [pours, setPours] = useState<Pour[]>([]);
  // Keep the latest logical board even when animations land out of order.
  const batch = useRef({ active: new Set<Pour>(), board: initialBoard, count: 0 });
  const [invalid, setInvalid] = useState<{ index: number; count: number } | null>(null);
  const [message, setMessage] = useState(copy.guide);
  const [addedGlass, setAddedGlass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [storeOrigin, setStoreOrigin] = useState<Screen>("lobby");
  const [shopTab, setShopTab] = useState<ShopTab>("glasses");
  const [fruitPreview, setFruitPreview] = useState<Color>("apple");
  const coinShop = shopTab === "coins";
  const [reward, setReward] = useState(0);
  const [today, setToday] = useState(dayKey);
  const fa = language === "fa";
  const coins = (amount: number) => n(amount) + (fa ? " سکه" : " coins");
  const insufficient = fa ? "سکه کافی نیست." : "Not enough coins.";
  useEffect(() => {
    if (!coinShop || screen !== "store") return;
    const timer = window.setInterval(() => setToday(dayKey()), 15000);
    return () => window.clearInterval(timer);
  }, [coinShop, screen]);
  const [offers, setOffers] = useState<CafeOffer[]>([]);
  const [offer, setOffer] = useState<CafeOffer | null>(null);
  const [previewSet, setPreviewSet] = useState<GlassSet>("classic");

  const playArea = useRef<HTMLDivElement>(null);
  const sceneLayer = useRef<HTMLDivElement>(null);
  const sceneOverlay = useRef<HTMLDivElement>(null);
  const transitionManager = useRef<SceneTransitionManager | null>(null);
  const whipFilter = useId();
  const effect = useRef<HTMLAudioElement>(null);
  const ambience = useRef<HTMLAudioElement>(null);
  const audioUrls = useRef(new Map<string, string>());
  const servicePending = useRef(false);
  const currentLevel = unlockedStage(progress);
  const destination = cityIndex(currentLevel);
  const travelPending = destination > progress.arrivedCity;
  const homeScreen = travelPending || (progress.stars[totalStages] && !progress.finalSeen) ? "complete" : "lobby";
  const reducedMotion = isSystemReduced || progress.reducedMotion;
  const showStudioIntro = screen === "intro";

  useEffect(() => {
    setGlassTest(location.hostname === "127.0.0.1" &&
      new URLSearchParams(location.search).get("glass-test") === "1");
  }, []);

  useEffect(() => {
    if (!sceneLayer.current || !sceneOverlay.current) return;
    const manager = new SceneTransitionManager(sceneLayer.current, sceneOverlay.current, {
      halfDurationMs: exitDuration,
      peakFilter: `url("#${whipFilter}")`,
      reducedMotion: () => reducedMotion,
    });
    transitionManager.current = manager;
    return () => { manager.dispose(); transitionManager.current = null; };
  }, [reducedMotion, whipFilter]);

  const changeScene = useCallback((commit: () => void) => {
    const manager = transitionManager.current;
    if (manager) void manager.transitionTo(() => flushSync(commit));
    else commit();
  }, []);

  useEffect(() => {
    if (glassTest === null) return;
    setProgress(previewCity < 0 ? readProgress(key) : {
      ...emptyProgress, arrivedCity: previewCity,
      stars: Object.fromEntries(Array.from({ length: firstStage(previewCity + 1) - 1 }, (_, i) => [i + 1, 3])),
    });
    setSystemReduced(matchMedia("(prefers-reduced-motion: reduce)").matches);
    setReady(true);
  }, [glassTest, key, previewCity]);
  useEffect(() => {
    if (!ready || previewCity >= 0) return;
    try { localStorage.setItem(key, JSON.stringify(progress)); } catch {}
  }, [key, progress, ready, previewCity]);

  useEffect(() => {
    if (showStudioIntro) return;
    const images = [
      ...["loading", "loading-plaque", "counter", "counter-phone",
        "ticket-play", "nav-home", "nav-shop",
        "barista-win", "barista-loss", "bundle"].map(sceneArt),
      ...["settings-track", "settings-thumb", "settings-title", "warning-frame", "warning-confirm"].map(sceneArt),
      ...["frame", "close", "restart", "vibration", "sound", "motion"].map(settingsArt),
      ...["frame", "video", "coin"].map(name => art + "/scenes/extra-glass-" + name + ".png"),
      ...skins.map(name => `${art}/ui/${name}.webp`),
      ...cities.map((_, index) => ticketArt(index)),
      ...headerImages, sceneArt("wallet"), sceneArt("coin-panel"), sceneArt("coin-banner"), ...cityAssets, ...packs.map((_, i) => coinArt(i)),
    ];
    let active = true;
    setLoaded(0);
    setLoadFailed(false);
    const downloads = new AbortController();
    const urls = audioUrls.current;
    const deadline = window.setTimeout(() => {
      if (!active) return;
      active = false;
      downloads.abort();
      setLoadFailed(true);
    }, 30000);
    const jobs = [
      ...images.map(preload),
      ...garnishColors.map(color => preload(garnish(color))),
      getTubeArt().decode(),
      ...glassSets.map(([set]) => getTestGlass(set).decode()),
      document.fonts.load('400 24px "SH Blabeloo"', "کافه‌گردی"),
      document.fonts.load('400 24px "Mikhak"', "Cafe 0123456789 ۰۱۲۳۴۵۶۷۸۹"),
      ...[party, ...Object.values(sounds).map(file => `${audio}/${file}`)]
        .map(async path => {
          const blob = await preloadAudio(path, downloads.signal);
          if (active) urls.set(path, URL.createObjectURL(blob));
        }),
    ];
    let count = 0;
    const min = new Promise(resolve => window.setTimeout(resolve, 950));
    let finishTimer: number | undefined;
    void Promise.all([
      Promise.all(jobs.map(async job => {
        await job;
        if (active) setLoaded(Math.round(++count / jobs.length * 100));
      })),
      min,
    ]).then(() => {
      if (active) finishTimer = window.setTimeout(() => {
        const saved = readProgress(key);
        setScreen(previewCity >= 0 || cityIndex(unlockedStage(saved)) > saved.arrivedCity ||
          (saved.stars[totalStages] && !saved.finalSeen) ? "complete" : "lobby");
      }, 200);
    })
      .catch(() => {
        if (!active) return;
        active = false;
        downloads.abort();
        setLoadFailed(true);
      })
      .finally(() => window.clearTimeout(deadline));
    return () => {
      active = false;
      downloads.abort();
      window.clearTimeout(deadline);
      window.clearTimeout(finishTimer);
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, [glassTest, key, loadAttempt, showStudioIntro, previewCity]);

  const sound = useCallback((name: keyof typeof sounds) => {
    const clip = effect.current;
    if (!clip || progress.muted) return;
    const url = audioUrls.current.get(`${audio}/${sounds[name]}`);
    if (!url) return;
    clip.src = url;
    void clip.play().catch(() => undefined);
  }, [progress.muted]);

  useEffect(() => {
    const clip = ambience.current;
    if (!clip) return;
    const sync = () => {
      clip.volume = boardMotion === "exit" ? .19 : .38;
      if (screen !== "play" || progress.muted || document.hidden) clip.pause();
      else void clip.play().catch(() => undefined);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [screen, progress.muted, boardMotion]);

  useEffect(() => {
    if (!boardMotion) return;
    if (boardMotion === "exit") {
      changeScene(() => {
        setBoardMotion(null);
        setScreen(level % stagesPerCity === 0 ? "complete" : "win");
      });
      return;
    }
    const timer = window.setTimeout(() => {
      setBoardMotion(null);
    }, reducedMotion ? 0 : entryDuration);
    return () => window.clearTimeout(timer);
  }, [attempt, boardMotion, changeScene, reducedMotion, level]);

  function start(next = level) {
    changeScene(() => {
      setReward(0);
      setLevel(next);
      setTubes(next === 1 ? initialBoard : boardForStage(next));
      setSelected(null);
      batch.current = { active: new Set(), board: initialBoard, count: 0 };
      setPours([]);
      setInvalid(null);
      setAttempt(value => value + 1);
      setBoardMotion("enter");
      setAddedGlass(false);
      setMessage(copy.guide);
      setDialog(null);
      setScreen("play");
    });
    if (!progress.muted) void ambience.current?.play().catch(() => undefined);
    sound("start");
  }

  const transfer = useCallback(() => {
    sound("pour");
  }, [sound]);

  const finish = useCallback((move: Pour) => {
    const { active, board: next, count } = batch.current;
    if (!active.delete(move)) return;
    setPours([...active]);
    const filled = isSortedTube(next[move.destination]!);
    sound(filled ? "filled" : "land");
    if (active.size) return;
    if (isWon(next)) {
      const colors = next.filter(tube => tube.length).length;
      const stars = count <= colors + 2 ? 3 : count <= colors * 3 ? 2 : 1;
      setReward(progress.stars[level] ? 0 : stageReward(level));
      setProgress(state => winStage(state, level, stars));
      setMessage(copy.victory);
      setBoardMotion("exit");
    } else if (!canContinue(next)) {
      setMessage(copy.noMoves);
      changeScene(() => setScreen("loss"));
    } else {
      setMessage(filled ? copy.glassComplete : copy.guide);
    }
  }, [changeScene, copy, level, progress.stars, sound]);

  function reject(index: number, hint: string) {
    if (progress.vibration) navigator.vibrate?.(35);
    setInvalid(previous => ({ index, count: (previous?.count ?? 0) + 1 }));
    setMessage(hint);
    sound("select");
  }

  function choose(index: number) {
    if (busy || occupied(index) || dialog || boardMotion || screen !== "play") return;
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
      if (progress.vibration) navigator.vibrate?.(15);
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
    const move: Pour = {
      source: selected, destination: index, amount: next[index]!.length - tube.length,
      color: tubes[selected]!.at(-1)!, before: tubes, after: next,
      origin: localRect(source), target: localRect(target),
    };
    batch.current.active.add(move);
    batch.current.board = next;
    batch.current.count++;
    setTubes(next);
    setPours([...batch.current.active]);
    setInvalid(null);
    setSelected(null);
    setMessage(copy.pouring);
  }

  function leaveGame() {
    changeScene(() => {
      setDialog(null);
      setScreen(homeScreen);
    });
  }

  function openHelp() {
    if (pours.length || boardMotion || addedGlass) return;
    setNotice("");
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

  function requestExtraGlass(method: "video" | "coins") {
    if (addedGlass) return;
    void service(async () => {
      const bridge = window.cafeHoppingServices;
      if (method === "video") {
        const result = await bridge?.rewardedGlass?.();
        if (result !== "earned") { setNotice(ui.adFailed); return; }
      } else {
        if (progress.coins < extraGlassCost) { setNotice(insufficient); return; }
        setProgress(state => ({ ...state, coins: state.coins - extraGlassCost }));
      }
      setTubes(board => [...board, []]);
      setAddedGlass(true);
      if (screen === "loss") {
        setDialog(null);
        changeScene(() => { setScreen("play"); setDialog("reward"); });
      } else {
        setDialog("reward");
      }
      setMessage(copy.guide);
    }, method === "video" ? ui.adFailed : ui.purchaseFailed);
  }

  function openStore(showCoins = false) {
    setToday(dayKey());
    setNotice("");
    if (screen === "store") { setShopTab("coins"); return; }
    setStoreOrigin(screen);
    changeScene(() => {
      setNotice("");
      setShopTab(showCoins ? "coins" : "glasses");
      setOffers([]);
      setOffer(null);
      setPreviewSet(activeGlassSet);
      setDialog(null);
      setScreen("store");
      loadPrices();
    });
  }

  function loadPrices() {
    void service(async () => {
      const bridge = window.cafeHoppingServices;
      const list = bridge?.purchase ? await bridge.getOffers?.() : [];
      const available = (list ?? []).filter(item => item.id && item.coinAmount && item.formattedPrice);
      setOffers(available);
    }, "");
  }

  function buy() {
    if (!offer) return;
    if (offer.glassSet) {
      const set = offer.glassSet;
      if (progress.coins < glassPrices[set]) { setNotice(insufficient); return; }
      setProgress(state => equipSet(state, set));
      if (glassTest) setGlassSet(set);
      setDialog(null);
      return;
    }
    const pack = packs.find(amount => amount === offer.coinAmount);
    if (!pack) return;
    void service(async () => {
      const result = await window.cafeHoppingServices?.purchase?.(offer.id);
      if (result !== "purchased") { setNotice(ui.purchaseFailed); return; }
      setProgress(state => ({ ...state, coins:state.coins + pack }));
      setDialog(null);
      setNotice("+" + coins(pack));
    }, ui.purchaseFailed);
  }

  function watchAd() {
    if (!remainingAds(progress, dayKey())) return;
    if (!window.cafeHoppingServices?.rewardedCoins) {
      setNotice(ui.adFailed);
      setDialog("warning");
      return;
    }
    void service(async () => {
      const result = await window.cafeHoppingServices?.rewardedCoins?.();
      if (result !== "earned") { setNotice(ui.adFailed); return; }
      const day = dayKey();
      setToday(day);
      setProgress(state => creditAd(state, day));
      setNotice("+" + coins(adReward));
    }, ui.adFailed);
  }

  function toggleSound() {
    if (progress.muted) void ambience.current?.play().catch(() => undefined);
    else { effect.current?.pause(); ambience.current?.pause(); }
    setProgress(state => ({ ...state, muted: !state.muted }));
  }

  const shownTubes = tubes;
  const occupied = (index: number) => pours.find(p => p.source === index || p.destination === index);
  const visibleCity = progress.arrivedCity;
  const playStage = Math.min(currentLevel, firstStage(visibleCity) + stagesPerCity - 1);
  const lockedControls = busy || pours.length > 0 || !!boardMotion;
  const columns = Math.ceil((shownTubes.length + (addedGlass ? 0 : 1)) / 2);
  const previewIndex = glassSets.findIndex(([set]) => set === previewSet);
  const previewName = language === "fa" ? glassSets[previewIndex]![1] : glassNamesEn[previewIndex]!;
  const prize = reward > 0 && <div role="status" className="coin-prize"><img src={coinArt(0)} alt="" />+{coins(reward)}</div>;
  const owned = progress.ownedGlassSets.includes(previewSet);
  const equipped = owned && activeGlassSet === previewSet;
  const canDismissHelp = busy ? undefined : () => setDialog(null);

  return (
    <div className="cafe-surround">
      <section className={`cafe-shell cafe-screen-${screen}`} lang={language} dir={language === "fa" ? "rtl" : "ltr"}
        aria-label={copy.title} data-screen={screen} data-reduced-motion={reducedMotion}>
        <audio ref={effect} preload="none" />
        <audio ref={ambience} src={audioUrls.current.get(party)} loop preload="none" />
        <div ref={sceneLayer} className="cafe-scene-layer">

        {showStudioIntro && (
          <div className="cafe-studio-intro">
            <img className={studioLogoReady ? "is-ready" : undefined}
              src={`${art}/studio-logo.png`} alt="Jolly Panda Studio"
              onLoad={() => setStudioLogoReady(true)} onError={() => setScreen("loading")}
              onAnimationEnd={() => setScreen("loading")} />
          </div>
        )}
        {screen === "loading" && (
          <div className="cafe-entry cafe-loading">
            <Title>{copy.title}</Title>
            <div className="cafe-loading-status">
              {loadFailed ? (
                <><p role="alert">{ui.loadingFailed}</p><DecorButton className="cafe-loading-retry" onClick={() => setLoadAttempt(value => value + 1)}>{ui.retry}</DecorButton></>
              ) : (
                <><p>{copy.loading}</p>
                  <progress max={100} value={loaded} aria-label={copy.loading} />
                  <bdi className="cafe-loading-percent" aria-hidden="true">{n(loaded)}{language === "fa" ? "٪" : "%"}</bdi></>
              )}
            </div>
          </div>
        )}
        {(screen === "lobby" || screen === "play" || screen === "store") && (
          <GameHeader fa={fa} title={screen === "play" ? ui.level(n(level)) : screen === "lobby" ? undefined : fa ? "فروشگاه" : "Shop"}
            actionLabel={screen === "store" ? ui.back : ui.settings}
            onAction={() => {
              if (screen !== "store") return setDialog("settings");
              changeScene(() => { setShopTab("glasses"); setScreen(storeOrigin); });
            }}
            balance={n(progress.coins)} walletLabel={coins(progress.coins) + (fa ? "، خرید سکه" : ", buy coins")}
            disabled={lockedControls || !!dialog} onCoins={() => openStore(true)}
            tab={screen === "store" ? shopTab : undefined}
            onTab={tab => {
              if (tab === "coins") return openStore(true);
              setNotice("");
              setShopTab(tab);
            }} />
        )}
        {screen === "lobby" && (
          <div className="cafe-entry cafe-lobby">
            <LobbyInterior city={visibleCity} />
            <DecorButton tone="teal" icon="shop" className="icon-control cafe-lobby-shop" aria-label={ui.store} onClick={() => openStore()} />
            <section className="cafe-order-ticket"
              style={{ "--ticket-art": `url("${ticketArt(visibleCity)}")` } as CSSProperties}>
              <div><h2>{city(visibleCity)}</h2><p>{ui.level(n(playStage))}</p></div>
              <DecorButton icon="play" className="icon-control primary-icon" aria-label={ui.play} onClick={() => start(playStage)} />
            </section>
          </div>
        )}
        {screen === "complete" && (
          <div className="cafe-entry cafe-journey">
            <CityScene city={visibleCity} arrival={false} />{prize}
            <h1>{city(visibleCity)} {language === "fa" ? "تکمیل شد!" : "complete!"}</h1>
            <button type="button" className="journey-cta" onClick={() => changeScene(() => {
              if (travelPending) setScreen("route");
              else {
                setProgress(state => ({ ...state, finalSeen: true }));
                setScreen("lobby");
              }
            })}>{travelPending ? (language === "fa" ? "بزن بریم" : "Let’s go") : ui.home}</button>
          </div>
        )}
        {screen === "route" && (
          <div className="cafe-entry cafe-journey">
            <CityScene city={destination} arrival />
            <h1>{language === "fa" ? "به " + city(destination) + " خوش اومدی!" : "Welcome to " + city(destination) + "!"}</h1>
            <button type="button" className="journey-cta" onClick={() => changeScene(() => {
              setProgress(state => ({ ...state, arrivedCity: destination }));
              setScreen("lobby");
            })}>{language === "fa" ? "ورود به کافه" : "Enter café"}</button>
          </div>
        )}
        {screen === "play" && (
          <div className="cafe-play" ref={playArea}
            data-motion={boardMotion ?? undefined}
            style={{ "--entry-duration": `${entryDuration}ms`, "--exit-duration": `${exitDuration}ms` } as CSSProperties}>
            <div className="cafe-counter-scene" aria-hidden="true" />
            <div key={attempt} className="cafe-board" role="group" aria-label={copy.board}
              style={{ "--columns": columns } as CSSProperties}>
              {[0, 1].map(row => {
                const split = columns;
                return (
                  <div className="cafe-board-row" key={row}>
                    {shownTubes.slice(row === 0 ? 0 : split, row === 0 ? split : undefined).map((tube, offset) => {
                      const index = row * split + offset;
                      const filled = isSortedTube(tube);
                      const move = occupied(index);
                      return (
                        <button key={index} type="button" data-glass={index}
                          className={`cafe-cup${selected === index ? " is-selected" : ""}${filled ? " is-filled" : ""}${(move?.source === index || move?.destination === index) ? " is-in-flight" : ""}${move?.destination === index ? " is-destination" : ""}`}
                          aria-label={[`${copy.glass} ${n(index + 1)}`, ...(filled ? [copy.complete] : []), [...tube].reverse().map(layer => copy.colors[layer]).join(copy.separator) || copy.empty].join(copy.separator)}
                          aria-pressed={selected === index} disabled={busy || !!boardMotion || !!move || filled} onClick={() => choose(index)}>
                          {invalid?.index === index && <span key={invalid.count} className="cafe-invalid" aria-hidden="true" />}
                          <span className="cafe-drink">
                            <Glass layers={tube} reducedMotion={reducedMotion} glassSet={activeGlassSet} />
                            {filled && move?.destination !== index && <Fruit color={tube[0]!} set={activeGlassSet} />}
                          </span>
                        </button>
                      );
                    })}
                    {row === 1 && !addedGlass && (
                      <button type="button" className="cafe-cup cafe-extra-slot" aria-label={ui.extra}
                        aria-haspopup="dialog" disabled={lockedControls} onClick={openHelp}>
                        <Glass layers={[]} glassSet={activeGlassSet} extra />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="sr-only" role="status">{message}</p>
            {glassTest && <label className="cafe-glass-test">
              تست ست لیوان
              <select value={glassSet} disabled={lockedControls}
                onChange={event => {
                  const choice = glassSets.find(([set]) => set === event.currentTarget.value);
                  if (choice) setGlassSet(choice[0]);
                }}>
                {glassSets.map(([set, name]) => <option key={set} value={set}>{name}</option>)}
              </select>
            </label>}
            {pours.map(move => <PourAnimation key={move.source} move={move} reducedMotion={reducedMotion} onTransfer={transfer} onFinish={finish} glassSet={activeGlassSet} />)}
          </div>
        )}
        {screen === "store" && (
          <div className="cafe-entry cafe-store">
            {coinShop ? <section className="coin-shop">
              <h2>{fa ? "فروشگاه سکه" : "Coin shop"}</h2>
              <div className="coin-packs">{packs.map((amount,i) => {
                const pack = offers.find(o => o.coinAmount === amount);
                return <button type="button" key={amount} disabled={busy} onClick={() => {
                  setNotice("");
                  if (!pack) { setDialog("warning"); return; }
                  setOffer({ ...pack, glassSet:undefined, title:coins(amount), items:coins(amount) });
                  setDialog("purchase");
                }}>
                  <img src={coinArt(i)} alt="" />
                  <b>{coins(amount)}</b>
                  <span className={pack ? "pack-price" : undefined}>{pack?.formattedPrice ?? (fa ? "خرید" : "Buy")}</span>
                </button>;
              })}</div>
              <button type="button" className="coin-video" onClick={watchAd} disabled={busy || !remainingAds(progress,today)}>
                <img src="/assets/cafegard/scenes/extra-glass-video.png" alt="" />
                <span>{fa ? "تماشای تبلیغ" : "Watch ad"} · {coins(adReward)}
                  <small>{fa ? "باقی‌مانده امروز" : "Left today"} {n(remainingAds(progress,today))} / {n(adLimit)}</small>
                </span>
              </button>
              <div role="status">{busy ? ui.waiting : notice}</div>
            </section> : shopTab === "decor" ? <>
              <div className="shop-preview">
                <div className="cafe-drink">
                  <Glass layers={Array(capacity).fill(fruitPreview)} glassSet={activeGlassSet} reducedMotion />
                  <Fruit color={fruitPreview} set={activeGlassSet} />
                </div>
              </div>
              <h2 className="shop-name">{fa ? "مجموعهٔ میوه‌ها" : "Fruit set"}</h2>
              <p className="fruit-caption">{fa ? "فعال · میوه با رنگ نوشیدنی تغییر می‌کند" : "Active · Fruit matches the drink color"}</p>
              <section className="shop-gallery fruit-gallery" aria-label={fa ? "پیش‌نمایش" : "Preview"}>
                {garnishColors.map(color => (
                  <button type="button" key={color} aria-pressed={fruitPreview === color}
                    aria-label={copy.colors[color]} onClick={() => setFruitPreview(color)}>
                    <img alt="" src={garnish(color)} />
                  </button>
                ))}
              </section>
            </> : <>
            <div className="shop-preview">
              <div className="cafe-drink" key={previewSet}>
                <Glass layers={sampleDrink} glassSet={previewSet} reducedMotion />
                <Fruit color="apple" set={previewSet} />
              </div>
            </div>
            <h2 className="shop-name" aria-live="polite">{previewName}</h2>
            <button type="button" className="shop-buy" data-coins={!owned} disabled={busy || equipped}
              onClick={() => {
                setNotice("");
                if (owned) {
                  setProgress(state => ({ ...state, equippedGlassSet: previewSet }));
                  if (glassTest) setGlassSet(previewSet);
                } else if (progress.coins < glassPrices[previewSet]) {
                  setToday(dayKey());
                  setShopTab("coins");
                  setNotice(insufficient);
                } else {
                  setOffer({ id:previewSet, glassSet:previewSet, title:previewName, items:previewName, formattedPrice:coins(glassPrices[previewSet]) });
                  setDialog("purchase");
                }
              }}>
              {busy ? ui.waiting : owned ? (
                equipped ? <><Icon name="tick" />{language === "fa" ? "فعال" : "Active"}</>
                  : language === "fa" ? "انتخاب" : "Equip"
              ) : <>
                <span className="sr-only">{ui.purchase} </span>
                <bdi>{n(glassPrices[previewSet])}</bdi>
              </>}
            </button>
            <section className="shop-gallery" aria-label={ui.store}>
              {glassSets.map(([set, name], i) => (
                <button key={set} type="button" aria-pressed={previewSet === set}
                  aria-label={language === "fa" ? name : glassNamesEn[i]}
                  onClick={() => setPreviewSet(set)}>
                  <Glass layers={emptyDrink} glassSet={set} reducedMotion />
                  {activeGlassSet === set && <Icon name="tick" />}
                </button>
              ))}
            </section></>}
          </div>
        )}
        {(screen === "win" || screen === "loss") && (
          <section className="cafe-result" aria-label={ui.level(n(level))}>
            <div className="result-portrait">
              <img src={sceneArt("barista-" + screen)} alt="" />
              <span>{ui.level(n(level))}</span>
            </div>
            <div className="result-body">
              <h2>{screen === "win" ? (fa ? "برنده شدی!" : "You won!") : (fa ? "حرکتی نمونده!" : "No moves left!")}</h2>
              <div className="result-detail">
                {screen === "win" ? (
                  <div className="result-reward" role="status">
                    {reward > 0 ? <>
                      <img src={art + "/header/coin.webp"} alt="" />
                      <span dir={fa ? "rtl" : "ltr"}><bdi dir="ltr">+{n(reward)}</bdi> {fa ? "سکه" : "coins"}</span>
                    </> : <small>{fa ? "جایزه قبلاً دریافت شده" : "Reward already claimed"}</small>}
                  </div>
                ) : !addedGlass && (
                  <button type="button" className="result-extra" onClick={openHelp} aria-haspopup="dialog">
                    <svg viewBox="0 0 42 32" width="42" height="32" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <ellipse cx="11" cy="4" rx="9" ry="2.5" />
                      <path d="M2 4l3 24q6 4 12 0l3-24M27 16h13m-6.5-6.5v13" />
                    </svg>
                    {ui.extra}
                  </button>
                )}
              </div>
              <div className="result-actions">
                <button type="button" aria-label={ui.home} onClick={leaveGame}><Icon name="home" /></button>
                {screen === "loss"
                  ? <button type="button" onClick={() => start()}>{ui.retry}</button>
                  : <button type="button" onClick={() => level < totalStages && !travelPending ? start(level + 1) : leaveGame()}>
                      {travelPending ? ui.route : level < totalStages ? ui.nextStage : ui.done}
                    </button>}
              </div>
            </div>
          </section>
        )}

        {dialog === "settings" && (
          <Modal title={ui.settings} className="cafe-settings" dismiss={() => setDialog(null)}>
            <button type="button" className="cafe-settings-close" aria-label={language === "fa" ? "بستن" : "Close"}
              onClick={() => setDialog(null)} />
            <div className="cafe-settings-options">
              {[
                { icon: "sound", label: ui.sound, checked: !progress.muted, toggle: toggleSound },
                { icon: "motion", label: ui.reduced, checked: reducedMotion, disabled: isSystemReduced,
                  toggle: () => setProgress(state => ({ ...state, reducedMotion: !state.reducedMotion })) },
                { icon: "vibration", label: language === "fa" ? "ویبره" : "Vibration", checked: progress.vibration,
                  toggle: () => {
                    if (!progress.vibration) navigator.vibrate?.(25);
                    else navigator.vibrate?.(0);
                    setProgress(state => ({ ...state, vibration: !state.vibration }));
                  } },
              ].map(({ icon, label, checked, disabled, toggle }) => (
                <button key={icon} type="button" className="cafe-settings-option" role="switch"
                  aria-checked={checked} disabled={disabled} onClick={toggle}>
                  <img src={settingsArt(icon)} alt="" />
                  <span>{label}</span><span className="cafe-settings-toggle" aria-hidden="true" />
                </button>
              ))}
            </div>
            {screen === "play" && <div className="cafe-settings-actions">
              <button type="button" className="cafe-settings-home" aria-label={ui.home} onClick={leaveGame} />
              <button type="button" className="cafe-settings-resume" aria-label={ui.resume} onClick={() => setDialog(null)} autoFocus />
              <button type="button" className="cafe-settings-restart" aria-label={ui.restart} onClick={() => start()} />
            </div>}
          </Modal>
        )}
        {dialog === "help" && (
          <Modal title={ui.offer} className="cafe-extra-dialog" dismiss={canDismissHelp}>
            <button type="button" className="cafe-settings-close" aria-label={language === "fa" ? "بستن" : "Close"}
              onClick={canDismissHelp} disabled={busy} />
            <div className="cafe-extra-preview"><Glass layers={[]} glassSet={activeGlassSet} /></div>
            <div className="cafe-extra-actions">
              <button type="button" className="cafe-extra-video" aria-label={ui.watch}
                onClick={() => requestExtraGlass("video")} disabled={busy || addedGlass} />
              <button type="button" className="cafe-extra-coins"
                aria-label={language === "fa" ? "خرید با " + n(extraGlassCost) + " سکه" : "Buy for " + n(extraGlassCost) + " coins"}
                onClick={() => requestExtraGlass("coins")}
                disabled={busy || addedGlass}>
                {n(extraGlassCost)}
              </button>
            </div>
            {(busy || notice) && <p className="cafe-extra-status" role="status">{busy ? ui.waiting : notice}</p>}
          </Modal>
        )}
        {dialog === "reward" && (
          <Modal title={ui.granted} tone="paper">
            <span className="cafe-result-seal"><Icon name="tick" /></span>
            <div className="cafe-dialog-glass"><Glass layers={[]} glassSet={activeGlassSet} /></div>
            <DecorButton onClick={() => setDialog(null)} autoFocus>{ui.resume}</DecorButton>
          </Modal>
        )}
        {dialog === "warning" && (
          <WarningPopup message={notice || ui.storeUnavailable} language={language} dismiss={() => { setNotice(""); setDialog(null); }} />
        )}
        {dialog === "purchase" && offer && (
          <Modal title={offer.title} tone="velvet" dismiss={busy ? undefined : () => setDialog(null)}>
            <p>{offer.formattedPrice}</p>
            {notice && <p role="status">{notice}</p>}
            <DecorButton onClick={buy} disabled={busy}>{busy ? ui.waiting : ui.purchase}</DecorButton>
            <DecorButton tone="teal" onClick={() => setDialog(null)} disabled={busy}>{ui.back}</DecorButton>
          </Modal>
        )}
        </div>
        {(screen === "route" || screen === "complete") && (
          <button type="button" className="wallet" disabled={lockedControls || !!dialog}
            aria-label={coins(progress.coins) + (fa ? "، خرید سکه" : ", buy coins")} onClick={() => openStore(true)}>
            <bdi dir="ltr" style={{ fontSize: Math.min(5, 29 / n(progress.coins).length) + "cqw" }}>{n(progress.coins)}</bdi>
          </button>
        )}
        <div ref={sceneOverlay} className="cafe-transition-overlay" aria-hidden="true" />
        <svg className="cafe-transition-filters" aria-hidden="true">
          <filter id={whipFilter} x="-12%" y="-6%" width="124%" height="112%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency=".009 .024" numOctaves="1" seed="3" result="warp" />
            <feDisplacementMap in="SourceGraphic" in2="warp" scale="10" xChannelSelector="R" yChannelSelector="G" />
            <feGaussianBlur stdDeviation="11 .45" />
          </filter>
        </svg>
      </section>
    </div>
  );
}
