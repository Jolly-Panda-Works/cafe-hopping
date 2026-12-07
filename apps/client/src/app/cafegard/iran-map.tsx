import { useId, type CSSProperties } from "react";

import { iranCityPoints, iranOutline, surroundingLand } from "./iran-geography";
import { firstStage } from "./journey";

export function IranMap({ currentCity, currentLevel, city, label, lockedLabel, onChoose }: {
  currentCity: number;
  currentLevel: number;
  city: (index: number) => string;
  label: string;
  lockedLabel: string;
  onChoose: (index: number) => void;
}) {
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
      {iranCityPoints.map(([x, y], index) => {
        const locked = firstStage(index) > currentLevel;
        const name = city(index);
        return (
          <button key={index} type="button" className="cafe-map-pin"
            style={{ "--x": `${x}%`, "--y": `${y}%`, "--label-offset": index === 5 ? "1.5cqw" : "0px" } as CSSProperties}
            aria-label={locked ? `${name}، ${lockedLabel}` : name}
            aria-current={index === currentCity ? "location" : undefined}
            disabled={locked} onClick={() => onChoose(index)}>
            <img className="cafe-pin-art" alt="" draggable={false}
              src={index === currentCity ? "/assets/cafegard/scenes/map-pin-active.webp" : "/assets/cafegard/scenes/map-pin.webp"} />
            <span>{name}</span>
          </button>
        );
      })}
    </div>
  );
}
