import { DrinkDecor, RimFruit } from "./rim-fruit";
import { openPanel } from "./panel-motion";
import { useLayoutEffect, useRef, useState } from "react";
import { decor, tables, shopArt, type Cosmetic } from "./catalog";
import { adReward, adLimit, glassPrices, packs, remainingAds } from "./economy";
import type { ShopTab } from "./game-header";
import { glassSets, type GlassSet } from "./glass-test";
import type { Progress } from "./journey";
import type { CafeOffer } from "./services";
import "./shop.css";

const glassNames = ["Classic", "Tulip", "Cut crystal", "Fluted", "Octagonal", "Blue tile", "Rose", "Double wall", "Stemmed", "Hammered"];
const coin = shopArt("controls/coin");
type Item = {
  id: string; name: string; image: string; price: number; owned: boolean;
  glass?: GlassSet; cosmetic?: Cosmetic; pack?: number; offer?: CafeOffer; lock?: number;
};

type Props = {
  tab: ShopTab; fa: boolean; progress: Progress; glass: GlassSet;
  n: (value: number) => string; busy: boolean; notice: string; today: string;
  offers: CafeOffer[]; onAd: () => void; clearNotice: () => void;
  choose: (item: Item, pack?: CafeOffer) => void;
};

function ShopLock() {
  return <img className="shop-lock" src={shopArt("controls/lock")} alt="" />;
}

