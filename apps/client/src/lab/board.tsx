import { useEffect, useRef, useState } from "react";
import { RimFruit } from "../app/cafegard/rim-fruit";
import { paintGlassLiquid } from "@/modules/home/mini-games/color-sort/engine/water-renderer";
import type { DisplayColor } from "@/modules/home/mini-games/color-sort/api/dto";
import { getTestGlass, glassGeometry, glassSets, paintTestGlass, type GlassSet } from "../app/cafegard/glass-test";
import { blocked, bonus, capacity, goldLimit, examples, choices, initial, lock, pour, seconds, thawMoves, served, solution, won, type Board, type Mode, type Move } from "./rules";

export const fa = (n: number) => n.toLocaleString("fa-IR");
const paints = { R:"apple", B:"blue", Y:"pear", G:"lime" } as const;
const names = { R:"قرمز", B:"آبی", Y:"زرد", G:"سبز" };
type Shade = keyof typeof paints;

// The generated pitcher has an off-centre cavity, leaving the handle on the right.
function paintPitcher(ctx: CanvasRenderingContext2D, width: number, height: number,
  fill: { color: DisplayColor; amount: number }[]) {
  ctx.clearRect(0,0,width,height);
  ctx.save();
  ctx.translate(width * .405, 0);
  const half = width * .27;
  ctx.beginPath();
  ctx.roundRect(-half,height*.1,half*2,height*.78,[2,2,height*.08,height*.08]);
  ctx.clip();
  paintGlassLiquid(ctx,half,height,fill,0,level => height*(.84-.176*level),()=>half);
  ctx.restore();
}

function Vessel({ layers, size, set }: { layers: string; size: number; set: GlassSet }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const previous = useRef(layers);
  useEffect(() => {
    const canvas = ref.current!;
    const art = getTestGlass(set);
    const ctx = canvas.getContext("2d", { willReadFrequently:true })!;
    const old = previous.current;
    previous.current = layers;
    const duration = old.length === layers.length || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 185;
    const started = performance.now();
    let frame = 0;
    const draw = () => {
      if (!art.naturalWidth) return;
      const width = canvas.clientWidth, height = canvas.clientHeight;
      if (!width || !height) return;
      const dpr = Math.min(2,devicePixelRatio);
      if (canvas.width !== Math.round(width*dpr)) canvas.width = Math.round(width*dpr);
      if (canvas.height !== Math.round(height*dpr)) canvas.height = Math.round(height*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const geo = glassGeometry({width,height},set);
      const vessel = canvas.parentElement!;
      vessel.style.setProperty("--socket", (geo.h-geo.dst[2]!) / (geo.depth+.055) / .64 + "px");
      vessel.style.setProperty("--key-y", geo.top + geo.surface(2.5) + "px");
      vessel.style.setProperty("--rim", geo.top + "px");
      vessel.style.setProperty("--glass-width", geo.w + "px");
      const t = duration ? Math.min(1,(performance.now()-started)/duration) : 1;
      const volume = layers.length + (old.length-layers.length)*(1-t)**2;
      const colors = layers.length < old.length && t < 1 ? old : layers;
      const fill = Array.from(colors, (c,i) => ({
        color: paints[c as Shade] ?? "hidden", amount: Math.min(1,Math.max(0,volume-i))*4/size,
      }));
      if (size === 6) paintPitcher(ctx,width,height,fill);
      else paintTestGlass(ctx,{ width,height },fill,set,0);
      cancelAnimationFrame(frame);
      if (t < 1) frame = requestAnimationFrame(draw);
    };
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    art.addEventListener("load",draw);
    draw();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); art.removeEventListener("load",draw); };
  },[layers,size,set]);
  return <canvas ref={ref} aria-hidden="true" />;
}

function mark(b: Board, i: number) {
  const seal = lock(b,i);
  if (seal) return seal;
  if (served(b,i)) return "✓ آماده";
  if (b.mode === "key" && !i && !b.key) return "کلید آبی";
  if (b.mode === "chain" && i === [0,3][b.chain]) return "از اینجا";
  if (b.mode === "lid" && i===1 && lock(b,2)) return "هدف "+fa(b.cups[1]!.length ? b.cups[1]!.split("").filter(c=>c===b.cups[1]![0]).length : 0)+"/۴";
  if (i !== 4) return "";
  switch(b.mode) {
    case "fixed": return "ثابت";
    case "ring": return "فقط آبی";
    case "small": return "استکان · ۲";
    case "pitcher": return "پارچ "+fa(b.cups[i]!.length)+"/۶";
    default: return "";
  }
}

