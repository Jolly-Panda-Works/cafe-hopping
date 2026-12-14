// Run with node --experimental-strip-types generate-stages.mjs
import {writeFileSync} from "node:fs";
import {initial, solution, pour, served, won} from "../../lab/rules.ts";
import assert from "node:assert/strict";
let seed=1729;
const rand=n=>Math.floor((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296*n);
const alphabet="RGBYPO";
const seen=new Set(), stages=[];
const mix=["cccccccccc","sssscccccc","sssscccccc","sssscccccc","ssssccddcc","ssssccddcc","ssssdddcch","ssssdddcch","ssdddddhhh","dddddhhhhh"];
const main=["classic","hidden","fixed","cloth","ring","ice","order","key","lid","rush"];
const pool=["fixed","ring","ice","cloth","key","lid","order","hidden"];
const permutations=[[""]];
for(let i=1;i<=6;i++) permutations.push(permutations[i-1].flatMap(p=>Array.from({length:i},(_,j)=>p.slice(0,j)+alphabet[i-1]+p.slice(j))));
// Renaming every color then sorting glasses makes the signature invariant to both permutations.
function signature(cups,n){
  const indices=cups.map(s=>[...s].map(c=>alphabet.indexOf(c)));
  let best;
  for(const p of permutations[n]){
    const id=indices.map(([a,b,c,d])=>p[a]+p[b]+p[c]+p[d]).sort().join("");
    if(!best || best>id) best=id;
  }
  return best;
}
for(let level=1;level<=1000;level++){
  const k=(level-1)%100, decade=Math.floor(k/10), city=Math.floor((level-1)/100);
  const kind=mix[decade][k%10];
  const mode=kind==="c"?"classic":kind==="h"?(k%2?"gold":"rush"):
    kind==="s" && (!city || k%2===0)?main[decade]:pool[rand(city?8:Math.min(8,decade-2))];
  const n=level<=5?3:level<40?4:level<100?4+rand(2):level<300?4+rand(3):5+rand(2);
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
    const id=signature(cups,n);
    if(seen.has(id))continue;
    const raw=cups.join(" ");
    if(mode==="hidden") cups.forEach((s,i)=>cups[i]=s.slice(0,3).toLowerCase()+s[3]);
    const b={...initial(mode),cups:[...cups,"",""],target:n};
    const route=solution(b,120);
    if(!route || route.length>27 || (level<6 && route.length>level+4))continue;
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
