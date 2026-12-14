import regular from "./table-regular.json";
import tall from "./table-tall.json";
export const layoutKey = (phone=false) => phone ? "cafe-table-v2-tall" : "cafe-table-v2-regular";
export const pieces = ["cup1","cup2","cup3","cup4","cup5","vase","ticket","sugar"] as const;
export type Piece = typeof pieces[number];
export type Placement = { x:number; y:number; size:number; layer:number };
export type Layout = Record<Piece,Placement>;

export function defaults(phone=false):Layout {
  return {...(phone ? tall : regular)};
}

export function parseLayout(text:string):Layout {
  const values = JSON.parse(text);
  const layout = defaults();
  for(const id of pieces) {
    if(id==="sugar" && !values[id]) continue;
    const {x,y,size,layer} = values[id];
    if(![x,y,size,layer].every(Number.isFinite) || Math.abs(x)>100 || Math.abs(y)>100 ||
        size<25 || size>200 || !Number.isInteger(layer) || layer<1 || layer>8) throw Error("Invalid placement");
    layout[id]={x,y,size,layer};
  }
  return layout;
}

export function loadLayout(phone=false):Layout {
  try {return parseLayout(localStorage.getItem(layoutKey(phone)) || "");}
  catch {return defaults(phone);}
}

export function placement({x,y,size,layer}:Placement) {
  return {translate:x+"cqw "+y+"cqw", scale:String(size/100), zIndex:layer};
}
