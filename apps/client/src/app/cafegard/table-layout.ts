export const layoutKey = "cafe-table-v1";
export const pieces = ["cup1","cup2","cup3","cup4","cup5","vase","ticket"] as const;
export type Piece = typeof pieces[number];
export type Placement = { x:number; y:number; size:number; layer:number };
export type Layout = Record<Piece,Placement>;

export function defaults():Layout {
  return Object.fromEntries(pieces.map((id,i)=>[id,{x:0,y:0,size:100,layer:i+1}])) as Layout;
}

export function parseLayout(text:string):Layout {
  const values = JSON.parse(text);
  const layout = defaults();
  for(const id of pieces) {
    const {x,y,size,layer} = values[id];
    if(![x,y,size,layer].every(Number.isFinite) || Math.abs(x)>100 || Math.abs(y)>100 ||
        size<25 || size>200 || !Number.isInteger(layer) || layer<1 || layer>7) throw Error("Invalid placement");
    layout[id]={x,y,size,layer};
  }
  return layout;
}

export function loadLayout():Layout {
  try {return parseLayout(localStorage.getItem(layoutKey) || "");}
  catch {return defaults();}
}

export function placement({x,y,size,layer}:Placement) {
  return {translate:x+"cqw "+y+"cqw", scale:String(size/100), zIndex:layer};
}
