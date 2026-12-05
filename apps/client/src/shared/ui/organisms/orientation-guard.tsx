"use client";

import { useEffect, useSyncExternalStore } from "react";

// Portrait phone: touch or narrow. The UI is never rotated and the game never depends on orientation.lock().
const PORTRAIT_PHONE = "(orientation: portrait) and (pointer: coarse), (orientation: portrait) and (max-width: 600px)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(PORTRAIT_PHONE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const isPortraitPhone = () => window.matchMedia(PORTRAIT_PHONE).matches;

export function OrientationGuard({ appId }: { appId: string }) {
  const portrait = useSyncExternalStore(subscribe, isPortraitPhone, () => false);

  // The hint overlay keeps covered controls away from touch, keyboard and screen readers.
  useEffect(() => {
    const app = document.getElementById(appId);
    if (!app) return;
    app.inert = portrait;
    return () => {
      app.inert = false;
    };
  }, [appId, portrait]);

  return (
    <div
      className="orientation-guard"
      role="dialog"
      aria-modal="true"
      aria-labelledby="orientation-guard-title"
      hidden={!portrait}
    >
      <span aria-hidden="true" className="text-5xl">
        ⟳
      </span>
      <p id="orientation-guard-title" className="text-lg font-semibold">
        برای بازی، گوشی را افقی بگیرید
      </p>
    </div>
  );
}
