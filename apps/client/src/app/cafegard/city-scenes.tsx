import { reactToTap } from "./lobby-reactions";
import { gsap } from "gsap";
import { useEffect, useId, useRef, useState } from "react";
import { ForegroundLamp, InteriorDetails } from "./cafe-upgrades";
import { cities } from "./journey";
import "./city-scenes.css";

const club="/assets/cafegard/club/";
const art = (name: string) => "/assets/cafegard/scenes/" + name + ".webp";
const paintings = cities.map(([, , id], index) => {
  const view = index < 4 ? art("view-" + id) : "/assets/cafegard/cities/window-" + id + ".webp";
  return { view, windshield:art("arrival-" + id), medal:art("medal-" + id) };
});
export const cityAssets = [...new Set([art("lobby"), art("tea-gold"), art("clear-table"), art("lobby-phone"), art("barista-poses"), art("barista-stir"), art("barista-wave"), art("barista-walk"), art("barista-actions"), art("journey-header"), art("car"), art("celebration"),
  ...paintings.slice(0,4).flatMap(p => [p.view, p.medal])])];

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

// Both sheets have sixteen columns. The second sheet starts below the 12 action rows.
const cell = 88;
const columns = 16;
const coffee = 192;
const stirStart = 352;
const waveStart = stirStart + 64;
const walkStart = waveStart + 128;
const fps = 48;
const smoothStep = (t: number) => t * t * (3 - 2 * t);
// Sample 24 fps video clips on the same timeline as the 48 fps poses.
const clip = (start: number, end: number) =>
  range(start * 2, end * 2).map(tick => tick / 2);
// The 24 fps clip ends just before the spoon changes shape. Retrace the lift to lower it.
const stirFrames = Array.from({ length: 221 }, (_, tick) => stirStart + Math.min(tick, 220 - tick) / 2);
// Keep even the extended pitcher to the left of the machine controls.
const counterLimit = 7;
const random = (min: number, max: number) => min + Math.random() * (max - min);
const range = (start: number, end: number) =>
  Array.from({ length: Math.abs(end - start) + 1 }, (_, i) => start + i * Math.sign(end - start));
const hold = (frame: number, count: number) => Array<number>(count).fill(frame);
// Seven in-between frames connect empty hands to each prop.
function withProp(first: number, action: number[]) {
  return [...range(first, first + 6), ...action, ...range(first + 6, first)];
}
const tasks = {
  greet: () => clip(waveStart, waveStart + 127),
  pour: () => withProp(185, [...range(128, 184), ...hold(184, 24), ...range(183, 128)]),
  taste: () => withProp(57, [...range(coffee, coffee + 90), ...hold(coffee + 90, 18),
    ...range(coffee + 91, coffee + 159), ...range(coffee + 54, coffee)]),
  stir: () => withProp(57, stirFrames),
  glance: () => [...clip(waveStart, waveStart + 18), ...hold(waveStart + 18, 16), ...clip(waveStart + 18, waveStart)],
};

