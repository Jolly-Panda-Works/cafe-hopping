import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { RimFruit } from "../app/cafegard/rim-fruit";
import { getTestGlass, glassSets, type GlassSet } from "../app/cafegard/glass-test";
import { animatePour, paints, vessel } from "./pour";
import { blocked, bonus, capacity, goldLimit, orderColor, examples, choices, initial, lock, pour, seconds, thawMoves, served, solution, won, type Board, type Mode, type Move } from "./rules";

export const fa = (n: number) => n.toLocaleString("fa-IR");
const names = { R:"قرمز", B:"آبی", Y:"زرد", G:"سبز" };
type Shade = keyof typeof paints;

function Vessel({ layers, size, set, order }: { order:boolean; layers:string; size:number; set:GlassSet }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(()=>{
    const canvas=ref.current!;
    const art=getTestGlass(set);
    const animate = order && layers.includes(orderColor) && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let last = 0;
    let view: ReturnType<typeof vessel> | undefined;
    function tick(now:number) {
      if (now-last >= 1000/25 && !canvas.hasAttribute("data-pouring")) {
        view?.paint(layers);
        last = now;
      }
      frame = requestAnimationFrame(tick);
    }
    const draw=()=>{
      if (!art.naturalWidth || !canvas.clientWidth || !canvas.clientHeight) return;
      view = vessel(canvas,size,set);
      if (!canvas.hasAttribute("data-pouring")) view.paint(layers);
      if (animate && !frame) frame = requestAnimationFrame(tick);
    };
    const observer=new ResizeObserver(draw);
    observer.observe(canvas);
    art.addEventListener("load",draw);
    draw();
    return ()=>{ cancelAnimationFrame(frame); observer.disconnect(); art.removeEventListener("load",draw); };
  },[layers,size,set,order]);
  return <canvas ref={ref} data-order={order} aria-hidden="true" />;
}

