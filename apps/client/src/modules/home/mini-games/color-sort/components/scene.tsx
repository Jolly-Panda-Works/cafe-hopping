"use client";

import { useEffect, useRef } from "react";

import { Button } from "@/shared/ui/atoms/button";
import { Dialog } from "@/shared/ui/atoms/dialog";

import { mountWaterSort } from "../engine/water-sort";

const glassCounts = [3, 4, 5, 6, 7, 8, 9, 10];

export function ColorSortScene({ level }: { level?: number }) {
  const root = useRef<HTMLDivElement>(null);
  const initialLevel = useRef(level);
  useEffect(() => {
    const scene = root.current;
    if (!scene) return;
    return mountWaterSort(scene, initialLevel.current);
  }, []);

  return (
    <div ref={root} className="color-sort-game">
      <WaterScene />
    </div>
  );
}

function WaterScene() {
  return (
    <section className="water-game" aria-label="کافه‌گردی">
      <header className="water-header">
        <Button id="water-restart" type="button">شروع دوباره</Button>
      </header>
      <div className="water-table">
        <div id="water-board" className="water-board" role="group" aria-label="لیوان‌های شربت">
          <canvas id="water-canvas" aria-hidden="true" />
          {glassCounts.map(count => (
            <div className="glass-layout" data-glass-count={count} key={count} hidden>
              {[Math.ceil(count / 2), Math.floor(count / 2)].map((length, row) => (
                <div className="water-row" key={row}>
                  {Array.from({ length }, (_, index) => (
                    <Button type="button" className="tube" key={index} />
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="water-foreground" aria-hidden="true" />
      <p id="water-stage-arrival" className="water-stage-arrival" aria-hidden="true" hidden />
      <p id="water-status" className="water-announcement" role="status">در حال بارگیری لیوان‌ها…</p>
      <Dialog id="water-result" className="water-result" aria-labelledby="water-result-title" aria-describedby="water-result-detail">
        <p id="water-result-stage" className="water-result-stage" />
        <span className="water-result-emblem" aria-hidden="true" />
        <h2 id="water-result-title" />
        <p id="water-result-detail" className="water-result-detail" />
        <div className="water-result-actions">
          <Button id="water-result-action" type="button" autoFocus>مرحلهٔ بعد</Button>
          <Button id="water-result-dismiss" type="button">دیدن بورد</Button>
        </div>
      </Dialog>
    </section>
  );
}
