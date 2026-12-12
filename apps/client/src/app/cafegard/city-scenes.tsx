import { useId } from "react";
import { cities } from "./journey";
import "./city-scenes.css";

const art = (name: string) => "/assets/cafegard/scenes/" + name + ".webp";
const decor = { room:"room", kitchen:"kitchen", host:"host", stool:"stool", curtain:"curtain",
  lamp:"lamp", cushion:"cushion", table:"table", tea:"tea", flowers:"flowers" };
type Decor = keyof typeof decor;
const paintings = cities.map(([, , id]) => ({
  view: art("view-" + id), medal: art("medal-" + id), mirror: art("view-" + id)
}));
export const cityAssets = [...new Set([...Object.values(decor).map(art), art("journey-header"), art("car"), art("celebration"),
  ...paintings.flatMap(p => Object.values(p))])];

export function LobbyInterior({ city, items = {}, tableHue = 0 }: {
  city: number; items?: Partial<Record<Decor, string>>; tableHue?: number;
}) {
  const part = (name: Decor) => <img className={"room-" + name} src={items[name] ?? art(decor[name])} alt=""
    style={name === "table" ? { filter: "hue-rotate(" + tableHue + "deg)" } : undefined} />;
  return <div className="room-layers" aria-hidden="true">
    {part("room")}
    <div className="room-window"><img src={paintings[city]!.view} alt="" /></div>
    {part("kitchen")}{part("host")}{part("stool")}{part("curtain")}{part("lamp")}
    {part("cushion")}{part("table")}{part("flowers")}{part("tea")}
    <svg className="room-steam" viewBox="0 0 100 160">
      {[30,50,70].map(x => <path key={x} d={`M${x} 160 q-22 -32 0 -62 t0 -64`} />)}
    </svg>
  </div>;
}

// Coordinates follow the two 887 x 1774 reference plates. Foreground hands, window rails
// and dashboard remain fixed when a city painting changes.
export function CityScene({ city, arrival }: { city: number; arrival: boolean }) {
  const id = useId().replace(/:/g, "");
  const { view, medal, mirror } = paintings[city]!;
  return <svg className="journey-art" viewBox="0 0 887 1774" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <clipPath id={id+"window"}>
        <path d="M32 517L33 385Q86 202 268 141V445Q197 451 195 517Z
          M288 134Q423 103 555 151V315Q449 314 388 394L356 478L318 478Q312 455 288 446Z
          M574 159Q651 205 683 350L665 353Q627 320 574 316Z
          M35 530H195L190 566L125 701L74 655L35 615Z"/>
      </clipPath>
      <clipPath id={id+"glass"}><path clipRule="evenodd" d="M0 364Q145 330 260 316L253 357
        Q154 358 134 372Q114 384 108 431Q104 462 146 463L239 463L246 477L244 510
        Q224 515 224 530Q190 556 222 578Q224 594 244 600L244 617L229 628L226 686
        L276 686L272 625L259 614L259 598Q282 593 283 578Q312 553 283 531
        Q279 512 258 509L258 477L271 466L271 461L390 457Q431 455 424 419
        Q419 365 387 362L282 357L296 308Q585 278 887 281V941L140 946Q87 909 0 884Z"/></clipPath>
      <clipPath id={id+"mirror"}><path d="M120 435Q122 380 155 378Q280 362 386 376Q406 377 412 429Q414 444 388 445L143 452Q120 451 120 435Z"/></clipPath>
      <clipPath id={id+"disk"}><path d="M172 645H450V909H351Q310 886 271 906H172Z"/></clipPath>
    </defs>
    <image href={art(arrival ? "car" : "celebration")} width="887" height="1774"/>
    {arrival ? <>
      <g clipPath={`url(#${id}glass)`}>
        <image href={view} y="160" width="887" height="887"/>
      </g>
      <g clipPath={`url(#${id}mirror)`}>
        <image href={mirror} x="-415" y="252" width="300" height="300" transform="scale(-1 1)" opacity=".74"/>
      </g>
    </> : <>
      <g clipPath={`url(#${id}window)`}><image href={view} x="-255" y={city === 0 ? 52 : -15} width="950" height="950"/>
      </g>
      <image href={medal} x="175" y="642" width="267" height="267" clipPath={`url(#${id}disk)`}/>
    </>}
  </svg>;
}
