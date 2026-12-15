import { useId } from "react";

const cuts = {
  cup: "M0 0H395V119L287 134Q278 165 251 185Q270 215 198 215Q126 215 143 185L123 164L104 153L68 143L0 138Z",
  lid: "M0 0H240V115H218C202 142 38 142 22 115H0Z",
  flowers: "M0 0H443V290H296L277 231H154L137 290H0Z",
};
const sizes = {cup:[395,263], lid:[240,289], flowers:[443,439]} as const;

export function TableArt({kind,src,empty=false}:{kind:keyof typeof cuts;src:string;empty?:boolean}) {
  const id=useId().replace(/:/g,"");
  const [w,h]=sizes[kind];
  return <svg className="table-art" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
    <defs>
      <image id={id+"art"} href={src} width={w} height={h}/>
      <clipPath id={id+"moving"}><path d={cuts[kind]}/></clipPath>
      <clipPath id={id+"fixed"}><path clipRule="evenodd" d={"M0 0H"+w+"V"+h+"H0Z "+cuts[kind]}/></clipPath>
      <radialGradient id={id+"inside"} cy="95%" r="94%">
        <stop stopColor="#ffedcd"/><stop offset="1" stopColor="#bd824b"/>
      </radialGradient>
    </defs>
    {kind==="cup" && <ellipse cx="198" cy="177" rx="81" ry="40" fill={src.includes("gold")?"#bf7012":"#d6ac75"}/>}
    {kind==="lid" && <ellipse cx="120" cy="120" rx="96" ry="26" fill="#452309" stroke="#f6af34" strokeWidth="5"/>}
    <use href={"#"+id+"art"} clipPath={"url(#"+id+"fixed)"}/>
    <g className={"react-"+kind}>
      <use href={"#"+id+"art"} clipPath={"url(#"+id+"moving)"}/>
      {kind==="cup" && <ellipse cx="199" cy="46" rx="96" ry="25" fill={"url(#"+id+"inside)"} style={{opacity:empty?1:0,transition:"opacity .45s"}}/>}
    </g>
  </svg>;
}

const motion = {
  cup:["translateY(-9%) rotate(-7deg)","translateY(-3%) rotate(5deg)","rotate(-2deg)"],
  lid:["translateY(-12%) rotate(9deg)","rotate(-4deg)","translateY(-3%)"],
  flowers:["rotate(8deg)","rotate(-5deg)","rotate(2deg)"],
  lamp:["rotate(7deg)","rotate(-5deg)","rotate(2deg)"],
  cushion:["scale(1.08,1.015)","scale(1.005,1.07)","scale(1.03,1.005)"],
};

export function reactToTap(root:Element,kind:keyof typeof motion) {
  const part=root.querySelector(".react-"+kind);
  if (!part?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  part.getAnimations().forEach(a=>a.cancel());
  part.animate({transform:["none",...motion[kind],"none"]},
    {duration:kind==="lamp"?950:560,easing:"ease-in-out"});
}