function Barista({ reduced, action }: { reduced: boolean; action: {name:"greet"|"pour"} | null }) {
  const actor = useRef<SVGGElement>(null);
  const nextSheet = useRef<SVGGElement>(null);
  const sheet = useRef<SVGGElement>(null);
  useEffect(() => {
    const body = actor.current;
    const sprite = sheet.current;
    const overlay = nextSheet.current;
    if (reduced || !body || !sprite || !overlay) return;

    let x = 2;
    let last: keyof typeof tasks | undefined;
    let returning = false;
    let playback: gsap.core.Tween;
    function draw(layer: SVGGElement, index: number, weight: number, mirrored = false) {
      const facing = mirrored ? `translate(${cell} 0) scale(-1 1) ` : "";
      layer.setAttribute("transform", `${facing}translate(-${index % columns * cell} -${Math.floor(index / columns) * cell})`);
      layer.style.opacity = String(weight);
    }

    function visit() {
      const frames: { tick: number; index: number; x: number; y: number; mirrored: boolean }[] = [];
      function frame(index: number, y = 0, mirrored = false) {
        const prev = frames.at(-1);
        // Keep the source cadence within clips. Give discontinuities their own
        // time interval, even when turning mirrors the very same atlas cell.
        const turning = prev && prev.mirrored !== mirrored;
        const cut = prev && Math.abs(prev.index - index) > 1;
        const ticks = turning ? 6 : cut ? 10 : 1;
        const tick = prev ? prev.tick + ticks : 0;
        frames.push({ tick, index, x, y, mirrored });
      }
      function walk(to: number, entering: boolean) {
        const from = x;
        const steps = 62;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const progress = entering ? Math.sin(t * Math.PI / 2) : 1 - Math.cos(t * Math.PI / 2);
          x = from + (to - from) * progress;
          frame(walkStart + i / 2, 0, !entering);
        }
      }

      if (returning) walk(random(-4, counterLimit), true);
      returning = true;
      const choices = Object.keys(tasks) as (keyof typeof tasks)[];
      const count = Math.random() < .5 ? 2 : 3;
      for (let j = 0; j < count; j++) {
        const available = choices.filter(name => name !== last &&
          !(last === "taste" && name === "stir") && !(last === "stir" && name === "taste"));
        const task = !last ? action?.name ?? "greet" : available[Math.floor(Math.random() * available.length)]!;
        choices.splice(choices.indexOf(task), 1);
        last = task;
        const poses = tasks[task]();
        const from = x;
        const target = task === "pour" ? counterLimit : random(-4, counterLimit);
        const pause = action && j===0 && !frames.length ? 4 : Math.round(random(22, 46));
        for (let i = 1; i <= pause; i++) {
          const t = i / pause;
          x = from + (target - from) * smoothStep(t);
          frame(waveStart, Math.sin(t * Math.PI) * 1.2);
        }
        poses.forEach((pose, i) => frame(pose, Math.sin(i / (poses.length - 1) * Math.PI * 2) * .75));
      }
      // Turn through the front-facing pose before departing to the left.
      for (const pose of clip(waveStart, waveStart + 29)) frame(pose);
      for (const pose of clip(waveStart + 29, waveStart)) frame(pose, 0, true);
      walk(-96, false);
      for (let i = Math.round(random(64, 148)); i > 0; i--) frame(walkStart + 31, 0, true);

      // Sample both position and pose from the same clock, including on high-refresh screens.
      const clock = { frame: 0 };
      const lastFrame = frames[frames.length - 1]!.tick;
      let i = 0;
      playback = gsap.to(clock, {
        frame: lastFrame, duration: lastFrame / fps, ease: "none",
        onUpdate() {
          while (i + 1 < frames.length && frames[i + 1]!.tick <= clock.frame) i++;
          const a = frames[i]!;
          const b = frames[i + 1] ?? a;
          const span = b.tick - a.tick;
          const progress = span ? (clock.frame - a.tick) / span : 0;
          const t = span > 1 ? smoothStep(progress) : progress;
          // Never sample across atlas gaps or between independent clips.
          const adjacent = a.index >= stirStart && Math.abs(a.index - b.index) === .5;
          const sample = a.index + (b.index - a.index) * t;
          const first = adjacent ? Math.floor(sample) : a.index;
          const second = adjacent ? Math.ceil(sample) : b.index;
          const samePose = a.index === b.index && a.mirrored === b.mirrored;
          const blend = adjacent ? sample - first : samePose ? 0 : t;
          body!.setAttribute("transform", `translate(${a.x + (b.x-a.x)*t} ${a.y + (b.y-a.y)*t})`);
          draw(sprite!, first, 1 - blend, a.mirrored);
          draw(overlay!, second, blend, b.mirrored);
        },
        onComplete: visit,
      });
    }
    draw(sprite, waveStart, 1);
    visit();
    return () => {
      playback.kill();
      body.setAttribute("transform", "translate(2 0)");
      draw(sprite, 0, 1);
      draw(overlay, 0, 0);
    };
  }, [reduced,action]);

  return <svg x="0" y="202" width="144" height="84" overflow="hidden">
    <g ref={actor} transform="translate(2 0)">
      <svg y="5" width="88" height="82" overflow="hidden">
        {/* Add premultiplied layers so opaque pixels stay opaque halfway through a frame. */}
        <g style={{ isolation: "isolate" }}>
          {[sheet, nextSheet].map((ref, i) => (
            <g key={i} ref={ref} style={{ opacity: 1 - i, mixBlendMode: "plus-lighter" }}>
              <image href={art("barista-actions")} width="1408" height="1056" />
              <image href={art("barista-poses")} y="1056" width="1408" height="880" />
              <image href={art("barista-stir")} y="1936" width="1408" height="352" />
              <image href={art("barista-wave")} y="2288" width="1408" height="704" />
              <image href={art("barista-walk")} y="2992" width="1408" height="176" />
            </g>
          ))}
        </g>
      </svg>
    </g>
  </svg>;
}

