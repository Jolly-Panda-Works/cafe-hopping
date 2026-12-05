"use client";

import { useEffect, useState } from "react";

export const baristaScene = "/assets/cafegard/tehran-barista.png";

export const reactionArt = {
  correct: "/assets/cafegard/face-approval.png",
  incorrect: "/assets/cafegard/face-oops.png",
  win: "/assets/cafegard/face-celebrate.png",
} as const;

export type Reaction = keyof typeof reactionArt;
type Cue = { kind: Reaction };

export function BaristaFace({ cue }: { cue: Cue | null }) {
  const [expired, setExpired] = useState<Cue | null>(null);

  useEffect(() => {
    if (!cue || cue.kind === "win") return;
    const timer = window.setTimeout(() => setExpired(cue), cue.kind === "incorrect" ? 850 : 1050);
    return () => window.clearTimeout(timer);
  }, [cue]);

  const showing = cue === expired ? undefined : cue?.kind;

  return (
    <div className="cafe-face-plane" data-reaction={showing} aria-hidden="true">
      {Object.entries(reactionArt).map(([reaction, image]) => (
        <img key={reaction} src={image} alt="" data-expression={reaction} className={showing === reaction ? "is-visible" : undefined} />
      ))}
    </div>
  );
}
