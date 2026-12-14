// Paint inside the renderer’s clipped liquid band, beneath glass reflections.
const still = typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)");
export function lightOrder(ctx:CanvasRenderingContext2D, half:number, top:number, bottom:number) {
  const phase = still && still.matches ? .4 : performance.now()/1550 % 1;
  const pulse = .5-.5*Math.cos(phase*2*Math.PI);
  const height = bottom-top;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const light = ctx.createLinearGradient(0,top,0,bottom);
  light.addColorStop(0,"#ffb34e");
  light.addColorStop(.15,"#ff3305");
  light.addColorStop(.6,"#d50700");
  light.addColorStop(1,"#ff962d");
  ctx.globalAlpha = .26+.46*pulse;
  ctx.fillStyle = light;
  ctx.fillRect(-half,top-half,half*2,height+2*half);
  // A narrow travelling reflection, with no rectangular stroke or icon layer.
  const x = (phase*3-1.5)*half;
  const wave = ctx.createLinearGradient(x-half*.44,top,x+half*.44,top+height*.36);
  wave.addColorStop(0,"#ff970000");
  wave.addColorStop(.45,"#ffcf7e80");
  wave.addColorStop(.56,"#fffadcfa");
  wave.addColorStop(1,"#ff970000");
  ctx.fillStyle = wave;
  ctx.fillRect(-half,top-half,half*2,height+2*half);
  ctx.restore();
}
