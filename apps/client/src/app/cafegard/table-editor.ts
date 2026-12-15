import { defaults, layoutKey, loadLayout, parseLayout, pieces, placement, type Piece, type Placement } from "./table-layout";

const get = (id:string) => document.getElementById(id)!;
const frame = document.querySelector("iframe")!;
const report = (message:string) => document.querySelector("output")!.textContent=message;
let phone = false;
const drafts = [loadLayout(),loadLayout(true)];
let layout = drafts[0]!;
let selected:Piece = "cup1";
let preview = false;
const controls = new Map<keyof Placement, HTMLInputElement[]>();
const names = ["فنجان ۱","فنجان ۲","فنجان ۳","فنجان ۴","طلایی","بلیط"];
const item = (id:Piece) => frame.contentDocument?.querySelector<HTMLElement>('[data-piece="'+id+'"]');
const clamp = (n:number) => Math.min(100,Math.max(-100,Math.round(n*10)/10));

function previewWins() {
  const wins=(get("wins") as HTMLInputElement).valueAsNumber;
  get("count").textContent=wins.toLocaleString("fa")+" از ۵";
  pieces.slice(0,5).forEach((id,i)=>{
    const el=item(id);
    if(!el)return;
    el.dataset.full=String(i<wins);
    el.querySelector(".react-tea")?.setAttribute("opacity",i<wins?"1":"0");
    el.querySelector(".empty-gold")?.setAttribute("opacity",i<wins?"0":"1");
    el.querySelector<HTMLElement>(".streak-steam")!.hidden=i>=wins;
  });
}
get("wins").oninput=previewWins;
function render() {
  previewWins();
  for(const id of pieces) {
    get(id).setAttribute("aria-pressed",String(id===selected));
    const el = item(id);
    if(!el) continue;
    Object.assign(el.style, placement(layout[id]), {
      outline:!preview && id===selected ? "2px dashed #ffdc65" : "none",
      outlineOffset:"3px", cursor:"grab", pointerEvents:"auto", touchAction:"none"
    });
  }
  controls.forEach((inputs,key)=>inputs.forEach(input=>input.value=String(layout[selected][key])));
}
function changed() {
  render();
  report("تغییرات ذخیره نشده‌اند.");
}
pieces.forEach((id,i)=>{
  const button = document.createElement("button");
  button.id=id;
  button.textContent=names[i]!;
  button.onclick=()=>{selected=id;render()};
  get("items").append(button);
});
for(const [key,title,min,max,step] of [
  ["x","افقی",-100,100,.1],["y","عمودی",-100,100,.1],["size","اندازه ٪",25,200,1],["layer","لایه",1,8,1]
] as const) {
  const row=document.createElement("label");
  row.textContent=title;
  controls.set(key,["range","number"].map(type=>{
    const input=document.createElement("input");
    Object.assign(input,{type,min,max,step});
    input.setAttribute("aria-label",title);
    input.oninput=()=>{
      if(!input.value || !input.validity.valid)return;
      layout[selected][key]=input.valueAsNumber;
      changed();
    };
    input.onchange=render;
    row.append(input);
    return input;
  }));
  document.querySelector("section")!.append(row);
}

function bind() {
  const doc=frame.contentDocument!;
  if(!item("ticket")) {setTimeout(bind,150);return}
  render();
  const shell=doc.querySelector<HTMLElement>(".cafe-shell")!;
  let drag:{x:number;y:number;start:Placement;unit:number;pointer:number}|undefined;
  doc.addEventListener("click",e=>{e.preventDefault();e.stopPropagation()},true);
  doc.addEventListener("pointerdown",e=>{
    if(drag || !e.target)return;
    const target=(e.target as Element).closest<HTMLElement>("[data-piece]");
    if(!target)return;
    e.preventDefault();
    selected=target.dataset.piece as Piece;
    target.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,start:layout[selected],unit:100/shell.clientWidth,pointer:e.pointerId};
    render();
  },true);
  doc.addEventListener("pointermove",e=>{
    if(!drag || drag.pointer!==e.pointerId)return;
    const {x,y,start,unit}=drag;
    layout[selected]={...start,x:clamp(start.x+(e.clientX-x)*unit),y:clamp(start.y+(e.clientY-y)*unit)};
    changed();
  });
  doc.addEventListener("lostpointercapture",()=>{drag=undefined});
}
bind();
get("ratio").onchange=e=>{
  drafts[Number(phone)]=layout;
  frame.style.aspectRatio=(e.target as HTMLSelectElement).value;
  phone=(e.target as HTMLSelectElement).value==="9/19.5";
  layout=drafts[Number(phone)]!;
  render();
};
get("preview").onclick=()=>{preview=!preview;get("preview").textContent=preview?"نمایش کادر":"نمایش بدون کادر";render()};
get("reset").onclick=()=>{layout[selected]=defaults(phone)[selected];changed()};
get("all").onclick=()=>{layout=defaults(phone);changed()};
get("save").onclick=()=>{
  localStorage.setItem(layoutKey(phone),JSON.stringify(layout));
  report("ذخیره شد. برای دیدن تغییرات، لابی لوکال را تازه کن.");
};
get("export").onclick=()=>{
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([JSON.stringify(layout,null,2)],{type:"application/json"}));
  link.download=phone?"cafe-table-tall.json":"cafe-table-regular.json";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
const file=get("file") as HTMLInputElement;
get("import").onclick=()=>file.click();
file.onchange=async()=>{
  if(!file.files?.[0])return;
  try {layout=parseLayout(await file.files[0].text());changed()}
  catch {report("فایل چیدمان معتبر نیست.")}
  file.value="";
};
