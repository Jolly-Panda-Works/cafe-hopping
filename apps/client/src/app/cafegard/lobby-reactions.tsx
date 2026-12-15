import { useId } from "react";

const club="/assets/cafegard/club/";
export function TableArt({gold=false,empty=false,turquoise=false}:{gold?:boolean;empty?:boolean;turquoise?:boolean}) {
  const id=useId().replace(/:/g,"");
  return <svg className="table-art" viewBox="0 0 395 263" aria-hidden="true">
    <defs>
      <radialGradient id={id+"liquid"} cy="85%">
        <stop stopColor="#da4b17"/><stop offset="1" stopColor="#67030a"/>
      </radialGradient>
      <linearGradient id={id+"glint"}>
        <stop stopColor="white" stopOpacity="0"/><stop offset=".5" stopColor="#fffbb8"/><stop offset="1" stopColor="white" stopOpacity="0"/>
      </linearGradient>
      <clipPath id={id+"gold"}><path d="M101 61Q180 98 296 61L258 180Q200 218 138 180Z"/></clipPath>
    </defs>
    {gold ? <>
      <image href="/assets/cafegard/scenes/tea-gold.webp" width="395" height="263"/>
      <ellipse className="empty-gold" opacity={empty?1:0} cx="199" cy="46" rx="96" ry="25" fill="#ffda87"/>
      <g clipPath={"url(#"+id+"gold)"}>
        <path className="react-gold" opacity="0" fill={"url(#"+id+"glint)"} d="M5 210L85 30H155L75 210Z"/>
      </g>
    </> : <>
      <image href={club+(turquoise?"saucer-turquoise.webp":"saucer-tea.webp")} x="22" y="101" width="351" height="158"/>
      <radialGradient id={id+"contact"}><stop stopColor="#2b1103" stopOpacity=".72"/><stop offset="1" stopColor="#2b1103" stopOpacity="0"/></radialGradient>
      <ellipse cx="198" cy="191" rx="77" ry="16" fill={"url(#"+id+"contact)"}/>
      <g className="react-cup">
        <image href={club+(turquoise?"upgrade":"original")+"-1-tea.webp"} x="16" y="10" width="322" height="190"/>
        <g opacity={empty?0:1} className="react-tea">
          <ellipse cx="199" cy="51" rx="102" ry="19" fill={"url(#"+id+"liquid)"}/>
          <path d="M115 55Q138 67 180 65" stroke="#ffa878" strokeWidth="3" fill="none"/>
        </g>
      </g>
    </>}
  </svg>;
}

const motion = {
  cup:["translateY(-9%) rotate(-7deg)","translateY(-3%) rotate(5deg)","rotate(-2deg)"],
  tea:["scaleY(.75) rotate(2deg)","scaleY(1.09) rotate(-1deg)","scaleY(.94)"],
  gold:["translateX(60px)","translateX(150px)","translateX(250px)"],
  plant:["rotate(-5deg)","rotate(4deg)","rotate(-2deg)"],
  stool:["scaleX(.82)","scaleX(1.06)","scaleX(.97)"],
  lamp:["rotate(7deg)","rotate(-5deg)","rotate(2deg)"],
  cushion:["scale(1.08,1.015)","scale(1.005,1.07)","scale(1.03,1.005)"],
};

export function reactToTap(root:Element,kind:keyof typeof motion) {
  const part=root.querySelector(".react-"+kind);
  if (!part?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if(kind==="lamp"){
    const flicker=part.getAnimations().length>0;
    const shade=part.querySelector("image");
    if(flicker)shade?.animate({opacity:[1,.32,1,.48,1]},480);
    const light=root.querySelector(".lamp-bloom");
    light?.getAnimations().forEach(a=>a.cancel());
    light?.animate({opacity:[0,1,.1,.8,0]},950);
  }
  if(kind==="plant"){
    const butterfly=root.querySelector(".vine-butterfly");
    butterfly?.getAnimations().forEach(a=>a.cancel());
    butterfly?.animate({
      opacity:[0,1,1,1,0],
      transform:["translate(102px,149px)","translate(132px,124px)","translate(123px,109px)","translate(156px,84px)","translate(170px,60px)"]
    },1500);
    butterfly?.querySelector("g")?.animate({transform:["scaleX(1)","scaleX(.2)","scaleX(1)"]},{duration:150,iterations:10});
  }
  if(kind==="tea")root.querySelector(".streak-steam")?.animate({transform:["none","translateY(-20%) scale(1.45)","none"]},950);
  part.getAnimations().forEach(a=>a.cancel());
  part.animate({transform:["none",...motion[kind],kind==="gold"?"translateX(330px)":"none"],...(kind==="gold"?{opacity:[0,.9,.8,.5,0]}:{})},
    {duration:kind==="lamp"?950:560,easing:"ease-in-out"});
}
