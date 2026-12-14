import { getTestGlass, glassGeometry, paintTestGlass, type GlassSet } from "../app/cafegard/glass-test";
import { glassLiquidColor, paintGlassLiquid } from "@/modules/home/mini-games/color-sort/engine/water-renderer";
import { capacity, orderColor, type Board } from "./rules";

export const paints = { R:"apple", B:"blue", Y:"pear", G:"lime" } as const;
type Shade = keyof typeof paints;
const clamp = (x:number) => Math.min(1,Math.max(0,x));
const smooth = (x:number) => clamp(x)**2 * (3-2*clamp(x));

// Paint inside the renderer’s clipped liquid band, beneath glass reflections.
const still = matchMedia("(prefers-reduced-motion: reduce)");
function lightOrder(ctx:CanvasRenderingContext2D, half:number, top:number, bottom:number) {
  const phase = still.matches ? .4 : performance.now()/1550 % 1;
  const pulse = .5-.5*Math.cos(phase*2*Math.PI);
  const height = bottom-top;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const light = ctx.createLinearGradient(0,top,0,bottom);
  light.addColorStop(0,"#ffb34e");
  light.addColorStop(.15,"#ff3305");
  light.addColorStop(.6,"#d50700");
  light.addColorStop(1,"#ff962d");
  ctx.globalAlpha = .26+.46*pulse;
  ctx.fillStyle = light;
  ctx.fillRect(-half,top-half,half*2,height+2*half);
  // A narrow travelling reflection, with no rectangular stroke or icon layer.
  const x = (phase*3-1.5)*half;
  const wave = ctx.createLinearGradient(x-half*.44,top,x+half*.44,top+height*.36);
  wave.addColorStop(0,"#ff970000");
  wave.addColorStop(.45,"#ffcf7e80");
  wave.addColorStop(.56,"#fffadcfa");
  wave.addColorStop(1,"#ff970000");
  ctx.fillStyle = wave;
  ctx.fillRect(-half,top-half,half*2,height+2*half);
  ctx.restore();
}

// Use the game's volume solver and renderer. A lab unit occupies 1/2, 1/4
// or 1/6 of a vessel, depending on which container the tester picked.
export function vessel(canvas: HTMLCanvasElement, size:number, form:GlassSet) {
  const set = size===2 ? "tea" : form;
  const node = canvas.parentElement!;
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const ctx = canvas.getContext("2d", {willReadFrequently:true})!;
  const ratio = Math.min(2,devicePixelRatio);
  if (canvas.width !== Math.round(width*ratio)) canvas.width = Math.round(width*ratio);
  if (canvas.height !== Math.round(height*ratio)) canvas.height = Math.round(height*ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);
  const g = glassGeometry({ width,height },set);
  const jug = size===6;
  const center = width*(jug ? .405 : .5);
  const radius = jug ? width*.27 : g.radius;
  const lip = jug ? height*.06 : g.top+g.mouth;
  const surface = (volume:number) => jug ? height*(.84-.704*volume/size) : g.top+g.surface(volume*4/size);
  const tip = (volume:number) => g.tip(volume*4/size);
  // The foot occupies the final band of the sprite. Its socket opening is 55% of the base art.
  const foot = (g.h-g.dst[2]!)/(g.depth+.055);
  node.style.setProperty("--socket",foot/.55+"px");
  node.style.setProperty("--key-y",surface(2.5)+"px");
  node.style.setProperty("--rim",g.top+"px");
  node.style.setProperty("--glass-width",g.w+"px");
  const order = canvas.dataset.order === "true";
  function paint(layers:string, volume=layers.length, tilt=0) {
    const fill = Array.from(layers,(c,i)=>({
      paintBand:order && c===orderColor ? lightOrder : undefined,
      color:paints[c as Shade] ?? "hidden", amount:clamp(volume-i)*4/size,
    })).filter(layer=>layer.amount>0);
    if (!jug) return paintTestGlass(ctx,{width,height},fill,set,tilt,g);
    ctx.clearRect(0,0,width,height);
    ctx.save();
    ctx.translate(center,0);
    ctx.beginPath();
    ctx.roundRect(-radius,height*.08,radius*2,height*.80,[2,2,height*.08,height*.08]);
    ctx.clip();
    paintGlassLiquid(ctx,radius,height,fill,tilt,level=>surface(level*size/4),()=>radius);
    ctx.restore();
  }
  return {node,center,radius,lip,tip,surface,paint,height,g};
}

