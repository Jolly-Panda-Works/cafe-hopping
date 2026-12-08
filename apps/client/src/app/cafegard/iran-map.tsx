import { useId, type CSSProperties } from "react";

import { iranCityPoints, iranOutline, surroundingLand } from "./iran-geography";
export function IranMap({ destination, name, label }: { destination: number; name: string; label: string }) {
  const [x, y] = iranCityPoints[destination]!;
  const reliefClip = useId();
  const waterMask = useId();
  return (
    <div className="cafe-wall-map" role="group" aria-label={label}>
      <svg viewBox="0 0 1000 740" aria-hidden="true">
        <defs>
          <clipPath id={reliefClip}><path d={iranOutline} /></clipPath>
          <mask id={waterMask}>
            <rect width="1000" height="740" fill="white" />
            <path d={surroundingLand} fill="black" fillRule="evenodd" />
            <path d={iranOutline} fill="black" />
          </mask>
        </defs>
        <rect width="1000" height="740" fill="#175967" opacity=".92" mask={`url(#${waterMask})`} />
        <image href="/assets/cafegard/scenes/map-relief.webp" width="1000" height="740"
          preserveAspectRatio="xMidYMid slice" clipPath={`url(#${reliefClip})`} />
        <path d={iranOutline} className="cafe-iran-outline" />
      </svg>
      <div className="cafe-map-pin" style={{ "--x": `${x}%`, "--y": `${y}%` } as CSSProperties}>
        <img className="cafe-pin-art" alt="" draggable={false} src="/assets/cafegard/scenes/map-pin-active.webp" />
        <span>{name}</span>
      </div>
    </div>
  );
}
