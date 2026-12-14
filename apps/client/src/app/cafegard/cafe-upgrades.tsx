import { useRef, useState, type ReactNode } from "react";
import type {Progress} from "./journey";
import "./cafe-upgrades.css";

const art="/assets/cafegard/club/";
export const improvements = [
  ["لوستر","Lamp","لوستر کهربایی","Amber lamp","لوستر فیروزه‌ای","Turquoise lamp",700],
  ["گل","Flowers","گل‌های صورتی","Pink bouquet","گل‌های بنفش","Violet bouquet",300],
  ["مبل","Sofa","مبل سبز","Teal sofa","مبل زرشکی","Burgundy sofa",1200],
  ["پرده","Drapes","پردهٔ سبز","Teal curtains","پردهٔ یاقوتی","Ruby curtains",900],
  ["قهوه‌ساز","Espresso","قهوه‌ساز کلاسیک","Classic espresso machine","قهوه‌ساز برنجی","Brass espresso machine",1800],
  ["کاشی","Tiles","کاشی لاجوردی","Blue tiles","کاشی یشمی","Jade tiles",600],
] as const;

export function roomMask(p:Progress,id:string) {
  const owned=p.upgrades[id]??0;
  return (p.equippedRoom[id]??owned)&owned;
}
export function equipRoom(p:Progress,id:string,index:number,alternate:boolean):Progress {
  const bit=1<<index;
  const owned=p.upgrades[id]??0;
  const cost=alternate && !(owned&bit) ? improvements[index]![6] : 0;
  if(p.coins<cost)return p;
  const current=roomMask(p,id);
  return {...p,coins:p.coins-cost,upgrades:{...p.upgrades,[id]:alternate?owned|bit:owned},
    equippedRoom:{...p.equippedRoom,[id]:alternate?current|bit:current&~bit}};
}

// Anchor, touch area and camera magnification in the lobby's 450-unit coordinate system.
const areas = [
  [197,94,116,94,2.4], [410,402,80,164,2.15], [253,356,220,105,1.58],
  [205,218,87,142,2], [107,249,51,75,3.3], [49,52,98,93,2.5],
] as const;

