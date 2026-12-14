import { useLayoutEffect, useRef } from "react";

export function TicketLabel({city, stage}: {city:string; stage:string}) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    function fit() {
      for (const line of el.querySelectorAll<HTMLElement>("h2,p")) {
        line.style.fontSize = "";
        const width = line.scrollWidth;
        if (width > line.clientWidth && line.clientWidth) {
          const size = parseFloat(getComputedStyle(line).fontSize);
          line.style.fontSize = size * (line.clientWidth - 1) / width + "px";
        }
      }
    }
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    document.fonts.addEventListener("loadingdone", fit);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", fit);
    };
  }, [city, stage]);
  return <div ref={box}><h2>{city}</h2><p>{stage}</p></div>;
}
