import { reactToTap } from "./lobby-reactions";
import { useRef, useState, type ReactNode } from "react";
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
  ["دکور آشپزخانه","Kitchen","شیشه‌ها","Jars","مس و فیروزه","Copper",900],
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
const selected=(mask:number,tab:number)=>variants(tab).findIndex((index,i)=>i>0 && !!(mask&flag(index)));
function applyChoice(mask:number,tab:number,choice:number) {
  const options=variants(tab);
  for(const index of options.slice(1))mask &= ~flag(index);
  return choice ? mask|flag(options[choice]!) : mask;
}
function thumb(tab:number,index:number,choice:number) {
  if(tab===4)return art+"espresso-"+choice+".webp";
  const key=index||tab;
  return art+(choice?"upgrade-":"original-")+key+(key===1?"-tea":key===6?"-stool":"")+".webp";
}

export function roomMask(p:Progress,id:string) {
  const owned=p.upgrades[id]??0;
  return (p.equippedRoom[id]??owned)&owned;
}
export function equipRoom(p:Progress,id:string,index:number,choice:number):Progress {
  const target=variants(index)[choice];
  if(target===undefined)return p;
  const owned=p.upgrades[id]??0;
  const cost=choice && !(owned&flag(target)) ? improvements[target]![6] : 0;
  if(p.coins<cost)return p;
  return {...p,coins:p.coins-cost,upgrades:{...p.upgrades,[id]:choice?owned|flag(target):owned},
    equippedRoom:{...p.equippedRoom,[id]:applyChoice(roomMask(p,id),index,choice)}};
}

// Anchor, touch area and camera magnification in the lobby's 450-unit coordinate system.
const areas = [
  [197,94,116,94,2.4], [217,470,94,76,2.1], [253,356,220,105,1.58],
  [205,218,87,142,2], [87,246,74,78,2.65], [49,52,84,76,2.5],
  [38,374,65,68,2.5],[372,161,120,150,1.8],[92,550,86,80,1.55],
  [108,144,54,78,2.45],[32,178,58,66,2.8],[81,309,61,44,2.4],[300,541,96,88,1.12],
] as const;

export function UpgradeMenu({fa,progress,id,n,buy,busy,preview}:{
  fa:boolean;progress:Progress;id:string;n:(x:number)=>string;buy:(i:number,alt:number,cost:number)=>void;
  busy:boolean;preview:(mask:number)=>ReactNode;
}){
  const mask=roomMask(progress,id);
  const [focus,setFocus]=useState<number|null>(null);
  const [alt,setAlt]=useState(0);
  const [shift,setShift]=useState(0);
  const drag=useRef<{x:number,id:number}|null>(null);
  // Slot 1 retains the previous bouquet entitlement for the new tea set.
  const tab=focus??0;
  const options=variants(tab);
  const active=Math.max(0,selected(mask,tab));
  const owned=(i:number)=>i===0||improvements[options[i]!]![6]===0||!!((progress.upgrades[id]??0)&flag(options[i]!));
  const cost=owned(alt)?0:improvements[options[alt]!]![6];
  const move=(step:number)=>setAlt(Math.max(0,Math.min(options.length-1,alt+step)));
  const coin="/assets/cafegard/header/coin.webp";
  const [x,y,,,zoom]=areas[tab]!;
  const dx=Math.min(0,Math.max(1-zoom,.5-zoom*x/450))*100;
  const centerY=y;
  const close=()=>{setAlt(0);setFocus(null);drag.current=null;setShift(0)};
  return <section className="upgrade-screen" onKeyDown={e=>{if(e.key==="Escape")close()}}>
    <div className="room-camera" style={{
      width:(focus===null?100:zoom*100)+"%",
      left:(focus===null?0:dx)+"%",
      top:focus===null?"var(--room-top)":"calc(28cqh - "+centerY*zoom/4.5+"cqw)"
    }}>
      {preview(focus===null?mask:applyChoice(mask,tab,alt))}
    </div>
    <div className="room-markers" aria-hidden={focus!==null}>
      {areas.map(([cx,cy,w,h],i)=>
        <button key={i} className="room-target" data-item={i} aria-label={improvements[i]![fa?0:1]}
          style={{left:cx/4.5+"%",top:cy/4.5+"cqw",width:w/4.5+"%",height:h/4.5+"cqw"}}
          onClick={()=>{setAlt(Math.max(0,selected(mask,i)));setFocus(i)}}><i/></button>)}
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
          if(Math.abs(delta)>e.currentTarget.clientWidth*.1)move(delta<0?1:-1);
          drag.current=null;setShift(0);
        }}
        onPointerCancel={()=>{drag.current=null;setShift(0)}}
        onPointerLeave={()=>{if(!shift)drag.current=null}}
        onKeyDown={e=>{if(e.key==="ArrowRight"||e.key==="ArrowLeft")move(e.key==="ArrowRight"?1:-1)}}>
        <div style={{transform:"translateX("+( ((options.length-1)/2-alt)*(options.length===3?4:34)+shift*25)+"%)",transition:shift?"none":undefined}}>
          {options.map((key,second)=><button key={Number(second)} aria-pressed={alt===second} disabled={busy||focus===null}
            aria-label={String(improvements[second?key:tab]![(second?4:2)+(fa?0:1)])} onClick={()=>setAlt(second)}>
            {key===17?<span>{fa?"فقط شیشه":"Clear glass"}</span>:key===16?<span>{fa?"بدون پرده":"No curtain"}</span>:key===15?<span>{fa?"بدون گیاه":"No plant"}</span>:!second && tab>=11?<span>{fa?"بدون رومیزی":"Bare"}</span>:<img draggable={false} alt="" style={tab===3?{objectFit:"cover",objectPosition:"50% 84%"}:undefined} src={thumb(tab,key,second)}/>}
            {active===second?<b>✓</b>:!owned(second)?<span>{n(improvements[key]![6])}<img src={coin} alt=""/></span>:<span>{fa?"دارم":"Owned"}</span>}
          </button>)}
        </div>
      </div>
      <button className="upgrade-buy" disabled={busy||focus===null||alt===active} onClick={()=>buy(tab,alt,cost)}>
        {alt===active?(fa?"✓ فعال":"✓ Active"):cost?<>{fa?"خرید":"Buy"} {n(cost)}<img src={coin} alt={fa?"سکه":"coins"}/></>:fa?"انتخاب":"Equip"}
      </button>
    </div>
  </section>;
}

