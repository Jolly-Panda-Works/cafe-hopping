import test from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";
import { fileURLToPath } from "node:url";

// Bundle the web client's extensionless TS imports without writing build artifacts.
const {outputFiles} = buildSync({
  stdin:{contents:'export * from "./economy"; export * from "./journey";',resolveDir:fileURLToPath(new URL(".",import.meta.url))},
  bundle:true,platform:"node",format:"esm",write:false
});
const game=await import("data:text/javascript;base64,"+Buffer.from(outputFiles[0].contents).toString("base64"));
const {emptyProgress:start,winStage,winDaily,claimGift,grantBundle,creditAd}=game;
test("reward tiers, streaks and chapter milestones cannot be farmed by replay",()=>{
  assert.equal(game.totalStages,1200);
  assert.equal(start.coins,150);
  let p=winStage(start,1,2);
  assert.equal(p.coins,170);
  p=winStage(p,1,3);
  assert.equal(p.coins,180);
  assert.equal(winStage(p,1,3).coins,180);
  for(let i=2;i<=5;i++)p=winStage(p,i,3);
  assert.equal(p.coins,350);
  assert.equal(p.streak,0);
  assert.equal(game.stagesPerCity,60);
  assert.equal(game.cityIndex(60),0);
  assert.equal(game.cityIndex(61),1);
  assert.equal(game.cityIndex(1200),19);
  const gold=winStage(start,300,1);
  assert.equal(gold.coins,690);
  const par=winStage(gold,300,3);
  assert.equal(par.coins,720);
  assert.equal(winStage(par,300,3).coins,720);
  const order=winStage(start,61,3,15);
  assert.equal(order.coins,205);
  assert.equal(winStage(order,61,3,15).coins,205);
});
test("daily, video, starter and free aids have limits",()=>{
  let p=start;
  for(let i=1;i<=7;i++){const day="2026-12-0"+i;p=claimGift(p,day);assert.equal(claimGift(p,day),p)}
  assert.equal(p.hints,1);assert.equal(p.glasses,1);
  const reward=winDaily(start,"today");
  assert.equal(reward.coins,225);
  assert.equal(winDaily(reward,"today"),reward);
  assert.equal(game.unlockedStage(reward),1);
  const pack=grantBundle(start,"starter");
  assert.equal(pack.coins,650);assert.equal(grantBundle(pack,"starter"),pack);
  for(let i=0;i<6;i++)p=creditAd(p,"today");
  assert.equal(p.coins,150+20+30+50+75+150+5*40);
});
