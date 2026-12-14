// Run with node --experimental-strip-types generate-stages.mjs
import {writeFileSync} from "node:fs";
import {initial, solution, pour, served, won} from "../../lab/rules.ts";
import assert from "node:assert/strict";
let seed=1729;
const rand=n=>Math.floor((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296*n);
const alphabet="RGBYPOCK";
const seen=new Set(), stages=[];
const mix=["cccccccccc","sssscccccc","sssscccccc","sssscccccc","ssssccddcc","ssssccddcc","ssssdddcch","ssssdddcch","ssdddddhhh","dddddhhhhh"];
const main=["classic","hidden","fixed","cloth","ring","ice","order","key","lid","rush"];
const pool=["fixed","ring","ice","cloth","key","lid","order","hidden"];
// Normalize colors by first use. Only tied minimal prefixes need further branching.
function signature(cups, names=""){
  if (!cups.length) return "";
  const candidates=cups.map((cup,i)=>{
    let map=names, code="";
    for(const c of cup){
      if(!map.includes(c))map+=c;
      code+=map.indexOf(c);
    }
    return {i,map,code};
  }).sort((a,b)=>a.code.localeCompare(b.code));
  const first=candidates[0].code;
  return first+candidates.filter(x=>x.code===first)
    .map(x=>signature(cups.filter((_,i)=>i!==x.i),x.map)).sort()[0];
}
for(let level=1;level<=1200;level++){
  const k=(level-1)%100, decade=Math.floor(k/10), city=Math.floor((level-1)/100);
  const kind=mix[decade][k%10];
  const mode=kind==="c"?"classic":kind==="h"?(k%2?"gold":"rush"):
    kind==="s" && (!city || k%2===0)?main[decade]:pool[rand(city?8:Math.min(8,decade-2))];
  const n=level<=5?3:level<40?4:level<100?4+rand(2):level<300?4+rand(3):level<=400?5+rand(2):(level===1000 || level===1200)?8:5+rand(level<650?3:4);
  for(let tries=0;;tries++){
    assert.ok(tries<500,"level "+level+" "+mode);
    const pieces=[...alphabet.slice(0,n).repeat(4)];
    for(let i=pieces.length-1;i;i--){const j=rand(i+1);[pieces[i],pieces[j]]=[pieces[j],pieces[i]]}
    if(level===1) pieces.splice(0,12,..."RRRGGGGBBBBR");
    if(mode==="key"){
      const j=pieces.indexOf("B"); [pieces[2],pieces[j]]=[pieces[j],pieces[2]];
      if(pieces[3]==="B" || pieces[1]==="B")continue;
    }
    const cups=Array.from({length:n},(_,i)=>pieces.slice(i*4,i*4+4).join(""));
    if(cups.some(c=>new Set(c).size<2))continue;
    const id=signature(cups);
    if(seen.has(id))continue;
    const raw=cups.join(" ");
    if(mode==="hidden") cups.forEach((s,i)=>cups[i]=s.slice(0,3).toLowerCase()+s[3]);
    const b={...initial(mode),cups:[...cups,"",""],target:n};
    const route=solution(b,120);
    if(!route || route.length>(n>6?38:27) || (level<6 && route.length>level+4))continue;
    let state=b, sequence="";
    for(const [a,d] of route){
      state=pour(state,a,d); assert.notEqual(typeof state,"string");
      if(served(state,d))sequence+=state.cups[d][0];
    }
    assert.ok(won(state));
    if(mode==="order" && sequence[0]!=="R")continue;
    const order=mode==="order" || (kind==="d" && mode!=="hidden" && (city || decade>=6) && k%2===0) ? sequence.slice(0,Math.min(3,city+1)):"";
    const timed=mode==="rush" || (kind==="d" && (mode==="order" || !order));
    const path=route.map(([a,d])=>a+""+d).join("");
    stages.push({mode,kind,raw,order,timed,path});
    seen.add(id);
    break;
  }
}
writeFileSync(new URL("./stages.json",import.meta.url),"[\n"+stages.map(s=>JSON.stringify(s)).join(",\n")+"\n]\n");
console.log(seen.size,"unique solved layouts");
