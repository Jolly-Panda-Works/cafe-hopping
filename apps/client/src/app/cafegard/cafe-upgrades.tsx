import { Modal } from "./interface";
import type {Progress} from "./journey";

export const improvements = [
  ["لوستر فیروزه‌ای","Turquoise lamp",700],
  ["گل‌های بنفش","Violet bouquet",300],
  ["مبل زرشکی","Burgundy sofa",1200],
  ["پردهٔ یاقوتی","Ruby curtains",900],
  ["قهوه‌ساز برنجی","Brass espresso machine",1800],
  ["کاشی سبز","Jade tiles",600],
  ["پیش‌بند رنگی","Tinted apron",500]
] as const;

export function UpgradeMenu({fa,city,progress,id,n,buy,close}:{
  fa:boolean;city:string;progress:Progress;id:string;n:(x:number)=>string;buy:(i:number)=>void;close:()=>void;
}){
  return <Modal title={city+" · "+n(progress.coins)+(fa?" سکه":" coins")} tone="velvet" dismiss={close}>
    <div className="club-list">{improvements.map(([label,en,cost],i)=>{
      const owned=!!((progress.upgrades[id]??0)&(1<<i));
      return <button key={en} disabled={owned} onClick={()=>buy(i)}>{fa?label:en} · {owned?"✓":n(cost)}</button>
    })}<button onClick={close}>{fa?"بازگشت":"Back"}</button></div>
  </Modal>;
}

// Registered to the same 450-unit lobby painting as the animated barista.
const regions = [
  ["M140 123 Q146 69 189 57 L206 57 Q248 69 254 123 Q205 144 140 123Z",148],
  ["M374 380 Q365 303 431 318 L450 321 V406 L400 403Z",270],
  ["M119 401 Q121 290 174 290 L450 285 V318 Q374 299 368 418 L356 417 L378 333 L259 318 L237 406Z",160],
  ["M202 -160 H335 Q261 22 249 141 L228 203 L220 286 L155 289 L185 218 L172 138 L251 121 L227 67 L200 48Z",155],
  ["",0],
  ["M0 22 Q48 -13 100 82 L0 82Z",295],
] as const;
export function InteriorDetails({mask,id,href,offset,height}:{mask:number;id:string;href:string;offset:number;height:number}){
  return <>{regions.map(([path,hue],i)=>path && !!(mask&(1<<i)) && <g key={i}>
    <clipPath id={id+i}><path d={path}/></clipPath>
    <image href={href} width="450" height={height} y={-offset} preserveAspectRatio="none"
      clipPath={"url(#"+id+i+")"} style={{filter:"hue-rotate("+hue+"deg) saturate(1.45)"}}/>
  </g>)}
  {!!(mask&16) && <g transform="translate(73 235)" stroke="#4c2510" strokeWidth="1">
    <linearGradient id={id+"brass"}><stop stopColor="#854509"/><stop offset=".38" stopColor="#ffe99d"/><stop offset="1" stopColor="#a7520b"/></linearGradient>
    <rect width="52" height="42" rx="4" fill={"url(#"+id+"brass)"}/>
    <rect x="4" y="13" width="44" height="24" rx="2" fill="#211814"/>
    <circle cx="26" cy="7" r="5" fill="#fff3c3"/><path d="M26 8l2-4"/>
    <path d="M16 14v8m20-8v8" stroke="#fddc99" strokeWidth="4"/>
    {[10,30].map(x=><path key={x} transform={"translate("+x+" 26)"} fill="#fff0d3" d="M0 0h12l-2 9H2Z"/>)}
  </g>}</>;
}
