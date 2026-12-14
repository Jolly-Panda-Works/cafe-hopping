import { useState, type ReactNode } from "react";
import "./cafe-upgrades.css";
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

export function UpgradeMenu({fa,city,progress,id,n,buy,busy,preview}:{
  fa:boolean;city:string;progress:Progress;id:string;n:(x:number)=>string;buy:(i:number)=>void;
  busy:boolean;preview:(mask:number)=>ReactNode;
}){
  const mask=progress.upgrades[id]??0;
  const [selected,select]=useState(()=>Math.max(0,improvements.findIndex((_,i)=>!(mask&(1<<i)))));
  const [label,en,cost]=improvements[selected]!;
  const owned=!!(mask&(1<<selected));
  const coin="/assets/cafegard/header/coin.webp";
  return <section className="upgrade-screen">
    <div className="upgrade-preview" data-item={selected}>
      {preview(mask|(1<<selected))}
      <span>{city} · {owned?(fa?"فعال":"Active"):(fa?"پیش‌نمایش":"Preview")}</span>
    </div>
    <h2>{fa?label:en}</h2>
    <button className="upgrade-buy" disabled={busy||owned} onClick={()=>buy(selected)}>
      {owned?(fa?"✓ فعال":"✓ Active"):<>{fa?"خرید":"Buy"} {n(cost)}<img src={coin} alt={fa?"سکه":"coins"}/></>}
    </button>
    <div className="upgrade-list">
      {improvements.map(([name,english,price],i)=>{
        const active=!!(mask&(1<<i));
        return <button key={english} aria-pressed={selected===i} disabled={busy}
          aria-label={(fa?name:english)+" · "+(active?(fa?"فعال":"Active"):n(price))}
          onClick={()=>select(i)}>
          <img alt="" src={"/assets/cafegard/club/upgrade-"+i+".webp"}/>
          {active?<b>✓</b>:<span dir="ltr">{n(price)}<img src={coin} alt=""/></span>}
        </button>
      })}
    </div>
  </section>;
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
  {!!(mask&16) && <image href="/assets/cafegard/club/upgrade-4.webp" x="68" y="221" width="65" height="65"/>}</>;
}
