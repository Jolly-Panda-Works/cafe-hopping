import {decorTransform} from "./decor-layout"
import { reactToTap } from "./lobby-reactions";
import { useId, useRef, useState, type ReactNode } from "react";
import type {Progress} from "./journey";
import "./cafe-upgrades.css";

const art="/assets/cafegard/club/";
export const improvements = [
  ["لوستر","Lamp","لوستر کهربایی","Amber lamp","لوستر فیروزه‌ای","Turquoise lamp",700],
  ["فنجان","Tea cup","چینی گل‌دار","Ivory","فیروزه‌ای","Turquoise",300],
  ["مبل","Sofa","مبل سبز","Teal sofa","مبل زرشکی","Burgundy sofa",1200],
  ["پرده","Drapes","پردهٔ آبی","Blue curtains","پردهٔ قرمز","Ruby curtains",900],
  ["قهوه‌ساز","Espresso","قهوه‌ساز کلاسیک","Classic espresso machine","قهوه‌ساز برنجی","Brass espresso machine",1800],
  ["کاشی","Tiles","کاشی لاجوردی","Blue tiles","کاشی یشمی","Jade tiles",600],
  ["صندلی پیشخوان","Bar stool","چوبی","Oak","مخمل","Velvet",600],
  ["پنجره","Window","ساده","Plain","ارسی","Lattice",900],
  ["میز","Table","چوب گردو","Walnut","مرمر سبز","Jade",1200],
  ["گیاه آویز","Vine","پتوس","Pothos","گل کاغذی","Bougainvillea",400],
  ["دکور آشپزخانه","Kitchen","شیشه و برنج","Glass and brass","مس و فیروزه","Copper and turquoise",900],
  ["رومیزی پیشخوان","Counter runner","بدون رومیزی","Bare","زرشکی","Crimson",350],
  ["رومیزی جلو","Tablecloth","بدون رومیزی","Bare","فیروزه‌ای","Turquoise",500],
  ["رانر","Runner","بدون رومیزی","Bare","فیروزه‌ای","Turquoise",350],
  ["ترمه","Termeh","بدون رومیزی","Bare","زرشکی","Crimson",500],
  ["گیاه","Plant","بدون گیاه","No plant","بدون گیاه","No plant",0],
  ["پرده","Drapes","بدون پرده","No curtain","بدون پرده","No curtain",0],
  ["پنجره","Window","فقط شیشه","Clear glass","فقط شیشه","Clear glass",0],
] as const;

const variants=(tab:number)=>tab===7 ? [0,7,17] : tab===3 ? [0,3,16] : tab===9 ? [0,9,15] : tab===11||tab===12 ? [0,tab,tab+2] : [0,tab];
const flag=(index:number)=>1<<index;
// Low bits store purchased designs. Upper bits record explicitly equipped starter designs.
const starter=(tab:number)=>flag(18+tab);
export const furnished=(mask:number,tab:number)=>!!(mask&(flag(tab)|starter(tab)));
const selected=(mask:number,tab:number)=>mask&starter(tab) || ((tab===8 || tab>=11) && !variants(tab).slice(1).some(i=>mask&flag(i))) ? 0 : variants(tab).findIndex((index,i)=>i>0 && !!(mask&flag(index)));
function applyChoice(mask:number,tab:number,choice:number) {
  const options=variants(tab);
  mask &= ~starter(tab);
  for(const index of options.slice(1))mask &= ~flag(index);
  return choice ? mask|flag(options[choice]!) : mask|starter(tab);
}
function thumb(tab:number,index:number,choice:number) {
  if(tab===4)return art+"espresso-"+choice+".webp";
  const key=index||tab;
  return art+(choice?"upgrade-":"original-")+key+(key===1?"-tea":key===6?"-stool":"")+".webp";
}

export function roomMask(p:Progress,id:string) {
  const owned=p.upgrades[id]??0;
  return (p.equippedRoom[id]??owned)&(owned | (0x7ff<<18));
}
export const freeUpgrade=(p:Progress,index:number)=>!!p.stars[1] && !p.freeDecorUsed && index!==4;

export function equipRoom(p:Progress,id:string,index:number,choice:number):Progress {
  const target=variants(index)[choice];
  if(target===undefined)return p;
  const owned=p.upgrades[id]??0;
  const cost=choice && !(owned&flag(target)) ? improvements[target]![6] : 0;
  const free=cost>0 && freeUpgrade(p,index);
  if(!free && p.coins<cost)return p;
  return {...p,freeDecorUsed:free||p.freeDecorUsed,coins:free?p.coins:p.coins-cost,upgrades:{...p.upgrades,[id]:choice?owned|flag(target):owned},
    equippedRoom:{...p.equippedRoom,[id]:applyChoice(roomMask(p,id),index,choice)}};
}

