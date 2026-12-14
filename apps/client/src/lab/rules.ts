// Lab only. Bottom to top. Lowercase layers are still concealed.
export const modes = [
  ["classic", "کلاسیک", "هر رنگ را در یک لیوان جمع کن. روی رنگ یکسان یا داخل لیوان خالی بریز."],
  ["hidden", "رنگ‌های پنهان", "هر لایه با رسیدن به سطح آشکار می‌شود و بعد از آن همیشه پیداست."],
  ["fixed", "لیوان چسبیده", "لیوان ۵ به میز چسبیده. فقط می‌توانی داخلش بریزی. آن را هم کامل کن."],
  ["cloth", "لیوان پارچه‌دار", "با سه انتقال موفق، پارچه از روی لیوان ۳ بالا می‌رود."],
  ["ice", "یخ‌زده", "لیوان ۳ بعد از سه انتقال موفق از یخ آزاد می‌شود."],
  ["ring", "لیوان رنگی", "برای برد، همهٔ رنگ‌ها را مرتب کن و شربت آبی را در لیوان ۵ کامل کن."],
  ["key", "کلید و قفل", "کلید در شربت آبیِ لیوان ۱ است. اول سبز و بعد آبی را بریز تا قفل ۳ باز شود."],
  ["small", "استکان کوچک", "استکان ۵ فقط دو واحد جا دارد. در پایان باید خالی باشد."],
  ["order", "سفارش مشتری", "مشتری اول شربت قرمز می‌خواهد. اگر قرمز زودتر از بقیه کامل شود، ۱۵ سکه انعام می‌گیری."],
  ["pitcher", "پارچ بزرگ", "پارچ ۵ جای موقت برای ۶ لایه است. رنگ‌های متفاوت هم می‌پذیرد. آخر بازی باید خالی باشد."],
  ["syrup", "شربت غلیظ", "شربت قرمز غلیظ است. هر بار فقط یک واحد قرمز منتقل می‌شود."],
  ["lid", "دربسته", "برای برداشتن درپوش ۳، لیوان ۲ را با چهار لایه از یک رنگ پر کن."],
  ["chain", "زنجیر دوتایی", "هر بار که از یکی بریزی، زنجیر روی همان لیوان می‌افتد. از هر دو یک بار بریز تا زنجیر بشکند."],
  ["gold", "مرحلهٔ طلایی", "در پنج حرکت یا کمتر همه را مرتب کن تا ۶۰ سکه بگیری. بازی بعد از پنج حرکت هم ادامه دارد."],
  ["rush", "ساعت شلوغی", "از اولین انتخاب ۴۵ ثانیه فرصت داری تا همهٔ سفارش‌ها را آماده کنی."],
] as const;
export type Mode = typeof modes[number][0];
export type Board = {
  target?: number; order?: string; delivered?: number; timed?: boolean; par?: number;
  mode: Mode; cups: string[]; moves: number; key: boolean; chain: number; tip: boolean | null;
};
export const orderColor = "R";
export const seconds = 45;
export const goldLimit = 5;
export const thawMoves = 3;
export function initial(mode: Mode): Board {
  const layouts: Partial<Record<Mode, string[]>> = {
    hidden: ["rrgG", "ggbB", "bbyY", "yyrR"],
    key: ["RRBG", "GGBB", "BGYY", "YYRR"],
    pitcher: ["RGBY", "BYRG", "YRGB", "GBYR"],
    classic: ["RGRG", "GBGB", "BYBY", "YRYR"],
    rush: ["RGRG", "GBGB", "BYBY", "YRYR"],
  };
  const cups = [...(layouts[mode] ?? ["RRGG", "GGBB", "BBYY", "YYRR"]), "", ""];
  return { mode, cups, moves: 0, key: false, chain: 0, tip: null };
}
export function capacity(b: Board, i: number) {
  return i === (b.target ?? 4) ? b.mode === "small" ? 2 : b.mode === "pitcher" ? 6 : 4 : 4;
}
export function served(b: Board, i: number) {
  if (b.mode === "ring" && i === (b.target ?? 4)) return b.cups[i] === "BBBB";
  if (b.mode === "ring" && b.cups[i] === "BBBB") return false;
  return capacity(b,i) === 4 && /^([RGBYPOCK])\1{3}$/.test(b.cups[i]!);
}
export function won(b: Board) {
  return b.cups.every((c,i) => !c || served(b,i)) &&
    (!(b.mode === "fixed" || b.mode === "ring") || served(b,b.target ?? 4)) &&
    b.cups.every((_,i) => !lock(b,i));
}
export function lock(b: Board, i: number): string {
  if (b.mode === "chain" && ((i === 3 && !b.chain) || (i === 0 && b.chain === 1))) return "زنجیر";
  if (i !== 2) return "";
  if (b.mode === "cloth" && b.moves < thawMoves) return "پارچه";
  if (b.mode === "ice" && b.moves < thawMoves) return "یخ";
  if (b.mode === "key" && !b.key) return "قفل";
  if (b.mode === "lid" && !served(b,1)) return "درپوش";
  return "";
}
export function blocked(b: Board, i: number) {
  if (lock(b,i)) return "این لیوان هنوز آزاد نشده.";
  if (served(b,i)) return "این نوشیدنی آماده است.";
  if (b.mode === "fixed" && i === (b.target ?? 4)) return "لیوان چسبیده را نمی‌شود بلند کرد.";
  return b.cups[i] ? "" : "اول یک لیوان پر یا نیمه‌پر انتخاب کن.";
}
export function pour(b: Board, from: number, to: number): Board | string {
  const stop = blocked(b,from);
  if (stop) return stop;
  if (from === to || lock(b,to)) return "این مقصد در دسترس نیست.";
  const src = b.cups[from]!, dst = b.cups[to]!, top = src.at(-1)!;
  const space = capacity(b,to) - dst.length;
  if (!space || served(b,to)) return "این لیوان پر است.";
  if (b.mode === "ring" && to === (b.target ?? 4) && top !== "B") return "این لیوان فقط شربت آبی می‌پذیرد.";
  const mixed = b.mode === "pitcher" && to === 4;
  if (!mixed && dst && dst.at(-1) !== top) return "رنگ سطح دو لیوان باید یکی باشد.";
  let amount = 1;
  if (b.mode !== "syrup" || top !== "R") {
    while (amount < space && src.at(-amount - 1) === top) amount++;
  }
  const cups = b.cups.slice();
  cups[from] = src.slice(0,-amount).replace(/.$/, c => c.toUpperCase());
  cups[to] = dst + top.repeat(amount);
  const next = { ...b, cups, moves: b.moves + 1 };
  if (b.mode === "key" && from === 0 && cups[0]!.length <= 2) next.key = true;
  if (b.mode === "chain" && from === [0,3][b.chain]) next.chain++;
  if ((b.mode === "order" || b.order) && b.tip === null && served(next,to)) {
    const order = b.order ?? orderColor;
    const index = b.delivered ?? 0;
    if (top !== order[index]) next.tip = false;
    else {
      next.delivered = index + 1;
      if (next.delivered === order.length) next.tip = true;
    }
  }
  return next;
}
export function bonus(b: Board) {
  if (b.tip) return 15;
  if (b.mode === "gold" && b.moves <= (b.par ?? goldLimit) && won(b)) return 60;
  return 0;
}
export type Move = [number, number];
export function choices(b: Board) {
  const results: [Move, Board][] = [];
  b.cups.forEach((_,i) => b.cups.forEach((_,j) => {
    const next = pour(b,i,j);
    if (typeof next !== "string") results.push([[i,j],next]);
  }));
  return results;
}