function mark(b: Board, i: number) {
  const seal = lock(b,i);
  if (seal) return seal;
  if (served(b,i)) return "✓ آماده";
  if (b.mode === "ring" && b.cups[i] === "BBBB") return "بریز در ۵";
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

function Cup({ b, i, form, picked, hint, click, previous, reward, clearReward }: {
  reward:number; clearReward:()=>void;
  b: Board; form: GlassSet; previous?: Board; i: number; picked: boolean; hint?: Move; click: () => void;
}) {
  const layers = b.cups[i]!, seal = lock(b,i), label = mark(b,i);
  const opening = previous && !seal ? lock(previous,i) : "";
  const completed = previous && served(b,i) && !served(previous,i);
  const revealed = previous && /[a-z]$/.test(previous.cups[i]?.slice(0,layers.length) ?? "") && /[A-Z]$/.test(layers);
  const size = capacity(b,i);
  const description = seal === "پارچه" ? "" : Array.from(layers,c => names[c as Shade] ?? "پنهان").reverse().join("، ") || "خالی";
  const guide = hint?.[0] === i ? "مبدأ" : hint?.[1] === i ? "مقصد" : "";
  return <button className="cup" data-blue={b.mode==="ring" && i===4} data-index={i} data-size={size} data-seal={seal}
    data-done={served(b,i)} data-guide={!!guide} aria-pressed={picked}
    aria-label={["لیوان "+fa(i+1),label,description,b.mode==="order" && b.tip===null && layers.includes(orderColor) ? "رنگ سفارش مشتری" : "",guide].filter(Boolean).join("، ")} onClick={click}>
    <span className="vessel">
      <Vessel order={b.mode==="order" && b.tip===null} layers={layers} size={size} set={size===2 ? "tea" : form}/>
      {seal === "پارچه" && <span className="cloth" />}
      {seal === "یخ" && <span key={b.moves} className="ice" data-cracks={b.moves} />}
      {(seal === "پارچه" || seal === "یخ") && <span key={"counter"+b.moves} className="count"
        aria-label={fa(thawMoves-b.moves)+" حرکت مانده"}>{fa(thawMoves-b.moves)}</span>}
      {opening === "پارچه" && <span className="cloth lift-off" />}
      {opening === "یخ" && <span className="shards" />}
      {(seal === "درپوش" || opening === "درپوش") && <span className={opening ? "lid lift-off" : "lid"} />}
      {(seal === "قفل" || opening === "قفل") && <span className={opening ? "belt release" : "belt"} />}
      {(seal === "زنجیر" || opening === "زنجیر") && <span className={opening ? "chain release" : "chain"} />}
      {label === "کلید آبی" && <span className="key" />}
      {b.mode==="fixed" && i===4 && <><span className="base back" /><span className="base front" /></>}

      {served(b,i) && <RimFruit src={"/assets/cafegard/garnish/"+paints[layers[0] as Shade]+".webp"} cluster={layers[0]==="B"} />}
      {b.mode === "hidden" && Array.from(layers,(c,k) => c === c.toLowerCase() &&
        <span key={k} className="secret" style={{bottom:(9+k*21)+"%"}}>؟</span>)}
    </span>
    {(completed || opening || revealed) && <span className="flash" data-kind={opening || (completed ? "serve" : "reveal")} aria-hidden="true">
      {Array.from({length:10},(_,n)=><i key={n} style={{rotate:n*36+"deg"}} />)}
    </span>}
    {reward > 0 && <span className="tip-flight" aria-hidden="true"
      onAnimationEnd={event=>{ if (event.target===event.currentTarget) clearReward(); }}>
      {[0,1,2,3,4].map(n=><img key={n} src="/assets/cafegard/header/coin.webp" alt=""/>)}
      <strong dir="ltr">+{fa(reward)}</strong>
    </span>}
    <span className="tag">{fa(i+1)}{(guide || label) && <b>{guide || label}</b>}</span>
  </button>;
}

const tip = (b:Board) => b.mode === "order" && b.tip !== null
  ? b.tip ? "سفارش به‌موقع آماده شد. ۱۵ سکه انعام گرفتی!" : "انعام از دست رفت. هنوز می‌تونی مرحله رو ببری."
  : b.mode === "gold" && b.moves >= goldLimit ? "فرصت جایزه تمام شد. هنوز می‌تونی مرحله رو ببری." : "";
export function Play({mode, next}: {mode:Mode; next:()=>void}) {
  const [form,setForm] = useState<GlassSet>("classic");
  const [history,setHistory] = useState(() => [initial(mode)]);
  const table = useRef<HTMLDivElement>(null);
  const [shown,show] = useState(0);
  const [forward,setForward] = useState(false);
  const [rewardCup,rewardAt] = useState<number>();
  const [preview,playPreview] = useState(false);
  const [version,remount] = useState(0);
  const b = history.at(-1)!;
  const visible = history[shown]!;
  const pending = history[shown+1];
  useLayoutEffect(()=>{
    if (!pending || !table.current) return;
    return animatePour(table.current,visible,pending,form,()=>{
      if (visible.tip === null && pending.tip === true) {
        rewardAt(pending.cups.findIndex((cup,i)=>cup.length > visible.cups[i]!.length));
      }
      setForward(true);
      show(n=>n+1);
    },preview);
  },[visible,pending,form,preview]);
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
    rewardAt(undefined);
    playPreview(false);
    route.current = [];
    show(0); remount(n=>n+1); setHistory([initial(mode)]); select(undefined); tell(""); guide(undefined); start(0); time(seconds);
  }
  function demonstrate() {
    const startBoard = initial(mode);
    const moves = examples[mode]?.steps ?? solution(startBoard)?.slice(0,2) ?? [];
    const sequence = [startBoard];
    for (const [from,to] of moves) {
      const result = pour(sequence.at(-1)!,from,to);
      if (typeof result === "string") return;
      sequence.push(result);
    }
    reset();
    playPreview(true);
    setHistory(sequence);
  }
  useEffect(()=>{
    if (new URLSearchParams(location.search).get("demo") !== mode) return;
    const id = window.setTimeout(demonstrate,900);
    const cancel = () => window.clearTimeout(id);
    window.addEventListener("pointerdown",cancel,{once:true});
    return ()=>{ cancel(); window.removeEventListener("pointerdown",cancel); };
  },[mode]);
  function undo() {
    setForward(false);
    rewardAt(undefined);
    route.current = [];
    show(shown-1); setHistory(history.slice(0,-1)); select(undefined); tell(""); guide(undefined);
  }
  function click(i:number, from = source) {
    if (preview && pending) return;
    playPreview(false);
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
  const step = demo?.steps[visible.moves];
  const followsExample = demo && step && history.slice(1,shown+1).every((state,k) => {
    const [from,to] = demo.steps[k]!;
    const expected = pour(history[k]!,from,to);
    return typeof expected !== "string" && expected.cups.join("|") === state.cups.join("|");
  });
  return <div className="play">
    <div className="stats">
      <span>{fa(visible.moves)} حرکت</span>
      <button className="preview" onClick={pending ? reset : demonstrate}>{pending ? "توقف و بازنشانی" : "▶ نمایش ریختن"}</button>
      <span>{fa(visible.cups.filter((_,i)=>served(visible,i)).length)} از ۴ آماده</span>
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
      <span>{demo.captions[shown]}</span>
      <button disabled={!!pending} onClick={()=>click(step[1],step[0])}>اجرای گام {fa(shown+1)}</button>
    </div>}
    {!followsExample && mode==="chain" && visible.chain < 2 && <div className="example">{visible.chain ? "از ۴ شربت بریز تا زنجیر بشکند." : "از ۱ شربت بریز تا ۴ باز شود."}</div>}
    {!followsExample && mode==="lid" && lock(visible,2) && <div className="example">فقط لیوان ۲ را تک‌رنگ و پر کن تا درپوش ۳ برداشته شود.</div>}
    {demo && !followsExample && !(mode==="chain" && visible.chain<2) && !(mode==="lid" && lock(visible,2)) &&
      <div className="example">{mode==="key" && visible.key ? "کلید به قفل رسید و لیوان ۳ آزاد شد." :
        mode==="lid" ? "لیوان ۲ کامل شد و درپوش ۳ برداشته شد." :
        mode==="chain" ? "هر دو لیوان آزاد شدند." : tip(visible) || "مرتب کردن رنگ‌ها را ادامه بده."}</div>}
    {mode==="fixed" && <label className="form-choice">فرم لیوان
      <select disabled={!!pending} value={form} onChange={event=>setForm(event.target.value as GlassSet)}>
        {glassSets.map(([key,name])=><option key={key} value={key}>{name}</option>)}
      </select>
    </label>}
    <div className="table" key={version} ref={table}>
      <span className="jet" hidden /><span className="moving-key" hidden />
      {visible.cups.map((_,i) => <Cup key={i} reward={rewardCup===i ? bonus(visible) : 0} clearReward={()=>rewardAt(undefined)} b={visible} form={form} previous={forward ? history[shown-1] : undefined} i={i} picked={i===source} hint={hint} click={()=>click(i)}/>)}
      {!pending && (done || expired) && <div className="outcome" role="status">
        <img className="portrait" alt="" src={"/assets/cafegard/scenes/barista-"+(expired?"loss":"win")+".webp"} />
        <h2>{expired ? "زمان تموم شد!" : "نوشیدنی‌ها آماده‌ان!"}</h2>
        <p>{fa(b.moves)} حرکت {bonus(b)>0 ? " · "+fa(bonus(b))+" سکهٔ آزمایشی" :
          mode==="gold" ? " · بدون جایزهٔ طلایی" : mode==="order" ? " · بدون انعام" : ""}</p>
        <button className="gold" onClick={expired ? reset : next}>{expired ? "دوباره امتحان کن" : "حالت بعدی ←"}</button>
      </div>}
    </div>
    <div className="feedback" role="status">{pending ? "در حال ریختن شربت…" : done || expired ? "نظرت را دربارهٔ این حالت ثبت کن." :
      message || tip(b) || (source !== undefined ? "مقصد را انتخاب کن." : "یک لیوان را انتخاب کن، بعد روی مقصد بزن.")}</div>
    <div className="tools">
      <button disabled={!!pending || history.length===1 || expired || (done && mode==="rush")} onClick={undo}>↶ برگشت</button>
      <button disabled={done || expired} onClick={help}>راهنمای حرکت</button>
      <button onClick={reset}>↻ از اول</button>
    </div>
  </div>;
}
