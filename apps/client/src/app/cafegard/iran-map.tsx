import type { CSSProperties } from "react";

import { Icon } from "./interface";
import { iranCityPoints, iranOutline } from "./iran-geography";
import { firstStage } from "./journey";

export function IranMap({ currentCity, currentLevel, city, label, lockedLabel, onChoose }: {
  currentCity: number;
  currentLevel: number;
  city: (index: number) => string;
  label: string;
  lockedLabel: string;
  onChoose: (index: number) => void;
}) {
  return (
    <div className="cafe-wall-map" role="group" aria-label={label}>
      <svg viewBox="0 0 1000 740" aria-hidden="true">
        <path d={iranOutline} />
      </svg>
      {iranCityPoints.map(([x, y], index) => {
        const locked = firstStage(index) > currentLevel;
        const name = city(index);
        return (
          <button key={index} type="button" className="cafe-map-pin"
            style={{ "--x": `${x}%`, "--y": `${y}%` } as CSSProperties}
            aria-label={locked ? `${name}، ${lockedLabel}` : name}
            aria-current={index === currentCity ? "location" : undefined}
            disabled={locked} onClick={() => onChoose(index)}>
            <Icon name={locked ? "lock" : "map"} />
            <span>{name}</span>
          </button>
        );
      })}
    </div>
  );
}
