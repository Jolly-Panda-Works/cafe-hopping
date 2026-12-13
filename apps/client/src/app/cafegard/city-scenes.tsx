import { useEffect, useId, useRef } from "react";
import { cities } from "./journey";
import "./city-scenes.css";

const art = (name: string) => "/assets/cafegard/scenes/" + name + ".webp";
const paintings = cities.map(([, , id]) => ({
  view: art("view-" + id), medal: art("medal-" + id), mirror: art("view-" + id)
}));
export const cityAssets = [...new Set([art("lobby"), art("lobby-phone"), art("barista-poses"), art("journey-header"), art("car"), art("celebration"),
  ...paintings.flatMap(p => Object.values(p))])];

// Each band repeats exactly one pane height, so the loop never jumps.
const rainBands = [65, 36, 16].map((count, band) =>
  Array.from({ length: count }, (_, i) => {
    const x = 278 + (i * 73 + band * 41) % 177;
    const y = (i * i * 31 + i * 137 + band * 93) % 360;
    return `M${x} ${y}l-.6 ${5 + i % 7 + band * 4}`;
  }).join(" "));

function RainAudio({ muted }: { muted: boolean }) {
  const player = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const clip = player.current!;
    clip.volume = .095;
    const sync = () => {
      if (muted || document.hidden) clip.pause();
      else if (clip.paused) void clip.play().catch(() => undefined);
    };
    sync();
    document.addEventListener("pointerup", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clip.pause();
      document.removeEventListener("pointerup", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [muted]);
  return <audio ref={player} loop preload="none" src="/assets/cafegard/scenes/window-rain.mp3" />;
}

// 8 columns, 10 rows. The last two rows lower the cup directly from the smile.
const sequence: Keyframe[] = [];
function playFrames(from: number, to: number) {
  const step = Math.sign(to - from);
  for (let frame = from; frame !== to; frame += step) {
    const x = (frame % 8) * 88;
    const y = Math.floor(frame / 8) * 88;
    sequence.push({ transform: `translate(-${x}px, -${y}px)`, easing: "steps(1, end)" });
  }
}
playFrames(0, 9);
playFrames(9, 0);
playFrames(0, 46);
playFrames(45, 64);
playFrames(63, 80);
playFrames(27, -1);

function Barista({ reduced }: { reduced: boolean }) {
  const sprite = useRef<SVGImageElement>(null);
  useEffect(() => {
    if (reduced || !sprite.current?.animate) return;
    const animation = sprite.current.animate(sequence, {
      id: "brew-coffee", duration: (sequence.length - 1) * 1000 / 24, iterations: Infinity,
    });
    return () => animation.cancel();
  }, [reduced]);

  return <svg x="8" y="207" width="88" height="79" overflow="hidden">
    <image ref={sprite} href={art("barista-poses")} width="704" height="880" />
  </svg>;
}

export function LobbyInterior({ city, muted, reduced }: { city: number; muted: boolean; reduced: boolean }) {
  const rainy = ["tehran", "rasht"].includes(cities[city]![2]);
  const uid = useId().replace(/:/g, "");
  return <>{rainy && <RainAudio muted={muted} />}{[false, true].map(phone => {
    const id = uid + (phone ? "tall" : "regular");
    const height = phone ? 1000 : 800;
    const offset = phone ? 156 : 0;
    return <svg key={id} className={phone ? "lobby-interior tall" : "lobby-interior regular"}
      viewBox={`0 0 450 ${height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <image href={art(phone ? "lobby-phone" : "lobby")} width="450" height={height} preserveAspectRatio="none"/>
      <g transform={`translate(0 ${offset})`}>

          <defs><clipPath id={id}>
            <path d="M288 279V130L359 99V278Z M370 94L419 72V277H370Z M430 68L450 60V276H431Z
              M292 117Q310 52 358 10V87Z M370 82V2Q394 -16 418 -23V61Z M430 55V-27L450 -32V46Z"/>
          </clipPath></defs>
          {city !== 0 && <image href={paintings[city]!.view} x="284" y="-33" width="170" height="313"
            preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`}/>}
          {rainy && <g clipPath={`url(#${id})`} className="window-rain">
            {rainBands.map((path, i) => <g key={i}>
              <path d={path} transform="translate(0 -420)" />
              <path d={path} transform="translate(0 -60)" />
            </g>)}
          </g>}
        <Barista reduced={reduced} />
        <defs>
          <linearGradient id={id + "mist"} x1="0" x2="0" y1="1" y2="0">
            <stop stopColor="#fff7df" stopOpacity="0" />
            <stop offset=".18" stopColor="#fff7df" />
            <stop offset=".65" stopColor="#ffedda" stopOpacity=".65" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g className="room-steam" stroke={`url(#${id}mist)`}>
          <path d="M88 382 C100 361 66 357 86 338 S101 312 77 288"/>
          <path d="M97 382 C77 360 118 352 96 332 S84 310 105 297"/>
          <path d="M100 380 Q110 366 95 351 T98 320 Q118 305 88 284"/>
          <path d="M84 381 Q73 367 91 352 T86 321 Q70 305 100 284"/>
        </g>
      </g>
    </svg>;
  })}</>;
}