export function UpgradeMenu({fa,progress,id,n,buy,busy,preview}:{
  fa:boolean;progress:Progress;id:string;n:(x:number)=>string;buy:(i:number,alt:boolean,cost:number)=>void;
  busy:boolean;preview:(mask:number)=>ReactNode;
}){
  const mask=roomMask(progress,id);
  const [focus,setFocus]=useState<number|null>(null);
  const [alt,setAlt]=useState(false);
  const [shift,setShift]=useState(0);
  const drag=useRef<{x:number,id:number}|null>(null);
  const tab=focus??0;
  const bit=1<<tab;
  const active=!!(mask&bit);
  const owned=!!((progress.upgrades[id]??0)&bit);
  const item=improvements[tab]!;
  const cost=alt && !owned?item[6]:0;
  const coin="/assets/cafegard/header/coin.webp";
  const [x,y,,,zoom]=areas[tab]!;
  const dx=Math.min(0,Math.max(1-zoom,.5-zoom*x/450))*100;
  const centerY=y;
  const close=()=>{setFocus(null);drag.current=null;setShift(0)};
  return <section className="upgrade-screen" onKeyDown={e=>{if(e.key==="Escape")close()}}>
    <div className="room-camera" style={{transform:focus===null?"translateY(clamp(0px, 100% - 187.5cqw, 34cqw))":
      "translate("+dx+"%,calc(28cqh - "+centerY*zoom/4.5+"cqw)) scale("+zoom+")"}}>
      {preview(focus===null?mask:alt?mask|bit:mask&~bit)}
      {focus===null && areas.map(([cx,cy,w,h],i)=>
        <button key={i} className="room-target" aria-label={improvements[i]![fa?0:1]}
          style={{left:cx/4.5+"%",top:cy/4.5+"cqw",width:w/4.5+"%",height:h/4.5+"cqw"}}
          onClick={()=>{setAlt(!!(mask&(1<<i)));setFocus(i)}}><i/></button>)}
    </div>
    {focus!==null && <button className="room-dismiss" aria-label={fa?"نمای کامل":"Zoom out"} onClick={close}/>}
    <div className="room-drawer" aria-hidden={focus===null}>
      <button className="room-close" disabled={focus===null} onClick={close} aria-label={fa?"بستن":"Close"}>×</button>
      <div className="room-strip" dir="ltr"
        onPointerDown={e=>{if(e.isPrimary && !e.button)drag.current={x:e.clientX,id:e.pointerId}}}
        onPointerMove={e=>{
          const d=drag.current;
          if(!d || d.id!==e.pointerId)return;
          const delta=e.clientX-d.x;
          if(Math.abs(delta)<5 && !shift)return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setShift(Math.min(1,Math.max(-1,delta/e.currentTarget.clientWidth*3)));
        }}
        onPointerUp={e=>{
          if(drag.current?.id!==e.pointerId)return;
          const delta=e.clientX-drag.current.x;
          if(Math.abs(delta)>e.currentTarget.clientWidth*.1)setAlt(delta<0);
          drag.current=null;setShift(0);
        }}
        onPointerCancel={()=>{drag.current=null;setShift(0)}}
        onPointerLeave={()=>{if(!shift)drag.current=null}}
        onKeyDown={e=>{if(e.key==="ArrowRight"||e.key==="ArrowLeft")setAlt(e.key==="ArrowRight")}}>
        <div style={{transform:"translateX("+( (alt?-17:17)+shift*25)+"%)",transition:shift?"none":undefined}}>
          {[false,true].map(second=><button key={Number(second)} aria-pressed={alt===second} disabled={busy||focus===null}
            aria-label={String(item[(second?4:2)+(fa?0:1)])} onClick={()=>setAlt(second)}>
            <img draggable={false} alt="" src={art+((second?"upgrade-":"original-")+tab)+".webp"}/>
            {active===second?<b>✓</b>:second&&!owned?<span>{n(item[6])}<img src={coin} alt=""/></span>:<span>{fa?"دارم":"Owned"}</span>}
          </button>)}
        </div>
      </div>
      <button className="upgrade-buy" disabled={busy||focus===null||alt===active} onClick={()=>buy(tab,alt,cost)}>
        {alt===active?(fa?"✓ فعال":"✓ Active"):cost?<>{fa?"خرید":"Buy"} {n(cost)}<img src={coin} alt={fa?"سکه":"coins"}/></>:fa?"انتخاب":"Equip"}
      </button>
    </div>
  </section>;
}

// Registered to the tall painting. Even-odd cutouts keep the lamp and flowers independent.
const lamp="M137 291Q137 235 181 217L181 205L197 187L213 205V217Q256 235 256 291Q204 308 137 291Z";
const bouquet="M360 543Q376 530 374 510L385 494L398 484L415 477L431 472L450 475V598L393 596L404 557L370 566L382 542Z";
const regions=[
  lamp,
  bouquet+" M393 595Q385 640 422 643Q450 643 450 620V595Z",
  "M123 525Q128 458 171 459L450 452V597Q286 565 131 570L138 539Z",
  "M210 80L342 28L257 275Q243 348 220 399L231 456L157 459L180 392L167 289L207 208Z",
  "M42 357H121V444H42Z",
  "M0 178L30 174Q86 203 107 255L74 259L64 284L0 276Z"
];
export function InteriorDetails({mask,id}:{mask:number;id:string}) {
  return <>
    {[5,3,2,1,0,4].map(i=>!(mask&(1<<i))?null:<g key={i}>
      <clipPath id={id+i}><path clipRule="evenodd" d={regions[i]} transform="translate(0 -156)"/></clipPath>
      <clipPath id={id+"cut"+i}><path clipRule="evenodd" d={"M0 0H450V660H0Z "+(i===2?bouquet:i===3?lamp:"")} transform="translate(0 -156)"/></clipPath>
      <g clipPath={"url(#"+id+"cut"+i+")"}><image href={art+"interior.webp"} width="450" height="659" y="-156" preserveAspectRatio="none" clipPath={"url(#"+id+i+")"}/></g>
    </g>)}
  </>;
}