// Bound the search so an unsolvable attempt never locks up the playground.
export function solution(start: Board, limit = 6000): Move[] | undefined {
  const seen = new Set<string>();
  function search(b: Board, depth: number): Move[] | undefined {
    if (won(b)) return [];
    if (!depth || seen.size > limit) return;
    const id = [b.cups.join("|"), b.key, b.chain, Math.min(b.moves,thawMoves), b.tip].join("/");
    if (seen.has(id)) return;
    seen.add(id);
    const score = ([[i,j],next]: [Move,Board]) =>
      Number(served(next,j))*8 + Number(!!b.cups[j])*3 + Number(!next.cups[i])
      + Number(next.tip === true)*12 + Number(next.chain > b.chain || next.key !== b.key)*4;
    for (const [move,next] of choices(b).filter(([[i,j]])=>b.cups[j] || b.cups[i]!.length===4 || new Set(b.cups[i]).size>1 || j===b.target || b.mode==="lid" || b.mode==="ice" || b.mode==="cloth").sort((a,c) => score(c)-score(a))) {
      const rest = search(next,depth-1);
      if (rest) return [move,...rest];
    }
  }
  return search(start,40);
}

export const examples: Partial<Record<Mode, { steps: Move[]; captions:string[] }>> = {
  key: {
    steps:[[0,4],[0,5]],
    captions:["سبزِ روی کلید را از ۱ به ۵ بریز.", "آبی را از ۱ به ۶ بریز تا کلید به قفل برسد."],
  },
  chain: {
    steps:[[0,4],[3,5]],
    captions:["۴ بسته است. از ۱ به ۵ بریز تا نوبت ۴ شود.", "حالا ۱ بسته است. از ۴ به ۶ بریز تا زنجیر بشکند."],
  },
  order: {
    steps:[[0,4],[3,0]],
    captions:["اول سبز را از ۱ به ۵ منتقل کن.", "حالا قرمز را از ۴ به ۱ بریز تا انعام بگیری."],
  },
  lid: {
    steps:[[1,4],[0,1]],
    captions:["دو لایهٔ آبیِ لیوان ۲ را به ۵ بریز.", "دو لایهٔ سبزِ لیوان ۱ را به ۲ بریز تا ۳ باز شود."],
  },
  pitcher: {
    steps:[[0,4],[1,4],[4,5]],
    captions:["زرد را از ۱ به پارچ بریز.", "حالا سبز ۲ را روی زرد داخل پارچ بریز.", "از پارچ به ۶ بریز. فقط سبزِ رویی خارج می‌شود."],
  },
};
