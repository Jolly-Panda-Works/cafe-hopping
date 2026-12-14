// Run from apps/client with node --experimental-strip-types --test src/lab/rules.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { initial, examples, modes, pour, lock, capacity, bonus, won, served, solution } from "./rules.ts";

function move(board, from, to) {
  const next = pour(board, from, to);
  assert.notEqual(typeof next, "string", String(next));
  return next;
}
for (const [mode] of modes) test(mode + " has a legal solution", () => {
  let board = initial(mode);
  const path = solution(board);
  assert.ok(path?.length);
  for (const [from,to] of path) {
    board = move(board,from,to);
    assert.deepEqual(board.cups.join("").toUpperCase().split("").sort().join(""), "BBBBGGGGRRRRYYYY");
    assert.ok(board.cups.every((c,i) => c.length <= capacity(board,i)));
  }
  assert.ok(won(board));
  if (mode === "gold") assert.equal(bonus(board),60);
  if (mode === "order") assert.equal(bonus(board),15);
});
test("hidden layers stay revealed after a matching refill", () => {
  const first = move(initial("hidden"),0,4);
  assert.equal(first.cups[0],"rrG");
  const second = move(first,4,0);
  assert.equal(second.cups[0],"rrGG");
  assert.equal(move(second,0,4).cups[0],"rR");
});
test("destination and transfer limits", () => {
  assert.equal(typeof pour(move(initial("fixed"),0,4),4,5),"string");
  assert.equal(typeof pour(initial("ring"),0,4),"string");
  assert.equal(move(initial("ring"),1,4).cups[4],"BB");
  assert.equal(move(initial("syrup"),3,4).cups[4],"R");
  const small = move(initial("small"),0,4);
  assert.equal(typeof pour(small,1,4),"string");
  const jug = {...initial("pitcher"),cups:["BB","RR","GG","","","Y"]};
  const full = move(move(move(jug,1,4),0,4),2,4);
  assert.equal(full.cups[4],"RRBBGG");
  assert.equal(typeof pour(full,5,4),"string");
  assert.equal(move(full,4,0).cups[0],"GG");
});
test("locks react only to the required action", () => {
  for (const id of ["cloth","ice","key","lid"]) {
    assert.equal(typeof pour(initial(id),2,4),"string");
    assert.equal(typeof pour(initial(id),1,2),"string");
  }
  const cloth = move(move(initial("cloth"),0,4),3,0);
  assert.ok(lock(cloth,2));
  assert.equal(lock(move(cloth,3,5),2),"");
  assert.equal(lock(move(move(initial("lid"),1,4),0,1),2),"");
  const key = move(initial("key"),0,4);
  assert.ok(lock(key,2));
  assert.equal(lock(move(key,0,5),2),"");
  const ice = move(move(initial("ice"),0,4),3,0);
  assert.ok(lock(ice,2));
  assert.equal(lock(move(ice,3,5),2),"");
  const chain = move(initial("chain"),0,4);
  assert.ok(lock(chain,0));
  assert.equal(lock(move(chain,3,5),0),"");
});
test("wrong first order forfeits only the tip", () => {
  const b = move(move(initial("order"),1,4),0,1);
  assert.equal(b.tip,false);
  assert.ok(solution(b));
});

test("guided examples unlock, tip and demonstrate the jug without trapping the player", () => {
  for (const [mode,{ steps }] of Object.entries(examples)) {
    const end = steps.reduce((state,[from,to])=>move(state,from,to), initial(mode));
    if (mode === "key") assert.ok(end.key);
    if (mode === "chain") assert.equal(end.chain,2);
    if (mode === "lid") assert.equal(lock(end,2),"");
    if (mode === "order") assert.equal(bonus(end),15);
    if (mode === "pitcher") assert.deepEqual(end.cups.slice(4),["Y","G"]);
    assert.ok(solution(end));
  }
});

test("blue stays movable until served in the target glass", () => {
  const board = { ...initial("ring"), cups:["RRRR","GGGG","","YYYY","","BBBB"] };
  assert.equal(won(board),false);
  assert.equal(served(board,5),false);
  assert.equal(won(move(board,5,4)),true);
  assert.equal(won(move(move(move(initial("ring"),1,4),2,5),2,4)),false);
});