function Cup({ b, i, form, picked, hint, click, previous }: {
  b: Board; form: GlassSet; previous?: Board; i: number; picked: boolean; hint?: Move; click: () => void;
}) {
  const layers = b.cups[i]!, seal = lock(b,i), label = mark(b,i);
  const opening = previous && !seal ? lock(previous,i) : "";
  const size = capacity(b,i);
  const description = seal === "پارچه" ? "" : Array.from(layers,c => names[c as Shade] ?? "پنهان").reverse().join("، ") || "خالی";
  const guide = hint?.[0] === i ? "مبدأ" : hint?.[1] === i ? "مقصد" : "";
  return <button className="cup" data-blue={b.mode==="ring" && i===4} data-index={i} data-size={size} data-seal={seal}
    data-done={served(b,i)} data-guide={!!guide} aria-pressed={picked}
    aria-label={["لیوان "+fa(i+1),label,description,guide].filter(Boolean).join("، ")} onClick={click}>
    <span className="vessel">
      <Vessel layers={layers} size={size} set={size===2 ? "tea" : form}/>
      {seal === "پارچه" && <span className="cloth" />}
      {seal === "یخ" && <span key={b.moves} className="ice" data-cracks={b.moves} />}
      {(seal === "پارچه" || seal === "یخ") && <span key={"counter"+b.moves} className="count"
        aria-label={fa(thawMoves-b.moves)+" حرکت مانده"}>{fa(thawMoves-b.moves)}</span>}
      {opening === "پارچه" && <span className="cloth lift-off" />}
      {opening === "یخ" && <span className="shards" />}
      {(seal === "درپوش" || opening === "درپوش") && <span className={opening ? "lid lift-off" : "lid"} />}
      {seal === "قفل" && <span className="belt" />}
      {seal === "زنجیر" && <span className="chain" />}
      {label === "کلید آبی" && <span className="key" />}
      {b.mode==="fixed" && i===4 && <><span className="base back" /><span className="base front" /></>}

      {served(b,i) && <RimFruit src={"/assets/cafegard/garnish/"+paints[layers[0] as Shade]+".webp"} cluster={layers[0]==="B"} />}
      {b.mode === "hidden" && Array.from(layers,(c,k) => c === c.toLowerCase() &&
        <span key={k} className="secret" style={{bottom:(9+k*21)+"%"}}>؟</span>)}
    </span>
    <span className="tag">{fa(i+1)}{(guide || label) && <b>{guide || label}</b>}</span>
  </button>;
}

const tip = (b:Board) => b.mode === "order" && b.tip !== null
  ? b.tip ? "سفارش به‌موقع آماده شد. ۱۵ سکه انعام گرفتی!" : "انعام از دست رفت. هنوز می‌تونی مرحله رو ببری."
  : b.mode === "gold" && b.moves >= goldLimit ? "فرصت جایزه تمام شد. هنوز می‌تونی مرحله رو ببری." : "";