// Anchor, touch area and camera magnification in the lobby's 450-unit coordinate system.
const areas = [
  [197,94,116,94,2.4], [103,468,94,76,2.1], [253,356,220,105,1.58],
  [222,181,76,142,1], [76,240,74,78,2.65], [49,52,84,76,2.5],
  [55,370,65,68,2.5],[372,161,120,150,1.8],[92,550,86,80,1.55],
  [138,168,54,78,2.1],[32,178,58,66,2.8],[81,309,61,44,2.4],[300,541,96,88,1.12],
] as const;

export function UpgradeMenu({fa,progress,id,n,buy,busy,preview,onPick,initialFocus,cupsReady,espresso=false}:{
  fa:boolean;progress:Progress;id:string;n:(x:number)=>string;buy:(i:number,alt:number,cost:number)=>void;
  onPick?:(()=>void)|undefined;initialFocus?:number|null;cupsReady:boolean;espresso?:boolean;busy:boolean;preview:(mask:number)=>ReactNode;
}){
  const mask=roomMask(progress,id);
  const [focus,setFocus]=useState<number|null>(espresso?4:initialFocus??null);
  const [alt,setAlt]=useState(espresso || initialFocus===6 ? 1 : 0);
  const [shift,setShift]=useState(0);
  const drag=useRef<{x:number,id:number}|null>(null);
  // Slot 1 retains the previous bouquet entitlement for the new tea set.
  const tab=focus??0;
  const options=variants(tab);
  const active=selected(mask,tab);
  const owned=(i:number)=>i===0||improvements[options[i]!]![6]===0||!!((progress.upgrades[id]??0)&flag(options[i]!));
  const cost=owned(alt)?0:improvements[options[alt]!]![6];
  const free=freeUpgrade(progress,tab);
  const move=(step:number)=>!espresso && setAlt(Math.max(0,Math.min(options.length-1,alt+step)));
  const coin="/assets/cafegard/header/coin.webp";
  const [x,y,,,zoom]=areas[tab]!;
  const dx=Math.min(0,Math.max(1-zoom,.5-zoom*x/450))*100;
  const centerY=tab===3 ? 87 : tab===0 ? -5 : tab===12 ? 572 : y;
  const close=()=>{if(espresso)return;setAlt(0);setFocus(null);drag.current=null;setShift(0)};
  return <section className="upgrade-screen" onKeyDown={e=>{if(e.key==="Escape")close()}}>
    <div className="room-camera" style={{
      width:(focus===null?100:zoom*100)+"%",
      left:(focus===null?0:dx)+"%",
      top:focus===null?"var(--room-top)":"calc(28cqh - "+centerY*zoom/4.5+"cqw)"
    }}>
      {preview(focus===null?mask:applyChoice(mask,tab,alt))}
    </div>
    <div className="room-markers" data-guided={!!onPick} aria-hidden={focus!==null}>
      {areas.map(([cx,cy,w,h],i)=>i===1 && !cupsReady ? null :
        <button key={i} className="room-target" disabled={i===4 && !progress.stars[3]} data-item={i} aria-label={improvements[i]![fa?0:1]}
          style={{left:cx/4.5+"%",top:onPick ? cy/550*100+"%" : cy/4.5+"cqw",width:w/4.5+"%",height:h/4.5+"cqw"}}
          onClick={()=>{setAlt(Math.max(0,selected(mask,i)));setFocus(i);onPick?.()}}><i/></button>)}
    </div>
    {focus!==null && <button className="room-dismiss" aria-label={fa?"نمای کامل":"Zoom out"} onClick={close}/>}
    <div className="room-drawer" aria-hidden={focus===null}>
      <button className="room-close" hidden={espresso} disabled={espresso || focus===null} onClick={close} aria-label={fa?"بستن":"Close"}>×</button>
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
          if(Math.abs(delta)>e.currentTarget.clientWidth*.1)move(delta<0?1:-1);
          drag.current=null;setShift(0);
        }}
        onPointerCancel={()=>{drag.current=null;setShift(0)}}
        onPointerLeave={()=>{if(!shift)drag.current=null}}
        onKeyDown={e=>{if(e.key==="ArrowRight"||e.key==="ArrowLeft")move(e.key==="ArrowRight"?1:-1)}}>
        <div style={{transform:"translateX("+( ((options.length-1)/2-alt)*(options.length===3?4:34)+shift*25)+"%)",transition:shift?"none":undefined}}>
          {options.map((key,second)=><button key={Number(second)} aria-pressed={alt===second} disabled={busy||focus===null||(espresso && !second)}
            aria-label={String(improvements[second?key:tab]![(second?4:2)+(fa?0:1)])} onClick={()=>setAlt(second)}>
            {key===15 || key===16 || key===17 || (!second && tab>=11) ? (
              <img draggable={false} alt="" style={{width:"68%",height:"68%"}} src={art+"none.webp"}/>
            ) : tab===3 ? <svg viewBox="300 50 330 880" style={{width:"90%",height:"90%"}}><Curtain red={!!second}/></svg> : <img draggable={false} alt="" style={tab===10?{borderRadius:"10%",height:"auto"}:undefined} src={thumb(tab,key,second)}/>}
            {active===second?<b>✓</b>:!owned(second)&&free?<span>{fa?"رایگان":"Free"}</span>:!owned(second)?<span>{n(improvements[key]![6])}<img src={coin} alt=""/></span>:<span>{fa?"دارم":"Owned"}</span>}
          </button>)}
        </div>
      </div>
      <button className="upgrade-buy" disabled={busy||focus===null||alt===active} onClick={()=>buy(tab,alt,cost)}>
        {alt===active?(fa?"✓ فعال":"✓ Active"):cost && free?(fa?"دریافت رایگان":"Get free"):cost?<>{fa?"خرید":"Buy"} {n(cost)}<img src={coin} alt={fa?"سکه":"coins"}/></>:fa?"انتخاب":"Equip"}
      </button>
    </div>
  </section>;
}