function RoomLayers({mask,id,phone,interactive,muted,onAction}:{
  mask:number;id:string;phone:boolean;interactive:boolean;muted:boolean;
  onAction:(action:{name:"greet"|"pour"})=>void;
}) {
  const lastHiss=useRef(0);
  const altStool=!!(mask&64);
  const plate=art(phone?"lobby-phone":"lobby");
  const runner=mask&8192?13:mask&2048?11:0;
  const cloth=mask&16384?14:mask&4096?12:0;
  const hit={fill:"transparent",pointerEvents:"all",cursor:"pointer"} as const;
  const effect=(el:SVGRectElement,name:string)=>{
    const node=el.parentElement?.querySelector("."+name);
    if(!node||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    node.getAnimations().forEach(a=>a.cancel());
    node.animate({opacity:[0,.9,.65,0],transform:name==="drops"?["translateY(-28px)","translateY(45px)"]:["translateY(0)","translateY(-36px)"]},1400);
  };
  return <g>
    <defs>
      <clipPath id={id+"behindTable"}><path d="M0 315H99V414L0 420Z"/></clipPath>
      <clipPath id={id+"seat"}><path d="M7 344Q6 333 72 338V365H7Z"/></clipPath>

      <clipPath id={id+"top"}><path d="M0 421Q258 391 450 466V665Q360 757 0 760Z"/></clipPath>
      <radialGradient id={id+"warm"}><stop stopColor="#ffdc72" stopOpacity=".4"/><stop offset="1" stopColor="#ffad32" stopOpacity="0"/></radialGradient>
    </defs>
    {!!runner && <image href={club+"upgrade-"+runner+".webp"} x="4" y="286" width="111" height="48" preserveAspectRatio="none"/>}
    <g clipPath={"url(#"+id+"behindTable)"}>
    <g className="react-stool" style={{transformBox:"view-box",transformOrigin:"39px 348px"}}>
      {altStool ? <image href={club+"upgrade-6-stool.webp"} x="-5" y="331" width="91" height="125" preserveAspectRatio="none"/> :
        <image href={plate} y={phone?-156:0} width="450" height={phone?1000:800} preserveAspectRatio="none" clipPath={"url(#"+id+"seat)"}/>}
    </g>
    </g>
    {!(mask&32768) && <g className="react-plant" style={{transformBox:"view-box",transformOrigin:"109px 100px"}}>
      <image href={club+(mask&512?"upgrade-9.webp":"original-9.webp")} x="75" y="93" width="68" height="109" preserveAspectRatio="xMidYMin meet"/>
    </g>}
    <g clipPath={"url(#"+id+"top)"}>
      {!!(mask&256) && <>
        <image href={club+"upgrade-8.webp"} y="402" width="450" height="370" preserveAspectRatio="none"/>
        <ellipse cx="288" cy="502" rx="66" ry="192" fill={"url(#"+id+"warm)"}/>
      </>}
      {!!cloth && <image href={club+"upgrade-"+cloth+".webp"} x="7" y="436" width="420" height="197" style={{filter:"drop-shadow(0px 3px 2px #260d06aa)"}} preserveAspectRatio="none"/>}
    </g>
    {interactive && <>
      <g>
        <g clipPath={"url(#"+id+")"}><g className="drops" opacity="0">
          {Array.from({length:34},(_,i)=><path key={i} d={"M"+(292+i*31%157)+" "+(i*53%254)+"l-1 13"} stroke="#d1efff" strokeWidth="1.3" strokeLinecap="round"/>)}
        </g></g>
        <rect {...hit} x="288" y="95" width="159" height="181" onClick={e=>effect(e.currentTarget,"drops")}/>
      </g>
      <rect {...hit} x="4" y="332" width="70" height="73" onClick={e=>reactToTap(e.currentTarget.parentElement!,"stool")}/>
      {!(mask&32768) && <><g className="vine-butterfly" opacity="0" pointerEvents="none">
        <g fill="#ffc34c" stroke="#572d17" strokeWidth=".85">
          <path d="M0 0C-12 -17 -14 -3 -7 0C-12 8 -2 9 0 1C2 9 12 8 7 0C14 -3 12 -17 0 0Z"/>
          <path d="M0 -3V5" strokeWidth="2"/>
        </g>
      </g>
      <rect {...hit} x="75" y="93" width="68" height="109" onClick={e=>reactToTap(e.currentTarget.parentElement!,"plant")}/></>}
      <rect {...hit} x="0" y="207" width="60" height="78" onClick={()=>onAction({name:"greet"})}/>
      <g>
        <g className="espresso-mist" opacity="0" fill="none" stroke="#ffeaca" strokeWidth="2">
          <path d="M84 226q-9 -9 0 -18t0 -20M94 221q9 -8 0 -19t0 -21"/>
        </g>
        <rect {...hit} x="60" y="210" width="68" height="76" onClick={e=>{
          onAction({name:"pour"});
          effect(e.currentTarget,"espresso-mist");
          if(!muted && performance.now()-lastHiss.current>800){lastHiss.current=performance.now();espressoHiss();}
        }}/>
      </g>
    </>}
  </g>;
}

function espressoHiss(){
  if(!window.AudioContext)return;
  const ctx=new AudioContext();
  const noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.8),ctx.sampleRate);
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=(Math.random()-.5)*.11*Math.sin(Math.PI*i/data.length);
  const source=ctx.createBufferSource();
  const filter=ctx.createBiquadFilter();
  filter.type="bandpass";filter.frequency.value=3500;
  source.buffer=noise;source.connect(filter).connect(ctx.destination);
  source.onended=()=>void ctx.close();
  source.start();
}