export function Play({mode, next}: {mode:Mode; next:()=>void}) {
  const [form,setForm] = useState<GlassSet>("classic");
  const [history,setHistory] = useState(() => [initial(mode)]);
  const b = history.at(-1)!;
  const [source,select] = useState<number>();
  const [message,tell] = useState("");
  const [hint,guide] = useState<Move>();
  // Retain a suggested route while the tester follows it. A fresh search on
  // every click can suggest reversing the previous step in symmetric puzzles.
  const route = useRef<Move[]>([]);
  const [deadline,start] = useState(0);
  const [left,time] = useState(seconds);
  const done = won(b);
  const expired = mode === "rush" && left === 0 && !done;
  useEffect(() => {
    if (!deadline || done || expired) return;
    const id = window.setInterval(() => time(Math.max(0, Math.ceil((deadline-Date.now())/1000))),100);
    return () => clearInterval(id);
  },[deadline,done,expired]);
  function reset() {
    route.current = [];
    setHistory([initial(mode)]); select(undefined); tell(""); guide(undefined); start(0); time(seconds);
  }
  function undo() {
    route.current = [];
    setHistory(history.slice(0,-1)); select(undefined); tell(""); guide(undefined);
  }
  function click(i:number, from = source) {
    if (done || expired || (deadline && Date.now() >= deadline)) return;
    tell("");
    if (from === i) { select(undefined); guide(undefined); return; }
    if (from === undefined) {
      const error = blocked(b,i);
      if (error) return tell(error);
      if (mode === "rush" && !deadline) start(Date.now()+seconds*1000);
      select(i);
      if (hint?.[0] !== i) guide(undefined);
      return;
    }
    const after = pour(b,from,i);
    if (typeof after === "string") {
      if (!blocked(b,i)) { select(i); guide(undefined); tell("مبدأ به لیوان "+fa(i+1)+" تغییر کرد."); }
      else tell(after);
      return;
    }
    select(undefined);
    guide(undefined);
    const suggested = route.current[0];
    route.current = suggested && suggested[0] === from && suggested[1] === i
      ? route.current.slice(1) : [];
    setHistory([...history,after]);
    if (!won(after) && !choices(after).length) tell("حرکتی نمانده. یک حرکت برگرد.");
    else if (mode==="chain" && after.chain !== b.chain) tell(after.chain===1 ? "۴ باز شد. حالا از ۴ بریز تا زنجیر بشکند." : "زنجیر شکست. هر دو لیوان آزادند.");
    else if (lock(b,2) && !lock(after,2)) tell("لیوان ۳ آزاد شد!");
  }
  function help() {
    if (!route.current.length) route.current = solution(b) ?? [];
    const move = route.current[0];
    select(undefined); guide(move);
    tell(move ? "از لیوان "+fa(move[0]+1)+" به لیوان "+fa(move[1]+1)+" بریز." : "مسیر حل پیدا نشد. یک حرکت برگرد.");
  }
  const demo = examples[mode];
  const step = demo?.steps[b.moves];
  const followsExample = demo && step && history.slice(1).every((state,k) => {
    const [from,to] = demo.steps[k]!;
    const expected = pour(history[k]!,from,to);
    return typeof expected !== "string" && expected.cups.join("|") === state.cups.join("|");
  });
  return <div className="play">
    <div className="stats">
      <span>{fa(b.moves)} حرکت</span>
      <span>{fa(b.cups.filter((_,i)=>served(b,i)).length)} از ۴ آماده</span>
    </div>
    {mode === "rush" && <div className="challenge" data-low={left<=10}>
      <strong role="timer">{fa(left)} ثانیه</strong>
      <progress max={seconds} value={left} aria-label="زمان باقی‌مانده"/>
      <small>{!deadline ? "منتظر شروع" : done || expired ? "پایان" : "زمان باقی‌مانده"}</small>
    </div>}
    {mode === "gold" && <div className="challenge gold-limit" data-low={b.moves >= goldLimit && !bonus(b)}>
      <strong>{fa(Math.max(0,goldLimit-b.moves))} حرکت مانده</strong>
      <progress max={goldLimit} value={Math.max(0,goldLimit-b.moves)} aria-label="حرکت‌های مانده تا جایزه"/>
      <small>{b.moves >= goldLimit && !bonus(b) ? "بدون جایزه" : "۶۰ سکه"}</small>
    </div>}
    {followsExample && <div className="example">
      <span>{demo.captions[b.moves]}</span>
      <button onClick={()=>click(step[1],step[0])}>اجرای گام {fa(b.moves+1)}</button>
    </div>}
    {!followsExample && mode==="chain" && b.chain < 2 && <div className="example">{b.chain ? "از ۴ شربت بریز تا زنجیر بشکند." : "از ۱ شربت بریز تا ۴ باز شود."}</div>}
    {!followsExample && mode==="lid" && lock(b,2) && <div className="example">فقط لیوان ۲ را تک‌رنگ و پر کن تا درپوش ۳ برداشته شود.</div>}
    {mode==="fixed" && <label className="form-choice">فرم لیوان
      <select value={form} onChange={event=>setForm(event.target.value as GlassSet)}>
        {glassSets.map(([key,name])=><option key={key} value={key}>{name}</option>)}
      </select>
    </label>}
    <div className="table">
      {b.cups.map((_,i) => <Cup key={i} b={b} form={form} previous={history.at(-2)} i={i} picked={i===source} hint={hint} click={()=>click(i)}/>)}
      {(done || expired) && <div className="outcome" role="status">
        <img className="portrait" alt="" src={"/assets/cafegard/scenes/barista-"+(expired?"loss":"win")+".webp"} />
        <h2>{expired ? "زمان تموم شد!" : "نوشیدنی‌ها آماده‌ان!"}</h2>
        <p>{fa(b.moves)} حرکت {bonus(b)>0 ? " · "+fa(bonus(b))+" سکهٔ آزمایشی" :
          mode==="gold" ? " · بدون جایزهٔ طلایی" : mode==="order" ? " · بدون انعام" : ""}</p>
        <button className="gold" onClick={expired ? reset : next}>{expired ? "دوباره امتحان کن" : "حالت بعدی ←"}</button>
      </div>}
    </div>
    <div className="feedback" role="status">{done || expired ? "نظرت را دربارهٔ این حالت ثبت کن." :
      message || tip(b) || (source !== undefined ? "مقصد را انتخاب کن." : "یک لیوان را انتخاب کن، بعد روی مقصد بزن.")}</div>
    <div className="tools">
      <button disabled={history.length===1 || expired || (done && mode==="rush")} onClick={undo}>↶ برگشت</button>
      <button disabled={done || expired} onClick={help}>راهنمای حرکت</button>
      <button onClick={reset}>↻ از اول</button>
    </div>
  </div>;
}
