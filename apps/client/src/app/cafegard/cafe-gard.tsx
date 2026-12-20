import {samplePosition} from "./decor-layout"
"use client";

import { Story, CafeLesson } from "./story";
import { ReplayStages } from "./replay-stages";
import { TableArt, reactToTap } from "./lobby-reactions";
import { defaults, loadLayout, pieces, placement } from "./table-layout";
import { TicketLabel } from "./ticket-label";
import { DailyChallenge } from "./daily-challenge";
import { DailyGifts } from "./daily-gifts";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";

import type { Color } from "@/modules/home/mini-games/color-sort/api/dto";
import { capacity } from "@/modules/home/mini-games/color-sort/constants/capacity";
import { improvements, freeUpgrade, roomMask, equipRoom, UpgradeMenu } from "./cafe-upgrades";
import { GlassSeal } from "./glass-seal";
import { ChallengeArt, Objective } from "./challenge-view";
import stages from "./stages.json";
import { colors, challengeFor, challengeTubes } from "./challenges";
import { blocked, lock, solution, choices, pour, served, won, seconds, type Board } from "../../lab/rules";
import { completedGlass, visibleColor } from "./visibility";
import { getTubeArt } from "@/modules/home/mini-games/color-sort/engine/water-renderer";

import { DrinkDecor, RimFruit } from "./rim-fruit";
import { LobbyInterior, CityScene, TeaSteam, cityAssets } from "./city-scenes";
import { interfaceCopy } from "./interface-copy";
import { WarningPopup, DecorButton, Icon, Modal, Title } from "./interface";
import { cities, cityIndex, emptyProgress, firstStage, readProgress, stagesPerCity, totalStages, unlockedStage } from "./journey";
import { cafeMessages, cafeNumbers, type CafeLanguage } from "./messages";
import { Glass, PourAnimation, type Pour } from "./pour-animation";
import { openPanel, preparePanelMotion } from "./panel-motion";
import { SceneTransitionManager } from "./scene-transition-manager";
import { getTestGlass, glassSets, prepareGlassTextures, type GlassSet } from "./glass-test";
import { BazaarSettings } from "./bazaar-settings";
import { bazaarOffers, creditReceipt, deliverBazaar, hasBazaar } from "./bazaar";
import "./rewarded-ads";
import type { CafeOffer } from "./services";
import "./cafe-gard.css";
import "./scene-transition.css";

import { bundles, grantBundle, packs, adReward, dayKey, remainingAds, creditAd, cityBonus, starBonus, winStage, winDaily, claimGift, equipSet, equipCosmetic, glassPrices } from "./economy";
import "./coins.css";
import { Shop } from "./shop";
import { shopArt, type Cosmetic } from "./catalog";
import { GameHeader, headerImages, type ShopTab } from "./game-header";

const art = "/assets/cafegard";
const sceneArt = (name: string) => `${art}/scenes/${name}.webp`;
const settingsArt = (name: string) => `${art}/scenes/settings-${name}.png`;
const extraGlassCost = 100;
const sampleDrink: Color[] = Array(capacity).fill("apple");
const emptyDrink: Color[] = [];
const ticketArt = (index: number) => sceneArt(`ticket-${cities[index]![2]}`);
const garnish = (color: Color) => "/assets/cafegard/garnish/" + (color==="cyan"?"lime":color==="pink"?"apple":color) + ".webp";
const vibrationMs = { pour: 14, invalid: 45, complete: 100 };
const garnishColors: Color[] = ["apple", "pear", "grapes", "lime", "orange", "blue"];

function Garnish({ color, set, decorSrc }: { decorSrc?: string; color: Color; set: GlassSet }) {
  const art = getTestGlass(set);
  const ratio = art.naturalWidth / art.naturalHeight || .55;
  const scale = Math.min(1, ratio / .55);
  const top = 1 - Math.min(1, .55 / ratio);
  return <span className="fruit-anchor" style={{ width: scale * 100 + "%", top: top * 100 + "%" }}>
    {decorSrc ? <DrinkDecor src={decorSrc} /> : <RimFruit src={garnish(color)} cluster={color === "blue" || color === "grapes"} />}
  </span>;
}

const audio = "/assets/home/color-sort";
const music = `${audio}/cafe-acoustic.mp3`;
const skins = ["gold", "bright", "pressed", "teal", "red", "gray"];
const sounds = { transition: "glass-entry.wav", select: "glass-clink.wav", pour: "sharbat-pour.wav", land: "glass-land.wav", filled: "glass-full.wav" } as const;
type Screen = "upgrades" | "daily" | "replay" | "gifts" | "intro" | "loading" | "lobby" | "complete" | "route" | "play" | "store" | "win" | "loss";
type DialogName = "settingsWarning" | "settings" | "help" | "reward" | "purchase" | "warning" | "insufficientCoins";
type BoardMotion = "enter" | "settle" | "exit" | null;
const multiSelectDelay = 350;
const entryDuration = 260;
const exitDuration = 140;

declare const __CAFE_IMAGES__: string[];

function startupImages(city: number) {
  if (typeof __CAFE_IMAGES__ === "undefined") return [];
  const ids = new Set(cities.slice(city, city + 2).map(row => row[2] as string));
  return __CAFE_IMAGES__.filter(path => {
    const name = path.split("/").pop()!.split(".")[0]!;
    const cityId = name.replace(/^(arrival|medal|ticket|cafe|window|view)-/, "");
    return !cities.some(row => row[2] === cityId) || ids.has(cityId);
  });
}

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

// Reserve both ends of queued moves too, so a later pour cannot overtake a dependency.
function runningPours(moves: Pour[]) {
  const reserved = new Set<number>();
  return moves.filter(({ source, destination }) => {
    const free = !reserved.has(source) && !reserved.has(destination);
    reserved.add(source);
    reserved.add(destination);
    return free;
  });
}