// Coordinates follow the two 887 x 1774 reference plates. Foreground hands, window rails
// and dashboard remain fixed when a city painting changes.
export function CityScene({ city, arrival }: { city: number; arrival: boolean }) {
  const id = useId().replace(/:/g, "");
  const { view, medal, mirror } = paintings[city]!;
  return <svg className="journey-art" viewBox="0 0 887 1774" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <clipPath id={id+"window"}>
        <path d="M32 517L33 385Q86 202 268 141V445Q197 451 195 517Z
          M288 134Q423 103 555 151V315Q449 314 388 394L356 478L318 478Q312 455 288 446Z
          M574 159Q651 205 683 350L665 353Q627 320 574 316Z
          M35 530H195L190 566L125 701L74 655L35 615Z"/>
      </clipPath>
      <clipPath id={id+"glass"}><path clipRule="evenodd" d="M0 364Q145 330 260 316L253 357
        Q154 358 134 372Q114 384 108 431Q104 462 146 463L239 463L246 477L244 510
        Q224 515 224 530Q190 556 222 578Q224 594 244 600L244 617L229 628L226 686
        L276 686L272 625L259 614L259 598Q282 593 283 578Q312 553 283 531
        Q279 512 258 509L258 477L271 466L271 461L390 457Q431 455 424 419
        Q419 365 387 362L282 357L296 308Q585 278 887 281V941L140 946Q87 909 0 884Z"/></clipPath>
      <clipPath id={id+"mirror"}><path d="M120 435Q122 380 155 378Q280 362 386 376Q406 377 412 429Q414 444 388 445L143 452Q120 451 120 435Z"/></clipPath>
      <clipPath id={id+"disk"}><path d="M172 645H450V909H351Q310 886 271 906H172Z"/></clipPath>
    </defs>
    <image href={art(arrival ? "car" : "celebration")} width="887" height="1774"/>
    {arrival ? <>
      <g clipPath={`url(#${id}glass)`}>
        <image href={view} y="160" width="887" height="887"/>
      </g>
      <g clipPath={`url(#${id}mirror)`}>
        <image href={mirror} x="-415" y="252" width="300" height="300" transform="scale(-1 1)" opacity=".74"/>
      </g>
    </> : <>
      <g clipPath={`url(#${id}window)`}><image href={view} x="-255" y={city === 0 ? 52 : -15} width="950" height="950"/>
      </g>
      <image href={medal} x="175" y="642" width="267" height="267" clipPath={`url(#${id}disk)`}/>
    </>}
  </svg>;
}