// The two room paintings share a 450 x 1000 coordinate system.
// Both finishes and their thumbnails use the same transparent curtain sprite.
function Curtain({red}:{red:boolean}) {
  const id=useId().replace(/:/g,"");
  return <g style={{filter:"drop-shadow(-5px 6px 6px #0009)"}}>
    <defs>
      <filter id={id+"ruby"} colorInterpolationFilters="sRGB">
        <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -20 10 10 0 0" result="dye"/>
        <feColorMatrix in="SourceGraphic" values="0.6 1.05 .52 0 0  .5 .08 0 0 0  .3 .12 .19 0 0  0 0 0 1 0" result="velvet"/>
        <feComposite in="velvet" in2="dye" operator="in"/>
        <feComposite in2="SourceGraphic" operator="over"/>
      </filter>
    </defs>
    <image href={art+"drape-teal.webp"} x="300" y="58" width="330" height="858"
      preserveAspectRatio="none" filter={red?"url(#"+id+"ruby)":undefined}/>
  </g>;
}

export function InteriorDetails({mask,id}:{mask:number;id:string}) {
  const prop=(i:number)=>art+((mask&(1<<i))?"upgrade-":"original-")+i+".webp";
  return <g transform="translate(0 -156)">
    <clipPath id={id+"tile"}>
      <path d="M0 166C61 182 103 229 118 288L0 275Z"/>
    </clipPath>
    {furnished(mask,5) && <g clipPath={"url(#"+id+"tile)"}>
      {/* Keep the verticals plumb and follow the rail's 13-unit drop over 118 units. */}
      <g data-piece-id="5"><image href={art+"arch-ceramics.webp"} x={mask&32 ? -124 : -2} y="156"
        width="244" height="122" preserveAspectRatio="none" transform="matrix(1 .11017 0 1 0 0)"/></g>
      <path d="M0 166C61 182 103 229 118 288L0 275" fill="none" stroke="#270e04" strokeOpacity=".35" strokeWidth="4"/>
    </g>}
    {furnished(mask,3) && <g data-piece-id="3" transform={decorTransform(3)}><g transform="scale(.5)"><Curtain red={!!(mask&8)}/></g></g>}
    {/* Back bar in the original lobby's 450-unit coordinate system. */}

    <radialGradient id={id+"footprint"}>
      <stop stopColor="#230900" stopOpacity=".95"/>
      <stop offset="1" stopColor="#230900" stopOpacity="0"/>
    </radialGradient>
    {furnished(mask,4) && <g data-piece-id="4" transform={decorTransform(4)}><ellipse cx="97" cy="444" rx="39" ry="3" fill={"url(#"+id+"footprint)"}/>
    <image href={art+(mask&16?"espresso-1.webp":"espresso-0.webp")}
      x="62" y="365" width="68" height="80" preserveAspectRatio="xMidYMax meet"/></g>}

  </g>;
}

export function ForegroundLamp({mask,id,interactive}:{mask:number;id:string;interactive:boolean}) {
  return <g transform="translate(0 -156)" pointerEvents="none">
    <defs>
      <radialGradient id={id+"light"}>
        <stop stopColor="#ffba44" stopOpacity=".4"/><stop offset="1" stopColor="#ffa22c" stopOpacity="0"/>
      </radialGradient>

    </defs>
    <g data-piece-id="0" transform={decorTransform(0)}><g className={interactive?"react-lamp":undefined}>
    <path d="M197 0V166" stroke="#43210e" strokeWidth="4"/>
    <path d="M197 0V166" stroke="#dd9c47" strokeWidth="2" strokeDasharray="2 4"/>
    <ellipse className="lamp-bloom" opacity="0" cx="197" cy="335" rx="204" ry="195" fill={"url(#"+id+"light)"}/>
    <ellipse cx="197" cy="279" rx="98" ry="76" fill={"url(#"+id+"light)"}/>
    <image href={art+(mask&1?"upgrade-0.webp":"original-0.webp")} x="118" y={mask&1?153:143} width="158" height="158"/></g>
    </g>
    {interactive && <rect transform={decorTransform(0)} x="134" y="156" width="126" height="152" fill="transparent"
      pointerEvents="all" cursor="pointer" onClick={e=>reactToTap(e.currentTarget.parentElement!,"lamp")}/>}
  </g>;
}