export function Shop({ tab, fa, progress, glass, n, busy, notice, today, offers, onAd, clearNotice, choose }: Props) {
  const shop = useRef<HTMLElement>(null);
  const money = tab === "coins";
  const active = tab === "tables" ? progress.equippedTable : tab === "decor" ? progress.equippedDecor : glass;
  const items: Item[] = money ? packs.map(amount => ({
    id: String(amount), name: n(amount) + (fa ? " سکه" : " coins"), price: amount, pack: amount,
    offer: offers.find(o => !o.bundle && o.coinAmount === amount), image: shopArt("pack-" + amount), owned: false
  })) : tab === "glasses" ? glassSets.map(([id, name], i) => ({
    id, name: fa ? name : glassNames[i]!, price: glassPrices[id], image: shopArt("empty-" + id),
    owned: progress.ownedGlassSets.includes(id), glass: id
  })) : (tab === "tables" ? tables : decor).map((cosmetic: Cosmetic) => {
    const [id, persian, english, price, level] = cosmetic;
    return { id, name: fa ? persian : english, price, cosmetic,
      image: id === "fruit" ? "/assets/cafegard/garnish/orange.webp" : shopArt(id),
      owned: [...progress.ownedDecor, ...progress.ownedTables].includes(id),
      lock: level && !progress.stars[level] ? level : undefined };
  });
  if(money) for(const offer of offers){
    if(offer.bundle && !progress.bundles.includes(offer.bundle))items.push({
      id:"bundle-"+offer.id,name:offer.title,image:"/assets/cafegard/scenes/bundle.webp",price:0,owned:false,offer
    });
  }
  const [mine, setMine] = useState(false);
  const [selection, select] = useState<string>(money ? String(packs[1]) : active);
  const swipe = useRef(0);
  const list = mine ? items.filter(x => x.owned) : items;
  const selected = list.find(x => x.id === selection) ?? list[0]!;
  const page = Math.floor(list.indexOf(selected) / 8);
  const pages = Math.ceil(list.length / 8);
  useLayoutEffect(() => {
    const grid = shop.current?.querySelector(".shop-grid");
    const animation = grid && openPanel(grid, .4, 35);
    return () => animation?.cancel();
  }, [page, mine]);

  useLayoutEffect(() => {
    const elements = shop.current?.querySelectorAll(".sample-cup, .pack-preview, .table-sample, h2, .shop-action, .shop-filter, .shop-ad");
    const animations = Array.from(elements ?? [], (node, i) => openPanel(node, .55, i * 15));
    return () => animations.forEach(animation => animation?.cancel());
  }, [tab]);

  const pack = selected.offer;
  const equipped = !money && selected.id === active;
  const left = remainingAds(progress, today);
  function show(id: string) { clearNotice(); select(id); }
  function turn(index: number) {
    const next = list[index * 8];
    if (next) show(next.id);
  }
  const status = (item: Item) => item.id === active ? (fa ? "فعال" : "Active")
    : item.owned ? (fa ? "دارایی من" : "Owned")
    : item.lock ? (fa ? "تکمیل مرحله " : "Finish level ") + n(item.lock)
    : n(item.price) + (fa ? " سکه" : " coins");

  return <section ref={shop} className="boutique" data-tab={tab} aria-label={fa ? "فروشگاه" : "Shop"}>
    <div className="display-shelf">
      {money ? <img className="pack-preview" alt="" src={selected.image} /> :
        tab === "tables" ? <img alt="" className="table-sample" src={shopArt("table-" + selected.id)} /> :
        <div className="sample-cup" data-glass-set={glass}>
          <img className="drink-art" alt="" src={shopArt("drink-" + (selected.glass ?? glass))} />
          {tab === "decor" && (selected.id === "fruit" ? <RimFruit src={selected.image} preview={glass} /> : (
            <DrinkDecor src={selected.image} preview={glass} />
          ))}
        </div>}
    </div>
    <h2 aria-live="polite">{selected.name}</h2>
    <button className="shop-action" data-equipped={equipped} disabled={busy || equipped || !!selected.lock}
      onClick={() => choose(selected, pack)}>
      {equipped ? <><img className="shop-tick" src={shopArt("controls/tick")} alt="" />{status(selected)}</> :
        selected.lock ? <><ShopLock />{status(selected)}</> :
        selected.owned ? (fa ? "انتخاب" : "Equip") :
        money ? (pack ? <bdi>{pack.formattedPrice}</bdi> : (fa ? "خرید" : "Buy")) :
        <>{fa ? "خرید" : "Buy"} {n(selected.price)} <img src={coin} alt="" /></>}
    </button>
    <div className="shop-filter">
      {money ? <span role="status">{notice || <>{fa ? "باقی‌مانده امروز" : "Left today"} <bdi dir="ltr">{n(left)}/{n(adLimit)}</bdi></>}</span> : [false,true].map(value =>
        <button key={String(value)} aria-pressed={mine === value}
          onClick={() => { setMine(value); show(selected.owned ? selected.id : active); }}>
          {value ? (fa ? "دارایی‌های من" : "My items") : (fa ? "همه" : "All")}
        </button>)}
    </div>
    <div className="shop-grid" data-bundles={money && list.length>4} dir="ltr"
      onTouchStart={e => { swipe.current = e.touches[0]!.clientX; }}
      onTouchEnd={e => {
        const dx = swipe.current - e.changedTouches[0]!.clientX;
        if (Math.abs(dx) > 40) {
          if (e.cancelable) e.preventDefault();
          turn(page + Math.sign(dx));
        }
      }}>
      {list.slice(page*8, page*8+8).map(item =>
        <button key={item.id} aria-pressed={item === selected} disabled={busy}
          aria-label={money ? [item.name, item.offer?.formattedPrice].filter(Boolean).join(", ") : item.name + ", " + status(item)} onClick={() => show(item.id)}>
          <img className="shop-thumb" src={item.image} alt="" />
          {item.offer && <bdi className="shop-cash-price">{item.offer.formattedPrice}</bdi>}
          {item.owned ? <img className="shop-check" src={shopArt(item.id === active ? "controls/equipped" : "controls/owned")} alt="" /> :
            <span className="shop-price">{item.offer?.bundle ? item.name : item.lock ? <ShopLock /> : <>{n(item.price)}<img src={coin} alt="" /></>}</span>}
        </button>)}
    </div>
    {money ? <button className="shop-ad" disabled={busy || !left} onClick={onAd}>
      <img className="ad-play" src={shopArt("controls/play")} alt="" /><span>{fa ? "تماشای ویدیو" : "Watch video"}</span>
      <bdi><img src={coin} alt="" /><span dir={fa ? "rtl" : "ltr"}>{n(adReward)} {fa ? "سکه" : "coins"}</span></bdi>
    </button> : pages > 1 && <div className="shop-pages" dir="ltr">
      {Array.from({ length: pages }, (_, i) =>
        <button key={i} aria-label={(fa ? "صفحه " : "Page ") + n(i+1)} aria-pressed={page === i} onClick={() => turn(i)} />)}
    </div>}
  </section>;
}