export function animatePour(table:HTMLElement, before:Board, after:Board, form:GlassSet, finish:()=>void, preview=false) {
  const from = before.cups.findIndex((c,i)=>c.length>after.cups[i]!.length);
  const to = before.cups.findIndex((c,i)=>c.length<after.cups[i]!.length);
  const src = before.cups[from]!, dst = before.cups[to]!;
  const amount = src.length-after.cups[from]!.length;
  const source = table.querySelectorAll("canvas")[from]!;
  const target = table.querySelectorAll("canvas")[to]!;
  const jet = table.querySelector<HTMLElement>(".jet")!;
  const token = table.querySelector<HTMLElement>(".moving-key")!;
  const moving = source.parentElement!;
  const unlock = !before.key && after.key;
  const key = moving.querySelector<HTMLElement>(".key");
  let frame = 0;
  let active = true;
  function start() {
    if (!active) return;
    source.dataset.pouring = target.dataset.pouring = "";
    moving.classList.add("flying");
    moving.style.transform = "none";
    const a = vessel(source,capacity(before,from),form);
    const b = vessel(target,capacity(before,to),form);
    const bounds = table.getBoundingClientRect();
    const origin = moving.getBoundingClientRect();
    const goal = b.node.getBoundingClientRect();
    const center = goal.left+b.center;
    const sign = center < bounds.left+bounds.width/2 ? -1 : 1;
    const px = a.center+sign*a.radius;
    const py = a.lip;
    const exit = goal.top+b.lip-a.height*.31;
    const lock = table.querySelector(".belt")?.getBoundingClientRect();
    moving.style.transformOrigin = px+"px "+py+"px";
    jet.style.left = center-bounds.left+"px";
    jet.style.backgroundColor = glassLiquidColor(paints[src.at(-1) as Shade]);
    const lift = 240, drain = 265+80*amount, travel = 105;
    const started = performance.now();
    function draw(now:number) {
      const t = (now-started)/(preview ? 1.45 : 1)-lift;
      const back = t-drain-travel;
      const reach = smooth(1+t/lift)-smooth(back/lift);
      const remaining = src.length-amount*smooth(t/drain);
      const received = dst.length+amount*smooth((t-travel)/drain);
      const tilt = sign*reach*a.tip(remaining);
      const dx = (center-origin.left-px)*reach;
      const dy = (exit-origin.top-py)*reach - Math.sin(Math.PI*reach)*a.height*.23 - 10*(1-smooth(1+t/lift));
      moving.style.transform = "translate("+dx+"px,"+dy+"px) rotate("+tilt+"rad)";
      a.paint(src,remaining,tilt);
      b.paint(after.cups[to]!,received);
      const head = clamp(t/travel), tail = clamp((t-drain)/travel);
      const distance = goal.top+b.surface(received)-exit;
      jet.style.top = exit-bounds.top+distance*tail**2+"px";
      jet.style.height = distance*(head**2-tail**2)+"px";
      jet.style.width = a.g.w*.107*Math.min(1,head*3,(1-tail)*3)+"px";
      jet.hidden = head<=tail;
      // The key sits midway through the original third layer until it drains.
      if (key) {
        const slide = unlock ? smooth((t/drain-.06)/.5) : 0;
        const x = sign*a.radius*(.32*reach+.68*slide);
        const slope = Math.tan(tilt);
        const y = a.g.top+a.g.surface(Math.min(2.5,remaining),slope)-x*slope;
        key.style.left = a.center+x+"px";
        key.style.top = Math.max(py,y*(1-slide)+py*slide)+"px";
        key.style.rotate = -tilt+"rad";
        key.hidden = slide>=1;
        if (slide>=1 && lock) {
          const fall = clamp((t-drain*.56)/travel);
          const fly = smooth((back+50)/320);
          const tx = center+(lock.left+lock.width/2-center)*fly;
          const ty = exit+distance*fall**2;
          token.hidden = false;
          token.style.left = tx-bounds.left+"px";
          token.style.top = ty+(lock.top+lock.height/2-ty)*fly-52*Math.sin(Math.PI*fly)-bounds.top+"px";
          token.style.rotate = (fly*270)+"deg";
        }
      }
      if (back>=lift) finish();
      else frame=requestAnimationFrame(draw);
    }
    draw(started);
  }
  const sets = [from,to].map(i=>getTestGlass(capacity(before,i)===2?"tea":form));
  if (!preview && matchMedia("(prefers-reduced-motion: reduce)").matches) frame=requestAnimationFrame(finish);
  else if (sets.every(image=>image.naturalWidth)) start();
  else void Promise.all(sets.map(image=>image.decode())).then(start,()=>{ if (active) finish(); });
  return () => {
    active=false;
    cancelAnimationFrame(frame);
    delete source.dataset.pouring;
    delete target.dataset.pouring;
    moving.classList.remove("flying");
    moving.style.removeProperty("transform");
    moving.style.removeProperty("transform-origin");
    jet.hidden=token.hidden=true;
    if (key) { key.hidden=false; key.removeAttribute("style"); }
  };
}