export function CafeGard({ language = "fa" }: { language?: CafeLanguage }) {
  const copy = cafeMessages[language];
  const ui = interfaceCopy[language];
  const n = (value: number) => cafeNumbers[language].format(value);
  const city = (index: number) => cities[index]![language === "fa" ? 0 : 1];
  const [glassTest, setGlassTest] = useState<boolean | null>(null);
  const [glassSet, setGlassSet] = useState<GlassSet>("classic");
  const previewCity = typeof window !== "undefined" && location.hostname === "127.0.0.1"
    ? cities.findIndex(([, , id]) => id === new URLSearchParams(location.search).get("city-test")) : -1;
  const testLevel = import.meta.env?.DEV && typeof window !== "undefined" && location.hostname === "127.0.0.1"
    ? Number(new URLSearchParams(location.search).get("stage-test")) : 0;
  const sandbox = Number.isInteger(testLevel) && testLevel > 0 && testLevel <= totalStages;
  const key = `cafe-hopping-progress-${language}${glassTest ? "-glass-test" : ""}`;

  const tutorialKey = key+"-tutorial-v1";
  const [story,setStory]=useState<[number,number] | null>(null);
  const [screen, setScreen] = useState<Screen>("intro");
  const [studioLogoReady, setStudioLogoReady] = useState(false);
  const [loaded, setLoaded] = useState(0);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [progress, setProgress] = useState(emptyProgress);
  const activeGlassSet = glassTest ? glassSet : progress.trial && screen==="play" ? "vintage" : progress.equippedGlassSet;
  const [ready, setReady] = useState(false);
  const [isSystemReduced, setSystemReduced] = useState(false);
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [replaying,setReplaying] = useState(false);
  const [replay,setReplay] = useState(1);
  const [daily,setDaily] = useState(false);
  const [level, setLevel] = useState(1);
  const [boardMotion, setBoardMotion] = useState<BoardMotion>(null);
  const [attempt, setAttempt] = useState(0);
  const [challenge,setChallenge] = useState(()=>challengeFor(1));
  const [tubes,setTubes] = useState(()=>challengeTubes(challenge));
  const latestChallenge = useRef(challenge);
  useLayoutEffect(()=>{ latestChallenge.current = challenge; },[challenge]);
  const [clockStarted,runClock] = useState(false);
  const [remaining,tickClock] = useState(seconds);
  const history = useRef<Board[]>([]);
  const [released,setReleased] = useState("");
  const [hint,setHint] = useState<[number,number]>();
  const [selected, setSelected] = useState<number[]>([]);
  const presses = useRef(new Map<number, number>());
  const [pours, setPours] = useState<Pour[]>([]);
  // Keep the latest logical board even when animations land out of order.
  const batch = useRef({ active: new Set<Pour>(), board: tubes, count: 0 });
  const [invalid, setInvalid] = useState<{ index: number; count: number } | null>(null);
  const [message, setMessage] = useState(copy.guide);
  const [addedGlass, setAddedGlass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [storeOrigin, setStoreOrigin] = useState<Screen>("lobby");
  const [shopTab, setShopTab] = useState<ShopTab>("glasses");
  const coinShop = shopTab === "coins";
  const [streakBalance, setStreakBalance] = useState<number | null>(null);
  const streakPending = streakBalance !== null;
  const [streakTip, setStreakTip] = useState(false);
  const tipTimeout = useRef<number | undefined>(undefined);
  useEffect(() => {
    setStreakTip(false);
    return () => window.clearTimeout(tipTimeout.current);
  }, [screen]);
  const [tablesByRatio] = useState(()=>{
    const read = import.meta.env?.DEV ? loadLayout : defaults;
    return {regular:read(), tall:read(true)};
  });
  const [tallTable,setTallTable] = useState(false);
  useLayoutEffect(()=>{
    const query=matchMedia("(orientation:portrait) and (max-aspect-ratio:1/2)");
    const sync=()=>setTallTable(query.matches);
    sync();
    query.addEventListener("change",sync);
    return ()=>query.removeEventListener("change",sync);
  },[]);
  const table = tallTable ? tablesByRatio.tall : tablesByRatio.regular;
  const streakCount = streakPending ? 5 : progress.streak;
  const streakLabel = language==="fa" ? n(streakCount)+" از ۵ برد متوالی" : n(streakCount)+" of 5 consecutive wins";
  const streakCoin = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!streakPending || screen !== "lobby") return;
    const coin = streakCoin.current;
    const wallet = document.querySelector(".game-balance img");
    if (!coin || !wallet || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStreakBalance(null);
      return;
    }
    const a = coin.getBoundingClientRect(), b = wallet.getBoundingClientRect();
    const scale = a.width / coin.offsetWidth || 1;
    const x = (b.left - a.left + (b.width - a.width) / 2) / scale;
    const y = (b.top - a.top + (b.height - a.height) / 2) / scale;
    const flight = coin.animate([
      {transform:"scale(0)"},
      {transform:"translateY(-90%) scale(1.45)", filter:"brightness(1.5)", offset:.32},
      {transform:"translate("+x+"px,"+y+"px) rotate(360deg) scale(1)"}
    ], {delay:850, fill:"backwards", duration:1000, easing:"ease-in-out"});
    flight.onfinish = () => {
      wallet.animate([{transform:"scale(1)"},{transform:"scale(1.25)",filter:"brightness(1.7)"},{transform:"scale(1)"}],320);
      setStreakBalance(null);
    };
    return () => flight.cancel();
  }, [screen, streakPending]);
  const [reward, setReward] = useState(0);
  const [today, setToday] = useState(dayKey);
  const fa = language === "fa";
  const coins = (amount: number) => n(amount) + (fa ? " سکه" : " coins");
  function warnInsufficientCoins(price: number) {
    const missing = price - progress.coins;
    setNotice(fa ? n(missing) + " سکه کم داری!" : "You need " + n(missing) + (missing === 1 ? " more coin." : " more coins."));
    setDialog("insufficientCoins");
  }
  useEffect(() => {
    if (screen !== "lobby" && screen !== "gifts" && (!coinShop || screen !== "store")) return;
    setToday(dayKey());
    const timer = window.setInterval(() => setToday(dayKey()), 15000);
    return () => window.clearInterval(timer);
  }, [coinShop, screen]);
  const [offers, setOffers] = useState<CafeOffer[]>([]);
  const [offer, setOffer] = useState<(CafeOffer & { cosmetic?: Cosmetic; preview: string }) | null>(null);

  const completedCups = useRef<number[]>([]);
  const playArea = useRef<HTMLDivElement>(null);
  const sceneLayer = useRef<HTMLDivElement>(null);
  const sceneOverlay = useRef<HTMLDivElement>(null);
  const transitionManager = useRef<SceneTransitionManager | null>(null);
  const effects = useRef(new Set<HTMLAudioElement>());
  const musicPlayer = useRef<HTMLAudioElement>(null);
  const audioUrls = useRef(new Map<string, string>());
  const servicePending = useRef(false);
  const currentLevel = unlockedStage(progress);
  const previewItem = import.meta.env.DEV && sandbox ? new URLSearchParams(location.search).get("decor-test") : null;
  const previewFocus = previewItem==="6" ? 6 : previewItem==="3" ? 3 : null;
  const taught = sandbox || glassTest || previewCity>=0 ? 12 : progress.guidedStage ?? 0;
  const lesson = [1,3,5,10,12].find(stage=>stage>taught && progress.stars[stage]) ?? 0;
  const storeReady = taught>=3;
  const [coach,setCoach]=useState<"short"|"gift"|"paid"|"praise"|"shop"|"daily"|null>(null);
  const espressoPrice=improvements[4][6];
  const missing=Math.max(0,espressoPrice-progress.coins);
  function finishLesson() {
    setProgress(p=>({...p,guidedStage:Math.max(p.guidedStage??0,lesson)}));
  }
  const destination = cityIndex(currentLevel);
  const travelPending = destination > progress.arrivedCity;
  const homeScreen = travelPending || (progress.stars[totalStages] && !progress.finalSeen) ? "complete" : "lobby";
  const reducedMotion = isSystemReduced;
  const showStudioIntro = screen === "intro";

  useEffect(() => {
    setGlassTest(location.hostname === "127.0.0.1" &&
      new URLSearchParams(location.search).get("glass-test") === "1");
  }, []);

  useEffect(() => {
    if (!sceneLayer.current || !sceneOverlay.current) return;
    const manager = new SceneTransitionManager(sceneLayer.current, sceneOverlay.current, {
      reducedMotion: () => reducedMotion,
    });
    transitionManager.current = manager;
    return () => { manager.dispose(); transitionManager.current = null; };
  }, [reducedMotion]);

  useEffect(() => {
    if (glassTest === null) return;
    setProgress(sandbox ? { ...emptyProgress, coins:150, arrivedCity:cityIndex(testLevel),
      ...(previewFocus===3 ? {upgrades:{tehran:128}} : {}),
      stars:Object.fromEntries(Array.from({length:testLevel-1},(_,i)=>[i+1,3])) } : previewCity < 0 ? readProgress(key) : {
      ...emptyProgress, arrivedCity: previewCity,
      stars: Object.fromEntries(Array.from({ length: firstStage(previewCity + 1) - 1 }, (_, i) => [i + 1, 3])),
    });
    setSystemReduced(matchMedia("(prefers-reduced-motion: reduce)").matches);
    setReady(true);
  }, [glassTest, key, previewCity]);
  useLayoutEffect(() => {
    if (!ready || sandbox || previewCity >= 0) return;
    try { localStorage.setItem(key, JSON.stringify(progress)); } catch {}
  }, [key, progress, ready, previewCity]);

  useEffect(() => {
    if (showStudioIntro) return;
    const savedProgress = readProgress(key);
    const initialGlass = savedProgress.equippedGlassSet;
    const startCity = previewCity >= 0 ? previewCity : sandbox ? cityIndex(testLevel) : savedProgress.arrivedCity;
    const images = [
      ...["loading", "loading-plaque",
        "ticket-play", "nav-home",
        "barista-win", "barista-loss", "result-retry", "result-plus", "bundle"].map(sceneArt),
      ...["settings-track", "settings-thumb", "settings-title", "warning-frame", "warning-confirm"].map(sceneArt),
      ...["frame", "close", "restart", "vibration", "sound"].map(settingsArt),
      ...["frame", "video", "coin"].map(name => art + "/scenes/extra-glass-" + name + ".png"),
      ...skins.map(name => `${art}/ui/${name}.webp`),
      ticketArt(startCity),
      ...headerImages, sceneArt("wallet"), shopArt("cafe"), ...cityAssets,
    ];
    let active = true;
    setLoaded(0);
    setLoadFailed(false);
    const downloads = new AbortController();
    const urls = audioUrls.current;
    const clips = effects.current;
    const timeout = () => {
      if (!active) return;
      active = false;
      downloads.abort();
      setLoadFailed(true);
    };
    let deadline = window.setTimeout(timeout, 45000);
    const queue = [...new Set([...images, ...garnishColors.map(garnish), ...startupImages(startCity)])];
    const jobs = [
      getTubeArt().decode(),
      ...glassSets.map(async ([set]) => {
        await getTestGlass(set).decode();
        if (active && set === initialGlass) prepareGlassTextures(set);
      }),
      document.fonts.load('400 24px "SH Blabeloo"', "کافه‌گردی"),
      document.fonts.load('400 24px "Mikhak"', "Cafe 0123456789 ۰۱۲۳۴۵۶۷۸۹"),
      ...Object.values(sounds).map(file => `${audio}/${file}`)
        .map(async path => {
          const blob = await preloadAudio(path, downloads.signal);
          if (active) urls.set(path, URL.createObjectURL(blob));
        }),
    ];
    const total = queue.length + jobs.length;
    let count = 0;
    function advance() {
      if (!active) return;
      window.clearTimeout(deadline);
      deadline = window.setTimeout(timeout, 45000);
      setLoaded(Math.floor(++count / total * 100));
    }
    async function loadImages() {
      while (active && queue.length) {
        const path = queue.shift()!;
        await preload(path);
        advance();
      }
    }
    const min = new Promise(resolve => window.setTimeout(resolve, 950));
    let finishTimer: number | undefined;
    void Promise.all([
      ...Array.from({ length: 8 }, loadImages),
      Promise.all(jobs.map(async job => {
        await job;
        advance();
      })),
      min,
    ]).then(() => {
      if (active) finishTimer = window.setTimeout(() => {
        const saved = readProgress(key);
        if (import.meta.env.DEV && new URLSearchParams(location.search).has("story-test")) setStory([0,7]);
        else if (!sandbox && previewCity<0 && !glassTest && !saved.stars[1]) {
          try {
            const raw=localStorage.getItem(tutorialKey);
            if (raw) {
              const snapshot=JSON.parse(raw);
              const initial=challengeFor(1);
              const valid=(b:Board)=>b.mode===initial.mode && Number.isSafeInteger(b.moves) && b.moves>=0 &&
                [initial.cups.length,initial.cups.length+1].includes(b.cups.length) &&
                b.cups.every(c=>typeof c==="string" && c.length<=4) &&
                b.cups.join("").split("").sort().join("")===initial.cups.join("").split("").sort().join("");
              const board:Board=snapshot.board;
              if (valid(board) && !won(board) && snapshot.history.every(valid)) {
                const restored=challengeTubes(board);
                history.current=snapshot.history;
                batch.current={active:new Set(),board:restored,count:board.moves};
                setAddedGlass(board.cups.length>initial.cups.length);
                setChallenge(board);
                setTubes(restored);
                setSelected(snapshot.selected.filter((i:number)=>Number.isInteger(i) && board.cups[i]?.length));
                setScreen("play");
                return;
              }
            }
            if (!localStorage.getItem(key+"-intro")) setStory([0,3]);
          }
          catch { setStory([0,3]); }
        }
        setScreen(previewFocus!==null ? "upgrades" : sandbox ? (new URLSearchParams(location.search).has("arrival-test") ? "route" : "lobby") : previewCity >= 0 || cityIndex(unlockedStage(saved)) > saved.arrivedCity ||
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
      for (const clip of clips) clip.pause();
      clips.clear();
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, [glassTest, key, loadAttempt, showStudioIntro, previewCity, sandbox, testLevel]);

  useEffect(() => {
    if (screen === "store") prepareGlassTextures(activeGlassSet);
  }, [screen, activeGlassSet]);

  const sound = useCallback((name: keyof typeof sounds) => {
    if (progress.muted) return;
    const url = audioUrls.current.get(`${audio}/${sounds[name]}`);
    if (!url) return;
    // Each concurrent glass action owns its playback, sharing only the preloaded URL.
    const clip = new Audio(url);
    const clips = effects.current;
    clips.add(clip);
    const release = () => { clips.delete(clip); };
    clip.onended = clip.onerror = release;
    void clip.play().catch(release);
  }, [progress.muted]);

  useEffect(() => {
    if (!reducedMotion) void preparePanelMotion();
  }, [reducedMotion]);

  useLayoutEffect(() => {
    if (reducedMotion) return;
    const elements = sceneLayer.current?.querySelectorAll(
      ".game-header, .lobby-shortcut, .result-body, .cafe-journey h1, .journey-cta, .cafe-loading-status"
    );
    const animations = Array.from(elements ?? [], (node, i) =>
      openPanel(node, node.matches(".game-header, .result-body") ? .35 : .8, i * 35));
    return () => animations.forEach(animation => animation?.cancel());
  }, [screen, reducedMotion]);

  const changeScene = useCallback((commit: () => void) => {
    const manager = transitionManager.current;
    if (manager?.isTransitioning) return;
    sound("transition");
    if (manager) void manager.transitionTo(() => flushSync(commit));
    else commit();
  }, [sound]);

  useEffect(() => {
    const clip = musicPlayer.current;
    if (!clip) return;
    const sync = () => {
      clip.volume = screen === "play" ? .18 : .23;
      if (!ready || progress.muted || document.hidden || !clip.src) {
        clip.pause();
      } else if (clip.paused) {
        void clip.play().catch(() => undefined);
      }
    };
    sync();
    // Mobile browsers may block playback until the first user gesture.
    document.addEventListener("keydown", sync);
    document.addEventListener("pointerup", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("keydown", sync);
      document.removeEventListener("pointerup", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [ready, screen, progress.muted]);

  // Only fresh pour completions animate, even when several pours land in one frame.
  useLayoutEffect(() => {
    const destinations = completedCups.current.splice(0);
    if (reducedMotion) return;
    for (const index of destinations) {
      const garnish = playArea.current?.querySelector(
        `[data-glass="${index}"] :is(.cafe-fruit, .cup-decor)`
      );
      garnish?.animate([
        { opacity: 0, translate: "0 -75%" },
        { opacity: 1, translate: "0 -12%", offset: .7 },
        { opacity: 1, translate: "0 0" },
      ], { duration: 440, easing: "cubic-bezier(.25,.55,.45,1)" });
    }
  }, [pours, reducedMotion]);

  useEffect(() => {
    if (!boardMotion) return;
    if (boardMotion === "settle") {
      const animations = playArea.current?.querySelectorAll(".cafe-fruit, .cup-decor");
      const pending = Array.from(animations ?? []).flatMap(node => node.getAnimations());
      if (reducedMotion || !pending.length) { setBoardMotion("exit"); return; }
      let active = true;
      void Promise.allSettled(pending.map(animation => animation.finished)).then(() => {
        if (active) setBoardMotion("exit");
      });
      return () => { active = false; };
    }
    if (boardMotion === "exit") {
      changeScene(() => {
        setBoardMotion(null);
        if (!daily && !replaying && !sandbox && !glassTest && previewCity<0) {
          if (level===1 || level===3) { setScreen("lobby"); return; }
          if (level===stagesPerCity) setStory([6,6]);
          if (level===totalStages) setStory([7,7]);
        }
        setScreen(!daily && level % stagesPerCity === 0 && (travelPending || (level===totalStages && !replaying)) ? "complete" : "win");
      });
      return;
    }
    const timer = window.setTimeout(() => {
      setBoardMotion(null);
    }, reducedMotion ? 0 : entryDuration);
    return () => window.clearTimeout(timer);
  }, [attempt, boardMotion, changeScene, reducedMotion, level, daily, travelPending, replaying]);

  const [doubled,setDoubled] = useState(false);
  const [starsWon,setStarsWon] = useState(0);
  const offersDouble = screen === "win" && reward > 0 && !doubled && !!window.cafeHoppingServices?.rewardedCoins;
  const [secondsLeft, setSecondsLeft] = useState(5);
  useEffect(() => {
    if (!offersDouble || story) return;
    const end = Date.now() + 5000;
    let timer: number;
    function tick() {
      const ms = end - Date.now();
      const seconds = Math.max(0, Math.ceil(ms / 1000));
      setSecondsLeft(seconds);
      if (seconds) timer = window.setTimeout(tick, ms - (seconds - 1) * 1000);
    }
    tick();
    return () => window.clearTimeout(timer);
  }, [offersDouble,story]);
  useLayoutEffect(()=>{
    if (!ready || sandbox || previewCity>=0 || glassTest) return;
    try {
      if (progress.stars[1]) localStorage.removeItem(tutorialKey);
      else if (screen==="play" && level===1 && !daily && !won(challenge)) {
        // Keep the last playable state until the winning pour credits the reward.
        localStorage.setItem(tutorialKey,JSON.stringify({board:challenge,selected,history:history.current}));
      }
    } catch { /* Storage can be unavailable in private browsing. */ }
  },[ready,sandbox,previewCity,glassTest,progress.stars,screen,level,daily,challenge,selected,tutorialKey]);
  const [winDetails,setWinDetails] = useState("");
  const timed = !!challenge?.timed;
  const waitingForLanding = !remaining && pours.length > 0;
  const ticking = timed && clockStarted && screen === "play" && !dialog && !busy && !boardMotion && !!challenge && !won(challenge);
  useEffect(()=>{
    if (!ticking) return;
    if (!remaining) {
      if (!waitingForLanding) { setProgress(s=>({...s,streak:0})); changeScene(()=>setScreen("loss")); }
      return;
    }
    const timer = window.setTimeout(()=>tickClock(t=>Math.max(0,t-1)),1000);
    return ()=>window.clearTimeout(timer);
  },[ticking,remaining,waitingForLanding,changeScene]);

  function start(next = level, isDaily = next===level && daily && screen!=="lobby") {
    changeScene(() => {
      setReward(0); setDoubled(false); setSecondsLeft(5); setDaily(isDaily); setNotice("");
      setReplaying(!isDaily && !!progress.stars[next]);
      setLevel(next);
      const special = challengeFor(next);
      history.current=[]; setHint(undefined); setReleased("");
      setChallenge(special);
      runClock(false);
      tickClock(Math.max(seconds,(special.par ?? 0)*3));
      const initial = challengeTubes(special);
      setTubes(initial);
      setSelected([]);
      presses.current.clear();
      batch.current = { active: new Set(), board: initial, count: 0 };
      setPours([]);
      setInvalid(null);
      setAttempt(value => value + 1);
      setBoardMotion("enter");
      setAddedGlass(false);
      setMessage(copy.guide);
      setDialog(null);
      setScreen("play");
    });
  }

  const transfer = useCallback(() => {
    sound("pour");
  }, [sound]);

  const finish = useCallback((move: Pour) => {
    const challenge = latestChallenge.current;
    const { active, board: next, count } = batch.current;
    if (!active.delete(move)) return;
    if (move.release) setReleased(move.release);
    setPours([...active]);
    const filled = served(challenge,move.destination);
    if (filled) completedCups.current.push(move.destination);
    if (progress.vibration) navigator.vibrate?.(filled ? vibrationMs.complete : vibrationMs.pour);
    sound(filled ? "filled" : "land");
    if (active.size) return;
    if (won(challenge)) {
      const colors = next.filter(tube => tube.length).length;
      const par = challenge.par ?? colors+2;
      const stars = count <= par ? 3 : count <= par+colors ? 2 : 1;
      const day=dayKey();
      const tip=challenge.tip ? 15 : 0;
      const after=daily ? winDaily(progress,day) : winStage(progress,level,stars,tip);
      if (!daily && level===1 && !progress.stars[1] && after.upgrades.tehran===undefined) {
        // Begin with bare glass, no drapes and no plant. All three are free options.
        const bare=(1<<15)|(1<<16)|(1<<17);
        after.upgrades={...after.upgrades,tehran:bare};
        after.equippedRoom={...after.equippedRoom,tehran:bare};
      }
      setStarsWon(stars);
      if (!daily && !progress.stars[level] && progress.stars[10] && progress.streak === 4 && after.streak === 0) setStreakBalance(after.coins);
      setReward(after.coins-progress.coins);
      setWinDetails(daily ? (fa?"چالش روزانه":"Daily challenge") : [
        challenge.mode==="gold" && count>par ? (fa?"خارج از سقف حرکت":"Over par"):"",
        tip && !progress.claimedTips.includes(level) ? (fa?"انعام \u2066+۱۵\u2069":"Tip +15"):"",
        stars===3 && (progress.stars[level]??0)<3 ? (fa?"سه ستاره ":"Stars ")+"\u2066+"+n(starBonus(level))+"\u2069":"",
        progress.stars[10] && !progress.stars[level] && !after.streak ? (fa?"پنج برد \u2066+۵۰\u2069":"Streak +50"):""
      ].filter(Boolean).join(" · "));
      setProgress(after);
      setMessage(copy.victory);
      setBoardMotion("settle");
    } else if (!choices(challenge).length) {
      setMessage(copy.noMoves);
      setProgress(s=>({...s,streak:0}));
      changeScene(() => setScreen("loss"));
    } else {
      setMessage(filled ? copy.glassComplete : copy.guide);
    }
  }, [changeScene, copy, level, progress, sound, daily, fa]);

  function reject(index: number, hint: string) {
    if (progress.vibration) navigator.vibrate?.(vibrationMs.invalid);
    setInvalid(previous => ({ index, count: (previous?.count ?? 0) + 1 }));
    setMessage(hint);
    sound("select");
  }

  function choose(index: number, addSource = false) {
    if ((timed && !remaining) || busy || dialog || boardMotion || screen !== "play") return;
    if (index===2 && pours.some(move=>move.release)) return;
    if (selected.includes(index)) {
      setHint(undefined);
      setSelected(selected.filter(i => i !== index));
      setInvalid(null);
      setMessage(selected.length > 1 ? copy.destination : copy.guide);
      return;
    }

    // Match compatible sources in selection order against the logical board.
    const tube = tubes[index]!;
    const from = addSource && tube.length ? undefined :
      selected.find(i => typeof pour(challenge,i,index) !== "string");
    if (from === undefined) {
      if (challenge) {
        const reason = blocked(challenge,index);
        if (reason) { reject(index,fa ? reason : copy.chooseFilled); return; }
        if (timed) runClock(true);
      }
      if (!tube.length) { reject(index, copy.chooseFilled); return; }
      setInvalid(null);
      setSelected([...selected, index]);
      setMessage(copy.destination);
      sound("select");
      return;
    }

    const update = pour(challenge,from,index);
    if (typeof update === "string") return;
    if (timed) runClock(true);
    const next = challengeTubes(update);
    const board = playArea.current;
    const source = board?.querySelector(`[data-glass="${from}"] .cafe-drink`);
    const target = board?.querySelector(`[data-glass="${index}"] .cafe-drink`);
    if (!board || !source || !target) return;
    const bounds = board.getBoundingClientRect();
    const localRect = (element: Element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x: x - bounds.x, y: y - bounds.y, width, height };
    };
    const move: Pour = {
      release:lock(challenge,2) && !lock(update,2) ? lock(challenge,2) : undefined,
      hasKey:challenge?.mode==="key" && !challenge.key && from===0,
      source: from, destination: index, amount: next[index]!.length - tube.length,
      color: tubes[from]!.at(-1)!, before: tubes, after: next,
      origin: localRect(source), target: localRect(target),
    };
    setReleased("");
    history.current.push(challenge); setChallenge(update); setHint(undefined);
    if (move.hasKey) {
      const lock = board.querySelector('[data-glass="2"] .cafe-drink');
      if (lock) {
        const rect = localRect(lock);
        move.lockX = rect.x + rect.width/2;
        move.lockY = rect.y + rect.height/2;
      }
    }
    batch.current.active.add(move);
    batch.current.board = next;
    batch.current.count++;
    setTubes(next);
    setPours([...batch.current.active]);
    setInvalid(null);
    setSelected(selected.filter(i => i !== from));
    setMessage(copy.pouring);
  }

  function leaveGame() {
    changeScene(() => {
      setDialog(null);
      setScreen(homeScreen);
    });
  }

  function aid(kind:"undo"|"hint"|"show",video=false) {
    if (!challenge || busy || boardMotion || pours.length || dialog) return;
    const cost=kind==="undo"?20:kind==="show"?60:progress.hints||video?0:40;
    const chosen=selected[0];
    const previous=history.current.at(-1);
    if(kind==="undo" && !previous)return;
    if(kind==="show" && (chosen===undefined || !/[a-z]/.test(challenge.cups[chosen]!)))return;
    if(cost>progress.coins)return warnInsufficientCoins(cost);
    const path=stages[level-1]!.path;
    const step: [number,number]|undefined=kind!=="hint"?undefined:challenge.moves===0 ?
      [Number(path[0]),Number(path[1])] : solution(challenge,1200)?.[0];
    if(kind==="hint" && !step){
      setNotice(fa?"راهنمایی پیدا نشد. یک حرکت برگرد.":"No hint found. Undo a move.");
      setDialog("warning"); return;
    }
    void service(async()=>{
      if(video && await window.cafeHoppingServices?.rewardedCoins?.()!=="earned"){
        setNotice(ui.adFailed);setDialog("warning");return;
      }
      setProgress(p=>({...p,coins:p.coins-cost,hints:p.hints-Number(kind==="hint"&&!video&&!!p.hints)}));
      setSelected([]);setHint(step);setInvalid(null);
      if(step){setSelected([step[0]]);return;}
      setReleased("");
      if(kind==="undo")history.current.pop();
      const next = kind==="undo" ? previous! : {...challenge,cups:challenge.cups.map((c,i)=>i===chosen?c.toUpperCase():c)};
      const restored = addedGlass && next.cups.length<challenge.cups.length ? {...next,cups:[...next.cups,""]}:next;
      setChallenge(restored);setTubes(challengeTubes(restored));
      batch.current.count=restored.moves;
    },ui.adFailed);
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
      } else if (progress.glasses) {
        setProgress(s=>({...s,glasses:s.glasses-1}));
      } else {
        if (progress.coins < extraGlassCost) return warnInsufficientCoins(extraGlassCost);
        setProgress(state => ({ ...state, coins: state.coins - extraGlassCost }));
      }
      setChallenge(b=>({...b,cups:[...b.cups,""]}));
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
      setDialog(null);
      setScreen("store");
      loadPrices();
    });
  }

  const bazaarEnabled = fa && ready && !sandbox && previewCity < 0 && !glassTest && hasBazaar();
  function saveReceipt(receipt: Parameters<typeof creditReceipt>[1]) {
    flushSync(() => setProgress(state => creditReceipt(state, receipt)));
    if (!readProgress(key).bazaarTokens.includes(receipt.token)) throw new Error("Receipt not saved");
  }

  function loadPrices() {
    void service(async () => {
      const bridge = window.cafeHoppingServices;
      if (bazaarEnabled) {
        await deliverBazaar(saveReceipt);
        setOffers(await bazaarOffers());
        return;
      }
      const list = bridge?.purchase ? await bridge.getOffers?.() : [];
      const available = (list ?? []).filter(item => item.id && (item.coinAmount || (item.bundle && Object.hasOwn(bundles,item.bundle))) && item.formattedPrice);
      setOffers(available);
    }, ui.storeUnavailable);
  }

  function buy() {
    if (!offer) return;
    if (offer.bundle) {
      const id=offer.bundle;
      if(progress.bundles.includes(id))return;
      void service(async()=>{
        if(await window.cafeHoppingServices?.purchase?.(offer.id)!=="purchased"){setNotice(ui.purchaseFailed);return;}
        setProgress(s=>grantBundle(s,id));
        setNotice(fa?"بسته به دارایی‌ها اضافه شد":"Bundle added");setDialog(null);
      },ui.purchaseFailed);
      return;
    }
    if (offer.cosmetic) {
      const item = offer.cosmetic;
      if (progress.coins < item[3]) return warnInsufficientCoins(item[3]);
      setProgress(state => equipCosmetic(state, item));
      setDialog(null);
      return;
    }
    if (offer.glassSet) {
      const set = offer.glassSet;
      if (progress.coins < glassPrices[set]) return warnInsufficientCoins(glassPrices[set]);
      setProgress(state => equipSet(state, set));
      if (glassTest) setGlassSet(set);
      setDialog(null);
      return;
    }
    const pack = packs.find(amount => amount === offer.coinAmount);
    if (!pack) return;
    void service(async () => {
      if (bazaarEnabled) {
        if (!await deliverBazaar(saveReceipt, offer)) { setNotice("خرید لغو شد."); return; }
        setDialog(null);
        setNotice("+" + coins(pack));
        return;
      }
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
    if (progress.muted) void musicPlayer.current?.play().catch(() => undefined);
    else {
      for (const clip of effects.current) clip.pause();
      effects.current.clear();
      musicPlayer.current?.pause();
    }
    setProgress(state => ({ ...state, muted: !state.muted }));
  }

  const beforeRelease = pours.some(m=>m.release) ? history.current.find(b=>lock(b,2) && b.moves===challenge.moves-1) ?? history.current.filter(b=>lock(b,2)).at(-1) : undefined;
  const displayChallenge = beforeRelease ?? challenge;
  const running = runningPours(pours);
  const occupied = (index: number) => running.find(p => p.source === index || p.destination === index);
  // A queued glass keeps its previous contents until its animation takes over.
  const shownTubes = tubes.map((tube, i) =>
    pours.find(p => p.source === i || p.destination === i)?.before[i] ?? tube);
  const visibleCity = progress.arrivedCity;
  const room = cities[visibleCity]![2];
  const playStage = Math.min(currentLevel, firstStage(visibleCity) + stagesPerCity - 1);
  const lockedControls = busy || pours.length > 0 || !!boardMotion;
  const columns = Math.ceil((shownTubes.length + (addedGlass ? 0 : 1)) / 2);
  const canDismissHelp = busy ? undefined : () => setDialog(null);

  const shownBalance = screen === "lobby" && streakBalance === progress.coins ? progress.coins - 50 : progress.coins;
  return (
    <div className="cafe-surround">
      <section className={`cafe-shell cafe-screen-${screen}`} lang={language} dir={language === "fa" ? "rtl" : "ltr"}
        aria-label={copy.title} data-screen={screen} data-reduced-motion={reducedMotion}>
        <audio ref={musicPlayer} src={music} loop preload="auto" />
        {story && <Story from={story[0]} to={story[1]} fa={fa} finish={skip=>{
          // Release the story lock before the transition snapshots scene.inert.
          flushSync(() => setStory(null));
          if (story[1]===3) {
            try {localStorage.setItem(key+"-intro","1");} catch {}
            if (!skip) start(1,false);
          }
        }}/>}
        {/* The transition manager owns inert on its own layer. */}
        <div inert={!!story || !!coach}>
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
            <Title>{language === "fa" ? <img src={`${art}/scenes/title-fa.webp`} alt={copy.title} /> : copy.title}</Title>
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
        {(screen === "upgrades" || screen === "daily" || screen === "replay" || screen === "gifts" || screen === "lobby" || screen === "play" || screen === "store") && (
          <GameHeader fa={fa} back={screen==="upgrades" || screen==="daily" || screen==="gifts" || screen==="replay"} title={screen==="upgrades" ? (fa?"ارتقای کافه":"Upgrades") : screen==="daily" || (screen==="play" && daily) ? (fa?"چالش روزانه":"Daily challenge") : screen==="replay" ? (fa?"تکرار مراحل":"Replay") : screen==="gifts" ? (fa?"هدیه روزانه":"Daily gift") : screen === "play" ? ui.level(n(level)) : screen === "lobby" ? undefined : fa ? "فروشگاه" : "Shop"}
            actionLabel={screen === "store" || screen==="upgrades" || screen==="daily" || screen==="gifts" || screen==="replay" ? ui.back : ui.settings}
            onAction={() => {
              if (screen==="upgrades" || screen==="daily" || screen==="gifts" || screen==="replay") return changeScene(()=>setScreen("lobby"));
              if (screen !== "store") return setDialog("settings");
              changeScene(() => { setShopTab("glasses"); setScreen(storeOrigin); });
            }}
            balance={n(shownBalance)} walletLabel={coins(shownBalance) + (fa ? "، خرید سکه" : ", buy coins")}
            disabled={lockedControls || !!dialog} onCoins={storeReady ? () => openStore(true) : undefined}
            tab={screen === "store" ? shopTab : undefined}
            onTab={tab => {
              if (tab === "coins") return openStore(true);
              setNotice("");
              setShopTab(tab);
            }} />
        )}
        {screen === "lobby" && (
          <div className="cafe-entry cafe-lobby" data-invite={lesson===1 && !dialog}>
            <LobbyInterior clearTable upgrades={roomMask(progress,room)} city={visibleCity} muted={progress.muted} reduced={reducedMotion} />
            <button type="button" className="lobby-shortcut cafe-lobby-shop" hidden={!storeReady} aria-label={ui.store} onClick={() => openStore()}>
              <img src="/assets/cafegard/club/store.webp" alt=""/>
            </button>
            <button type="button" className="lobby-shortcut replay-button"
              aria-label={fa?"تکرار مراحل":"Replay stages"} hidden={taught<12} disabled={lockedControls || !!dialog}
              onClick={()=>{
                setReplay(progress.stars[currentLevel] ? currentLevel : Math.max(1,currentLevel-1));
                setNotice("");
                changeScene(()=>setScreen("replay"));
              }}>
              <i className="club-icon ticket" aria-hidden="true"/>
            </button>
            {taught>=10 && [0,1,2,3,4].map(i=><button key={i} type="button" className="streak-cup"
              data-piece={pieces[i]} data-full={i<streakCount} aria-label={streakLabel}
              style={{...placement(table[pieces[i]!]),left:(5+i*14.8)+"%"}}
              aria-describedby={streakTip?"streak-tip":undefined}
              onClick={e=>{
                reactToTap(e.currentTarget,i===4?"gold":i<streakCount?"tea":"cup");
                sound(i===4?"filled":i<streakCount?"pour":"select");
                window.clearTimeout(tipTimeout.current);
                setStreakTip(true);
                tipTimeout.current = window.setTimeout(()=>setStreakTip(false),4000);
              }}>
                <span className="streak-china"><TableArt gold={i===4} empty={i>=streakCount} turquoise={!!(roomMask(progress,room)&2)}/></span>
                <span className="streak-steam" hidden={i>=streakCount} aria-hidden="true">
                  <svg viewBox="42 232 100 150"><TeaSteam/></svg>
                </span>
                {i===4 && streakPending && <img className="streak-coin" ref={streakCoin} alt="" src={art+"/header/coin.webp"}/>}
            </button>)}
            {streakTip && <div role="tooltip" id="streak-tip">
              <strong>{streakLabel}</strong>
              <span>{fa?"۵ برد پشت سر هم، ۵۰ سکه جایزه!":"Win 5 in a row for 50 coins!"}
                <img src={art+"/header/coin.webp"} alt=""/>
              </span>
            </div>}
            <nav className="lobby-activities" aria-label={fa?"فعالیت‌ها":"Activities"}>
              {([
                ["gifts",fa?"هدیه روزانه":"Daily gift",progress.loginDay!==today],
                ["daily",fa?"چالش روزانه":"Daily challenge",progress.dailyDay!==today],
                ["upgrades",fa?"ارتقای کافه":"Upgrade café",false],
              ] as const).map(([target,label,available])=>
                <button key={target} data-target={target} type="button" className="lobby-shortcut" aria-label={label} title={label}
                  hidden={target==="upgrades" ? !progress.stars[1] : taught<5} disabled={lockedControls || !!dialog}
                  onClick={()=>{
                    setToday(dayKey());
                    setNotice("");
                    changeScene(()=>setScreen(target));
                  }}>
                  <img src={"/assets/cafegard/club/nav-"+target+".webp"} alt=""/>
                  {available && taught>=5 && <img className="club-dot" src="/assets/cafegard/club/dot.webp" alt=""/>}
                </button>)}
              {storeReady && window.cafeHoppingServices?.rewardedCoins && !progress.ownedGlassSets.includes("vintage") && (
                <button className="lobby-trial"
                  aria-label={progress.trial
                    ? (fa ? "لیوان ویژه، "+n(progress.trial)+" مرحله باقی مانده" : "Special glass, "+progress.trial+" levels left")
                    : (fa ? "با تماشای ویدئو، لیوان ویژه برای ۳ مرحله" : "Watch a video for 3 levels with the special glass")} disabled={busy || !!progress.trial || lockedControls || !!dialog} onClick={()=>void service(async()=>{
                  if(await window.cafeHoppingServices?.rewardedCoins?.()==="earned")setProgress(p=>({...p,trial:3}));
                  else setNotice(ui.adFailed);
                },ui.adFailed)}>
                  <img className="trial-glass" src={art+"/shop/empty-vintage.webp"} alt=""/>
                  {!progress.trial && <img className="trial-video" src={art+"/scenes/reward-tv.webp"} alt=""/>}
                  <span>{n(progress.trial || 3)} {fa?"مرحله":"levels"}</span>
                </button>)}
            </nav>
            <section inert={!!lesson} className="cafe-order-ticket" data-piece="ticket"
              style={{ ...placement(table.ticket), "--ticket-art": `url("${ticketArt(visibleCity)}")` } as CSSProperties}>
              <TicketLabel city={city(visibleCity)} stage={ui.level(n(playStage))} />
              <DecorButton icon="play" className="icon-control primary-icon" aria-label={ui.play} onClick={() => start(playStage)} />
            </section>
          </div>
        )}
        {screen === "complete" && (
          <div className="cafe-entry cafe-journey">
            <CityScene city={visibleCity} arrival={false} />
            <h1>{city(visibleCity)} {language === "fa" ? "تکمیل شد!" : "complete!"}</h1>
            <div className="city-finish">
              <div role="status" className="coin-prize">
                <img src={art+"/header/coin.webp"} alt={fa?"سکه":"coins"}/>
                <bdi dir="ltr">+{n(cityBonus)}</bdi>
                <span>{fa?"جایزهٔ شهر":"City bonus"}</span>
                {reward>cityBonus && <small>{fa?"مرحله":"Stage"} <bdi dir="ltr">+{n(reward-cityBonus)}</bdi></small>}
              </div>
              <button type="button" className="journey-cta" onClick={() => changeScene(() => {
              if (travelPending) setScreen("route");
              else {
                setProgress(state => ({ ...state, finalSeen: true }));
                setScreen("lobby");
              }
            })}>{travelPending ? (fa ? "سفر به " : "Visit ") + city(destination) : ui.home}</button>
            </div>
          </div>
        )}
        {screen === "route" && (
          <div className="cafe-entry cafe-journey">
            <CityScene city={destination} arrival />
            <h1 className="arrival-title">{language === "fa" ? "به " + city(destination) + " خوش اومدی!" : "Welcome to " + city(destination) + "!"}</h1>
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
            <div className="cafe-counter-scene" data-table={progress.equippedTable} aria-hidden="true"
              style={{ "--table-art": "url(" + shopArt(progress.equippedTable) + ")" } as CSSProperties}>
              <img src={"/assets/cafegard/cities/cafe-"+cities[cityIndex(level)]![2]+".webp"} alt="" />
            </div>
            {level===1 && !daily && !won(challenge) && (
              <div className="toranj-coach">
                <img src={art+"/story/guide.webp"} alt={fa?"ترنج":"Toranj"}/>
                <div role="status">
                  {selected.length>0
                    ? !challenge.moves
                      ? (fa?"حالا یکی از لیوان‌های خالی رو بزن تا شربت بالایی رو بریزم توش.":"Tap an empty glass so I can pour the top layer.")
                      : (fa?"یه لیوان خالی یا یه لیوان با همین رنگ روی شربت پیدا کن.":"Find an empty glass or one with the same color on top.")
                    : !challenge.moves
                      ? (fa?"کمکم می‌کنی؟ اول یکی از شربت‌های ردیف بالا رو بزن.":"Can you help me? Tap a drink in the top row.")
                      : (fa?"آفرین! بیا شربت‌های هم‌رنگ رو توی یه لیوان جمع کنیم.":"Nice! Let’s bring each color together in one glass.")}
                </div>
              </div>
            )}
            {challenge && <Objective board={displayChallenge} n={n} fa={fa} left={remaining}/>}
            <div key={attempt} className="cafe-board" role="group" aria-label={copy.board}
              style={{ "--columns": columns } as CSSProperties}>
              {[0, 1].map(row => {
                const split = columns;
                return (
                  <div className="cafe-board-row" key={row}>
                    {shownTubes.slice(row === 0 ? 0 : split, row === 0 ? split : undefined).map((tube, offset) => {
                      const index = row * split + offset;
                      const filled = served(challenge,index);
                      const move = occupied(index);
                      return (
                        <button key={index} type="button" data-glass={index}
                          className={`cafe-cup${selected.includes(index) ? " is-selected" : ""}${filled ? " is-filled" : ""}${move ? " is-in-flight" : ""}`}
                          aria-label={[`${copy.glass} ${n(index + 1)}`, ...(filled ? [copy.complete] : []), tubes[index]!.map((color, i) => visibleColor(tubes[index]!, i) === "hidden" ? (fa ? "پنهان" : "Hidden") : copy.colors[color]).reverse().join(copy.separator) || copy.empty].join(copy.separator)}
                          aria-pressed={selected.includes(index)}
                          data-hint={hint?.[1]===index || undefined}
                          disabled={busy || !!boardMotion || filled}
                          onPointerDown={e => {
                            if (e.button === 0) presses.current.set(e.pointerId, e.timeStamp);
                          }}
                          onContextMenu={e => e.preventDefault()}
                          onPointerLeave={e => presses.current.delete(e.pointerId)}
                          onPointerCancel={e => presses.current.delete(e.pointerId)}
                          onPointerUp={e => {
                            const start = presses.current.get(e.pointerId);
                            presses.current.delete(e.pointerId);
                            if (start !== undefined && e.button === 0) choose(index, e.shiftKey || e.timeStamp - start >= multiSelectDelay);
                          }}
                          onClick={e => { if (!e.detail) choose(index, e.shiftKey); }}>
                          {invalid?.index === index && <span key={invalid.count} className="cafe-invalid" aria-hidden="true" />}
                          <span className="cafe-drink">
                            <Glass order={challenge?.tip===null && challenge.order ? colors[challenge.order[challenge.delivered??0]!] : undefined} layers={tube} reducedMotion={reducedMotion} glassSet={activeGlassSet} />
                            {challenge && !move && <ChallengeArt set={activeGlassSet} board={index===2 ? displayChallenge : challenge} i={index} fa={fa}/>}
                            {index===2 && released && <GlassSeal set={activeGlassSet} seal={released} releasing/>}
                            {challenge?.tip && tube[0]===colors[challenge.order!.at(-1)!] && filled && !progress.claimedTips.includes(level) && !daily && !move &&
                              <span className="stage-tip" dir="ltr">+{n(15)}{[0,1,2].map(k=><img alt="" key={k} src={art+"/header/coin.webp"}/>)}</span>}
                            {filled && completedGlass(tube) && !move && <Garnish color={tube[0]!} set={activeGlassSet}
                              decorSrc={progress.equippedDecor === "fruit" ? undefined : shopArt(progress.equippedDecor)} />}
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
            <div className="stage-tools">
              <button disabled={lockedControls || !history.current.length} onClick={()=>aid("undo")}>
                <img className="aid-icon" alt="" src={art+"/header/undo.webp"}/>
                {fa?"برگشت":"Undo"}<span>{n(20)}<img alt="" src={art+"/header/coin.webp"}/></span>
              </button>
              <button disabled={lockedControls || !!hint} onClick={()=>aid("hint")}>
                <img className="aid-icon" alt="" src={art+"/header/hint.webp"}/>
                {fa?"راهنما":"Hint"}<span>{progress.hints?(fa?"رایگان":"Free"):<>{n(40)}<img alt="" src={art+"/header/coin.webp"}/></>}</span>
              </button>
              {challenge?.mode==="hidden" && <button disabled={lockedControls || selected[0]===undefined || !/[a-z]/.test(challenge.cups[selected[0]]!)}
                onClick={()=>aid("show")}>
                <svg viewBox="0 0 32 32" aria-hidden="true"><path fillRule="evenodd" d="M1 16Q16-5 31 16Q16 37 1 16M10 16a6 6 0 1 0 12 0 6 6 0 1 0-12 0"/><circle cx="16" cy="16" r="3"/></svg>
                {fa?"آشکار کن":"Reveal"}<span>{n(60)}<img alt="" src={art+"/header/coin.webp"}/></span>
              </button>}
              {window.cafeHoppingServices?.rewardedCoins && <button disabled={lockedControls} onClick={()=>aid("hint",true)}>
                <img alt="" src={art+"/shop/controls/play.webp"}/>{fa?"راهنما":"Hint"}<span>{fa?"ویدیو":"Video"}</span>
              </button>}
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
            {running.map(move => <PourAnimation key={move.source} move={move} reducedMotion={reducedMotion} onTransfer={transfer} onFinish={finish} glassSet={activeGlassSet} />)}
          </div>
        )}
        {screen === "store" && (
          <Shop key={shopTab} tab={shopTab} progress={progress} glass={activeGlassSet} fa={fa} n={n}
            busy={busy} notice={notice} today={today} offers={offers} onAd={watchAd}
            clearNotice={() => setNotice("")}
            choose={(item, pack) => {
              setNotice("");
              if (pack?.bundle) {
                setOffer({...pack,preview:item.image,items:bundles[pack.bundle][fa?"fa":"en"]});
              } else if (item.pack) {
                if (!pack) { setDialog("warning"); return; }
                setOffer({ id: pack.id, coinAmount: item.pack, formattedPrice: pack.formattedPrice,
                  preview: item.image, title: item.name, items: item.name });
              } else if (item.owned) {
                const { glass, cosmetic } = item;
                if (glass) {
                  setProgress(state => equipSet(state, glass));
                  if (glassTest) setGlassSet(glass);
                }
                if (cosmetic) setProgress(state => equipCosmetic(state, cosmetic));
                return;
              } else if (progress.coins < item.price) {
                return warnInsufficientCoins(item.price);
              } else {
                setOffer({ id: item.id, glassSet: item.glass, cosmetic: item.cosmetic,
                  preview: item.image, title: item.name, items: item.name, formattedPrice: coins(item.price) });
              }
              setDialog("purchase");
            }} />
        )}
        {(screen === "win" || screen === "loss") && (
          <section className="cafe-result" data-result={screen} aria-label={ui.level(n(level))}>
            <div className="result-portrait">
              <img src={sceneArt("barista-" + screen)} alt="" />
              <span>{ui.level(n(level))}</span>
            </div>
            {screen==="win" && <div className="win-stars" role="img" aria-label={n(starsWon)+(fa?" از ۳ ستاره":" of 3 stars")}>
              {[1,2,3].map(i=><img key={i} alt="" data-earned={starsWon>=i} src={art+"/club/star.webp"}/>)}
            </div>}
            <div className="result-body">
              <h2>{screen === "win" ? (fa ? "برنده شدی!" : "You won!") : timed && !remaining ? (fa ? "وقت تموم شد!" : "Time’s up!") : (fa ? "حرکتی نمونده!" : "No moves left!")}</h2>
              <div className="result-detail">
                {screen === "win" ? (
                  <div className="result-reward" role="status">
                    {reward > 0 ? <>
                      <img src={art + "/header/coin.webp"} alt="" />
                      <span dir={fa ? "rtl" : "ltr"}><bdi dir="ltr">+{n(reward)}</bdi> {fa ? "سکه" : "coins"}</span>
                    </> : <small>{fa ? "جایزه قبلاً دریافت شده" : "Reward already claimed"}</small>}
                  </div>
                ) : !addedGlass && (!timed || remaining > 0) && (
                  <button type="button" className="result-extra" onClick={openHelp} aria-haspopup="dialog">
                    <img src={art+"/shop/empty-classic.webp"} alt="" />
                    {fa?"ادامه با لیوان اضافه":"Continue with extra glass"}
                  </button>
                )}
              </div>
              {screen==="win" && <>
                {winDetails && <div className="sr-only">{winDetails}</div>}
                {offersDouble && <button className="win-double" aria-label={fa?"جایزه دوبرابر! با تماشای ویدیو":"Double reward! Watch a video"} disabled={busy} onClick={()=>void service(async()=>{
                  if(await window.cafeHoppingServices?.rewardedCoins?.()!=="earned"){setNotice(ui.adFailed);return;}
                  setProgress(p=>({...p,coins:p.coins+reward}));setReward(reward*2);setDoubled(true);
                },ui.adFailed)}>
                  <img alt="" src={art+"/scenes/reward-tv.webp"}/>
                  <bdi dir={fa?"rtl":"ltr"}>{fa?"جایزه دوبرابر!":"Double reward!"}</bdi>
                  <img alt="" src={art+"/header/coin.webp"}/>
                </button>}
                {notice && <small role="status">{notice}</small>}
              </>}
              {offersDouble && secondsLeft > 0 ? (
                <div className="win-countdown" role="timer">
                  {fa ? "ادامه تا " + n(secondsLeft) + " ثانیهٔ دیگر" : "Continue in " + secondsLeft + "s"}
                </div>
              ) : <div className="result-actions">
                <button type="button" aria-label={ui.home} disabled={busy} onClick={leaveGame}><img src={sceneArt("nav-home")} alt="" /></button>
                {screen === "loss"
                  ? <button type="button" className="result-retry" disabled={busy} onClick={() => start()}>
                      <bdi>{ui.retry}</bdi>
                      <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 13a11 11 0 1 1 1 9M5 5v8h8"/>
                      </svg>
                    </button>
                  : <button type="button" className="result-next" disabled={busy} onClick={() => daily || replaying || lesson ? leaveGame() : level < totalStages && !travelPending ? start(level + 1,false) : leaveGame()}>
                      <bdi>{daily || replaying || lesson ? ui.home : travelPending ? ui.route : level < totalStages ? ui.nextStage : ui.done}</bdi>
                      <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor"
                        strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 16h21M17 6l10 10-10 10" />
                      </svg>
                    </button>}
              </div>}
            </div>
          </section>
        )}

        {screen==="upgrades" && <UpgradeMenu initialFocus={previewFocus} cupsReady={taught>=10} onPick={lesson===1 ? finishLesson : undefined} espresso={lesson===3} fa={fa} n={n} progress={progress} id={room} busy={busy}
          preview={mask=><><LobbyInterior upgrades={mask} city={visibleCity} muted reduced={reducedMotion} />{taught>=10 && <div className="sample-cup" style={samplePosition}><TableArt turquoise={!!(mask&2)}/></div>}</>}
          buy={(i,alt,cost)=>{
            const free=cost>0 && freeUpgrade(progress,i);
            if (!free && progress.coins<cost) {
              if (lesson===3 && i===4 && !progress.espressoGift) return setCoach("short");
              return warnInsufficientCoins(cost);
            }
            setProgress(p=>equipRoom(p,room,i,alt));
            if(free) setCoach("praise");
            if(lesson===3 && i===4 && alt===1) {
              finishLesson();
              setCoach("shop");
            }
          }}/>}
        {screen==="daily" && <DailyChallenge fa={fa} n={n} claimedDay={progress.dailyDay} busy={busy} play={id=>start(id,true)} />}
        {screen==="gifts" && <DailyGifts fa={fa} n={n} progress={progress} busy={busy} today={today}
          claim={()=>{
            const day = dayKey();
            setToday(day);
            setProgress(p=>claimGift(p,day));
          }}/>}
        {screen==="replay" && <ReplayStages fa={fa} n={n} city={city} stars={progress.stars}
          selected={replay} select={setReplay} busy={busy} play={()=>start(replay,false)} />}
        {dialog === "settings" && (
          <Modal title={ui.settings} className="cafe-settings" dismiss={() => setDialog(null)}>
            <button type="button" className="cafe-settings-close" aria-label={language === "fa" ? "بستن" : "Close"}
              onClick={() => setDialog(null)} />
            <div className="cafe-settings-options">
              {[
                { icon: "sound", label: ui.sound, checked: !progress.muted, toggle: toggleSound },
                { icon: "vibration", label: language === "fa" ? "ویبره" : "Vibration", checked: progress.vibration,
                  toggle: () => {
                    if (!progress.vibration) navigator.vibrate?.(25);
                    else navigator.vibrate?.(0);
                    setProgress(state => ({ ...state, vibration: !state.vibration }));
                  } },
              ].map(({ icon, label, checked, toggle }) => (
                <button key={icon} type="button" className="cafe-settings-option" role="switch"
                  aria-checked={checked} onClick={toggle}>
                  <img src={settingsArt(icon)} alt="" />
                  <span>{label}</span><span className="cafe-settings-toggle" aria-hidden="true" />
                </button>
              ))}
            </div>
            {screen !== "play" && fa && ready && <BazaarSettings warn={message => { setNotice(message); setDialog("settingsWarning"); }} />}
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
              <button type="button" className="cafe-extra-coins" data-free={!!progress.glasses}
                aria-label={progress.glasses ? undefined : (fa ? "خرید با "+n(extraGlassCost)+" سکه" : "Buy for "+n(extraGlassCost)+" coins")}
                onClick={() => requestExtraGlass("coins")} disabled={busy || addedGlass}>
                {progress.glasses ? (fa?"استفاده رایگان":"Use free glass") : <>
                  <img src={art+"/header/coin.webp"} alt={fa?"سکه":"coins"}/>
                  <bdi>{n(extraGlassCost)}</bdi>
                </>}
              </button>
              {!progress.glasses && window.cafeHoppingServices?.rewardedGlass && <>
                <span>{fa?"یا":"or"}</span>
                <button type="button" className="cafe-extra-video" aria-label={ui.watch}
                  onClick={() => requestExtraGlass("video")} disabled={busy || addedGlass}>
                  <img src={art+"/scenes/reward-tv.webp"} alt=""/>
                </button>
              </>}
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
        {(dialog === "warning" || dialog === "settingsWarning" || dialog === "insufficientCoins") && (
          <WarningPopup message={notice || ui.storeUnavailable} language={language}
            dismiss={() => { setNotice(""); setDialog(dialog === "settingsWarning" ? "settings" : null); }}
            action={dialog === "insufficientCoins" && storeReady ? {
              label: fa ? "دریافت سکه" : "Get coins",
              onClick: () => { setDialog(null); openStore(true); },
            } : undefined} />
        )}
        {dialog === "purchase" && offer && (
          <Modal title={offer.title} className="purchase-confirm" tone="wood" dismiss={busy ? undefined : () => setDialog(null)}>
            <img className="purchase-preview" src={offer.preview} alt=""/>
            {offer.bundle && <p>{offer.items}</p>}
            <bdi className="purchase-price">{offer.formattedPrice}</bdi>
            {notice && <p role="status">{notice}</p>}
            <DecorButton onClick={buy} disabled={busy}>{busy ? ui.waiting : ui.purchase}</DecorButton>
            <DecorButton tone="teal" onClick={() => setDialog(null)} disabled={busy}>{ui.back}</DecorButton>
          </Modal>
        )}
        </div>
        </div>
        {(screen === "route" || screen === "complete") && (
          <button type="button" className="wallet" disabled={lockedControls || !!dialog}
            aria-label={coins(progress.coins) + (fa ? "، خرید سکه" : ", buy coins")} onClick={() => openStore(true)}>
            <bdi dir="ltr" style={{ fontSize: Math.min(5, 29 / n(progress.coins).length) + "cqw" }}>{n(progress.coins)}</bdi>
          </button>
        )}
        {!dialog && (coach || (lesson && (screen==="lobby" || (lesson===1 && screen==="upgrades")))) ?
          <CafeLesson fa={fa} amount={n(missing)}
            step={coach ?? (lesson===1 ? (screen==="upgrades"?"edit":"invite") :
              lesson===3 ? ((progress.upgrades[room]??0)&16 ? "shop" : "espresso") :
              lesson===5 ? "giftDay" : lesson===10 ? "streak" : "replay")}
            next={step=>{
              if(step==="invite" || step==="espresso") return changeScene(()=>setScreen("upgrades"));
              if(step==="short") return changeScene(()=>{
                setShopTab("coins"); setStoreOrigin("upgrades");setScreen("store");setCoach("gift");
              });
              if(step==="giftDay") return setCoach("daily");
              if(step==="gift") {
                setProgress(p=>p.espressoGift?p:{...p,espressoGift:true,coins:Math.max(p.coins,espressoPrice)});
                setCoach("paid");
                return;
              }
              if(step==="paid") return changeScene(()=>{
                setShopTab("glasses");setScreen("upgrades");setCoach(null);
              });
              setCoach(null);
              if(step!=="praise" && lesson) finishLesson();
              if(step==="shop") openStore();
            }}/> : null}
        <div ref={sceneOverlay} className="cafe-transition-overlay" aria-hidden="true" />
      </section>
    </div>
  );
}