// The two room paintings share a 450 x 1000 coordinate system.
// Keep the foreground props independent of every upholstery combination.
const surfaces = [

  [2,"M124 526Q125 460 169 458L450 449V624Q328 571 132 570L138 539Z"]
] as const;

export function InteriorDetails({mask,id}:{mask:number;id:string}) {
  const prop=(i:number)=>art+((mask&(1<<i))?"upgrade-":"original-")+i+".webp";
  return <g transform="translate(0 -156)">
    {!!(mask&32) && <g>
      <clipPath id={id+"tile"}>
        <path d="M0 202Q15 187 33 178Q92 209 111 285L0 276Z"/>
      </clipPath>
      <image href={prop(5)} x="-23" y="155" width="157" height="157" clipPath={"url(#"+id+"tile)"}/>
    </g>}
    <clipPath id={id+"wall"}>
      <path d="M170 8H359L334 113Q275 178 259 265L253 436L217 458H157L159 261Z"/>
    </clipPath>
    <image href={art+"wall.webp"} x="150" width="214.29" height="470.34" preserveAspectRatio="none" clipPath={"url(#"+id+"wall)"}/>
    <linearGradient id={id+"corner"}>
      <stop stopColor="#001011" stopOpacity="0"/>
      <stop offset=".5" stopColor="#00090a" stopOpacity=".63"/>
      <stop offset=".501" stopColor="#073230" stopOpacity=".28"/>
      <stop offset="1" stopColor="#073230" stopOpacity="0"/>
    </linearGradient>
    <path d="M157 79L196 92L235 70V443L216 453L157 458Z" fill={"url(#"+id+"corner)"}/>
    {!(mask&65536) && <g>
      <clipPath id={id+"drape"}>
        <path d="M154 70L196 91Q259 48 303 51L335 26V441L216 453L154 458Z"/>
      </clipPath>
      <image href={prop(3)} x="159" y="12" width="122" height="482" preserveAspectRatio="none" clipPath={"url(#"+id+"drape)"}/>
    </g>}
    {surfaces.map(([i,path])=>!(mask&(1<<i))?null:<g key={i}>
      <clipPath id={id+i}><path d={path}/></clipPath>
      <image href={art+"interior.webp"} width="450" height="625" preserveAspectRatio="none" clipPath={"url(#"+id+i+")"}/>
    </g>)}
    {/* Back bar in the original lobby's 450-unit coordinate system. */}

    <radialGradient id={id+"footprint"}>
      <stop stopColor="#230900" stopOpacity=".95"/>
      <stop offset="1" stopColor="#230900" stopOpacity="0"/>
    </radialGradient>
    <ellipse cx="97" cy="444" rx="39" ry="3" fill={"url(#"+id+"footprint)"}/>
    <image href={art+(mask&16?"espresso-1.webp":"espresso-0.webp")}
      x="62" y="365" width="68" height="80" preserveAspectRatio="xMidYMax meet"/>

  </g>;
}

export function ForegroundLamp({mask,id,interactive}:{mask:number;id:string;interactive:boolean}) {
  return <g transform="translate(0 -156)" pointerEvents="none">
    <defs>
      <radialGradient id={id+"light"}>
        <stop stopColor="#ffba44" stopOpacity=".4"/><stop offset="1" stopColor="#ffa22c" stopOpacity="0"/>
      </radialGradient>

    </defs>
    <g className={interactive?"react-lamp":undefined}>
    <path d="M197 85V166" stroke="#43210e" strokeWidth="4"/>
    <path d="M197 85V166" stroke="#dd9c47" strokeWidth="2" strokeDasharray="2 4"/>
    <ellipse className="lamp-bloom" opacity="0" cx="197" cy="335" rx="204" ry="195" fill={"url(#"+id+"light)"}/>
    <ellipse cx="197" cy="279" rx="98" ry="76" fill={"url(#"+id+"light)"}/>
    <image href={art+(mask&1?"upgrade-0.webp":"original-0.webp")} x="118" y={mask&1?153:143} width="158" height="158"/>
    </g>
    {interactive && <rect x="134" y="156" width="126" height="152" fill="transparent"
      pointerEvents="all" cursor="pointer" onClick={e=>reactToTap(e.currentTarget.parentElement!,"lamp")}/>}
  </g>;
}
