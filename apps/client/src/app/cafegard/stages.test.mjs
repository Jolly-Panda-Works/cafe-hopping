import test from "node:test";
import assert from "node:assert/strict";
import { initial,pour,won } from "../../lab/rules.ts";
import stages from "./stages.json" with {type:"json"};
test("every published route solves its challenge and earns every order",()=>{
  assert.equal(stages.length,1200);
  const counts={};
  for(const s of stages){
    counts[s.kind]=(counts[s.kind]??0)+1;
    const cups=s.raw.split(" ").map(c=>s.mode==="hidden"?c.slice(0,3).toLowerCase()+c[3]:c);
    let b={...initial(s.mode),target:cups.length,cups:[...cups,"",""],order:s.order};
    for(let i=0;i<s.path.length;i+=2){
      b=pour(b,+s.path[i],+s.path[i+1]);
      assert.notEqual(typeof b,"string",s.raw);
    }
    assert.ok(won(b),s.raw);
    if(s.order)assert.equal(b.tip,true,s.raw);
  }
  assert.deepEqual(counts,{c:480,s:360,d:240,h:120});
});