export function LobbyInterior({ city, muted, reduced, upgrades=0, clearTable=false }: { clearTable?:boolean; upgrades?:number; city: number; muted: boolean; reduced: boolean }) {
  const [action,setAction]=useState<{name:"greet"|"pour"}|null>(null);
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
            <path d={upgrades&128 ? "M278 283V128Q294 20 427 -31L451 -36V283Z" : "M288 279V130L359 99V278Z M370 94L419 72V277H370Z M430 68L450 60V276H431Z M292 117Q310 52 358 10V87Z M370 82V2Q394 -16 418 -23V61Z M430 55V-27L450 -32V46Z"}/>
          </clipPath></defs>
          <image href={"/assets/cafegard/cities/window-"+cities[city]![2]+".webp"} x="284" y="-33" width="170" height="313"
            preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`}/>
          {rainy && <g clipPath={`url(#${id})`} className="window-rain">
            {rainBands.map((path, i) => <g key={i}>
              <path d={path} transform="translate(0 -420)" />
              <path d={path} transform="translate(0 -60)" />
            </g>)}
          </g>}
        <image href={art("clear-table")} x="0" y="342" width="203.57" height="283.23" preserveAspectRatio="none"/>
        {!!(upgrades&128) && <g transform="scale(.479 .478)">
          <clipPath id={id+"orosi"}>
            <path d="M566 600V274Q586 90 740 0H815Q649 59 595 257L596 581H939V600Z
              M585 264L939 98V125L585 289Z
              M746 196H772V590H746Z M872 132H897V590H872Z
              M741 159Q729 151 758 106Q787 151 770 161L762 168V181H754V168Z
              M868 97Q855 87 884 49Q910 88 896 99L888 109V126H880V109Z"/>
          </clipPath>
          <image href={club+"orosi.webp"} x="550" width="389" height="610" clipPath={"url(#"+id+"orosi)"}/>
        </g>}
        <image href={club+"bar-base.webp"} y="76.5" width="153.35" height="205.5" preserveAspectRatio="none"/>
        {!!(upgrades&1024) && <g>
          <clipPath id={id+"teaJars"}><path d="M55 156H101V190L55 196Z"/></clipPath>
          <image href={club+"bar-copper.webp"} x="54.14" y="154.66" width="48.19" height="43.39"
            preserveAspectRatio="none" clipPath={"url(#"+id+"teaJars)"}/>
        </g>}
        <InteriorDetails mask={upgrades} id={id+"room"} />
        {clearTable && <g>
          <clipPath id={id+"pillow"}>
            <path d="M237 412L257 335Q259 326 269 329L369 345L354 427L278 419Z"/>
          </clipPath>
          <g clipPath={"url(#"+id+"pillow)"}>
            <g className="react-cushion" style={{transformBox:"view-box",transformOrigin:"302px 417px"}}>
              {upgrades&4
                ? <image href="/assets/cafegard/club/interior.webp" y="-156" width="450" height="625" preserveAspectRatio="none"/>
                : <image href={art(phone?"lobby-phone":"lobby")} y={-offset} width="450" height={height} preserveAspectRatio="none"/>}
            </g>
            <rect x="235" y="325" width="140" height="105" fill="transparent" pointerEvents="all"
              cursor="pointer" onClick={e=>reactToTap(e.currentTarget.parentElement!,"cushion")}/>
          </g>
        </g>}
        <g id={id+"staff"}><Barista reduced={reduced} action={action}/></g>
        <RoomLayers mask={upgrades} id={id} phone={phone} interactive={clearTable} muted={muted} onAction={setAction}/>
        <ForegroundLamp interactive={clearTable} mask={upgrades} id={id+"room"}/>

      </g>
    </svg>;
  })}</>;
}

// Coordinates follow the two 887 x 1774 reference plates. Foreground hands, window rails
// and dashboard remain fixed when a city painting changes.
export function CityScene({ city, arrival }: { city: number; arrival: boolean }) {
  const id = useId().replace(/:/g, "");
  const { view, medal, windshield } = paintings[city]!;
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
        <image href={windshield} preserveAspectRatio="xMidYMid slice" y="160" width="887" height="887"/>
      </g>
      <g clipPath={`url(#${id}mirror)`}>
        <image href={windshield} x="-415" y="252" width="300" height="300" transform="scale(-1 1)" opacity=".74"/>
      </g>
    </> : <>
      <g clipPath={`url(#${id}window)`}><image href={view} x={city < 4 ? -255 : 25} y={city === 0 ? 52 : -15} width={city < 4 ? 950 : 680} height={city < 4 ? 950 : 560} preserveAspectRatio="xMidYMid slice"/>
      </g>
      <image href={medal} preserveAspectRatio="xMidYMid slice" x="175" y="642" width="267" height="267" clipPath={`url(#${id}disk)`}/>
    </>}
  </svg>;
}

export function TeaSteam() {
  const id = useId().replace(/:/g, "");
  return <>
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
  </>;
}
