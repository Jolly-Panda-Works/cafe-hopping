import {useState,useLayoutEffect,useRef} from "react"
import {createRoot} from "react-dom/client"
import {LobbyInterior} from "./city-scenes"
import {TableArt} from "./lobby-reactions"
import {improvements} from "./cafe-upgrades"
import "./decor-editor.css"

import {names,boxes,layout,placement,categoryPose} from "./decor-layout"
const preview=new URLSearchParams(location.search).get("view")==="layout"
const key="cafe-editor-v1"
const blank={x:0,y:0,size:100,angle:0}
type Pose=typeof blank
type Doc={models:number[],poses:Record<string,Pose>}
const initial:Doc=preview && location.search.includes("alternate=1")?{...layout,models:layout.models.map((m,i)=>i===8?0:i>=11?2:1-m)}:layout
const label=(i:number,m:number)=>m<0?"پنهان":improvements[m===2?i+2:i]![m===0?2:4]
const id=(i:number,m:number)=>names[i]+"-"+m
function Editor(){
 const [doc,set]=useState<Doc>(()=>preview?initial:JSON.parse(localStorage.getItem(key)||"null")??initial)
 const [index,pick]=useState(3), [grid,toggle]=useState(false),[msg,say]=useState("")
 const stage=useRef<HTMLDivElement>(null)
 const drag=useRef<{x:number,y:number,p:Pose,i:number}|null>(null)
 const {models,poses}=doc
 const model=models[index]!
 const pose=(i:number)=>poses[id(i,models[i]!)]??poses[id(i,i>=11?1:0)]??categoryPose(i)??blank
 const p=pose(index)
 const mask=models.reduce((bits,m,i)=>m<0?bits:bits|(1<<(m===0?18+i:m===2?i+2:i)),0)
 function change(i:number,v:Partial<Pose>){
   const k=id(i,models[i]!)
   set(d=>({...d,poses:{...d.poses,[k]:{...pose(i),...d.poses[k],...v}}}))
   say("")
 }
 function choose(i:number,m:number){
   pick(i);say("")
   set(d=>({...d,models:d.models.map((n,j)=>j===i?m:n)}))
 }
 useLayoutEffect(()=>{
   if(preview)return
   localStorage.setItem(key,JSON.stringify(doc))
   stage.current!.querySelectorAll<SVGGraphicsElement>("[data-piece-id]").forEach(el=>{
     const i=Number(el.dataset.pieceId)
     el.setAttribute("transform",placement(i,pose(i)))
   })
 },[doc])
 const data=JSON.stringify({version:1,canvas:[450,1000],visible:models.map((m,i)=>m<0?null:id(i,m)).filter(Boolean),poses:{...poses,...Object.fromEntries(models.flatMap((m,i)=>m<0?[]:[[id(i,m),pose(i)]]))}},null,2)
 const cup=pose(1)
 return <main>
 <div className="stage" style={preview?{width:"min(92vw,43dvh)"}:undefined} ref={stage} onPointerMove={e=>{
    const d=drag.current;if(!d)return
    const ratio=450/e.currentTarget.clientWidth
    change(d.i,{x:Math.round(d.p.x+(e.clientX-d.x)*ratio),y:Math.round(d.p.y+(e.clientY-d.y)*ratio)})
 }} onLostPointerCapture={()=>drag.current=null}>
 <LobbyInterior city={0} muted reduced upgrades={mask}/>
 {models[1]!==-1&&<div className="cup" style={{left:(217+cup.x)/4.5+"%",top:(616+cup.y)/10+"%",transform:`translate(-50%,-50%) rotate(${cup.angle}deg) scale(${cup.size/100})`}}><TableArt turquoise={models[1]===1}/></div>}
 {grid&&<div className="grid"/>}
 {!preview&&boxes.map((b,i)=>{
  if(models[i]===-1||i===8)return null
  const t=pose(i)
  return <div key={i} data-handle={i} className={index===i?"handle active":"handle"} style={{left:(b[0]!+t.x)/4.5+"%",top:(b[1]!+t.y)/10+"%",width:b[2]!*t.size/450+"%",height:b[3]!*t.size/1000+"%",transform:`translate(-50%,-50%) rotate(${t.angle}deg)`}}
    onPointerDown={e=>{pick(i);stage.current!.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,p:t,i}}}/>
 })}
 </div>
 {!preview&&<aside><h1>چیدمان کافه</h1>
 <p>وسیله را انتخاب کن و روی تصویر بکش. تغییرات اینجا خودکار ذخیره می‌شن.</p>
 <nav>{models.map((m,i)=>i===8?null:<button key={i} className={index===i?"chosen":m<0?"off":""} onClick={()=>pick(i)}>{improvements[i]![0]}</button>)}</nav>
 <h2>{improvements[index]![0]}</h2>
 <section>{(index>=11?[-1,1,2]:[-1,0,1]).map(m=><button key={m} className={model===m?"chosen":""} onClick={()=>choose(index,m)}>{label(index,m)}</button>)}</section>
 <fieldset disabled={model<0}>
 {([["size","اندازه ٪",20,220],["angle","زاویه °",-180,180],["x","افقی",-450,450],["y","عمودی",-1000,1000]] as const).map(([k,title,min,max])=>{
 const update=(v:number)=>change(index,{[k]:Math.max(min,Math.min(max,v))})
 return <label key={k}>{title}<input dir="ltr" type="range" min={min} max={max} value={p[k]} onChange={e=>update(+e.target.value)}/><input dir="ltr" type="number" key={id(index,model)+k+p[k]} min={min} max={max} defaultValue={p[k]} onBlur={e=>update(+e.target.value)} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur()}}/></label>
 })}
 <button onClick={()=>change(index,blank)}>بازنشانی همین مدل</button>
 </fieldset>
 <button onClick={()=>toggle(!grid)}>{grid?"حذف":"نمایش"} شبکه</button>
 <footer><button className="gold" onClick={()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data],{type:"application/json"}));a.download="cafe-layout.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);say("فایل را همین‌جا در گفتگو بفرست.")}}>دانلود تنظیمات</button>
 <button onClick={async()=>{try{await navigator.clipboard.writeText(data);say("کپی شد. متن را در گفتگو بفرست.")}catch{say("برای ارسال از دانلود تنظیمات استفاده کن.")}}}>کپی تنظیمات</button></footer>
 <p>{msg||"تنظیمات ادیتور از ذخیره‌ی بازی جداست."}</p></aside>}</main>
}
createRoot(document.getElementById("editor")!).render(<Editor/>)
