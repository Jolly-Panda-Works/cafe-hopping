import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Play, fa } from "./board";
import { modes, type Mode } from "./rules";
import "./style.css";

const storage = "cafegard-lab-reviews-v1";
const votes = ["انتخاب", "بررسی بیشتر", "رد"] as const;
type Review = { vote?: typeof votes[number]; note?: string };
type Reviews = Partial<Record<Mode,Review>>;
function read(): Reviews {
  try {
    const saved = JSON.parse(localStorage.getItem(storage) || "{}");
    return Object.fromEntries(modes.map(([id]) => [id, {
      vote: votes.includes(saved?.[id]?.vote) ? saved[id].vote : undefined,
      note: typeof saved?.[id]?.note === "string" ? saved[id].note : "",
    }]));
  } catch { return {}; }
}
function current() {
  return Math.max(0,modes.findIndex(([id])=>id===location.hash.slice(1)));
}
function Lab() {
  const [index,show] = useState(current);
  const [data,save] = useState(read);
  const [failed,warn] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const [id,title,rule] = modes[index]!;
  const review = data[id] ?? {};
  // Keep the current mode accessible until the tester navigates away.
  const visible = modes.map((_,i)=>i).filter(i=>i===index || data[modes[i]![0]]?.vote !== "رد");
  function step(direction:number) {
    go(visible[(visible.indexOf(index)+direction+visible.length)%visible.length]!);
  }
  const picked = modes.filter(([key])=>data[key]?.vote===votes[0]);
  useEffect(()=>{
    function navigate() { show(current()); window.scrollTo(0,0); }
    window.addEventListener("hashchange",navigate);
    return ()=>window.removeEventListener("hashchange",navigate);
  },[]);
  function go(i:number) {
    ref.current?.close();
    location.hash = modes[(i+modes.length)%modes.length]![0];
  }
  function update(partial:Review) {
    const next = {...data,[id]:{...review,...partial}};
    save(next);
    try { localStorage.setItem(storage,JSON.stringify(next)); warn(false); }
    catch { warn(true); }
  }
  function download() {
    const lines = modes.map(([key,name])=>[name,data[key]?.vote || "بدون نظر",data[key]?.note].filter(Boolean).join(" — "));
    const text = ["انتخاب‌های کافه‌گردی",picked.map(m=>m[1]).join("، "),"",...lines].join("\n");
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob(["\ufeff",text],{type:"text/plain;charset=utf-8"}));
    link.download="cafe-lab.txt"; link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  return <main>
    <header>
      <div className="brand"><img src="/assets/cafegard/shop/drink-mosaic.webp" alt=""/>میز آزمایش</div>
      <button className="summary" onClick={()=>ref.current?.showModal()}>انتخاب‌های من <b>{fa(picked.length)}</b></button>
    </header>
    <div className="layout">
      <aside>
        <div className="aside-title">حالت‌های بازی <small>{fa(visible.length)} حالت</small></div>
        <nav>{modes.map(([key,name],i)=>visible.includes(i) && <a key={key} href={"#"+key} aria-current={i===index?"page":undefined}>
          <span>{fa(i+1)}</span>{name}<em title={data[key]?.vote}>{data[key]?.vote==="انتخاب"?"✓":data[key]?.vote==="رد"?"×":data[key]?.vote?"…":""}</em>
        </a>)}</nav>
        <select aria-label="حالت بازی" value={index} onChange={event=>go(Number(event.target.value))}>
          {modes.map(([key,name],i)=>visible.includes(i) && <option value={i} key={key}>{fa(i+1)} · {name} {data[key]?.vote ? " / "+data[key]?.vote : ""}</option>)}
        </select>
      </aside>
      <section>
        <div className="lead">
          <button aria-label="حالت قبلی" onClick={()=>step(-1)}><img alt="" src="/assets/cafegard/header/back.webp"/></button>
          <div><h1>{title}</h1><p>{rule}</p></div>
          <button aria-label="حالت بعدی" onClick={()=>step(1)}><img alt="" src="/assets/cafegard/header/back.webp"/></button>
        </div>
        <Play key={id} mode={id} next={()=>step(1)}/>
        <div className="review">
          <div className="votes">
            <strong>نظرت چیه؟</strong>
            {votes.map(v=><button key={v} aria-pressed={review.vote===v}
              onClick={()=>update({vote:review.vote===v?undefined:v})}>{v}</button>)}
          </div>
          <input value={review.note ?? ""} placeholder="یادداشت برای این حالت…" aria-label="یادداشت" onChange={e=>update({note:e.target.value})}/>
          <small>{failed ? "ذخیره در مرورگر ممکن نشد. خروجی بگیر." : "نظرها فقط در این مرورگر ذخیره می‌شن. سکه‌ها و مراحل بازی اصلی تغییری نمی‌کنن."}</small>
        </div>
      </section>
    </div>
    <dialog ref={ref} aria-label="انتخاب‌های من">
      <div className="dialog-head"><h2>انتخاب‌های من</h2><button aria-label="بستن" onClick={()=>ref.current?.close()}>×</button></div>
      <p>{picked.map(m=>m[1]).join("، ") || "هنوز حالتی انتخاب نکردی."}</p>
      <small>برای بازبینی هر حالت، حتی موارد ردشده، روی اسمش بزن.</small>
      <div className="list">{modes.map(([key,name],i)=><button key={key} onClick={()=>go(i)}>
        <span>{name}</span><b>{data[key]?.vote ?? "بدون نظر"}</b>
        {data[key]?.note && <small>{data[key]?.note}</small>}
      </button>)}</div>
      <button className="gold" onClick={download}>دریافت فهرست و یادداشت‌ها</button>
    </dialog>
  </main>;
}
createRoot(document.getElementById("lab")!).render(<Lab/>);
