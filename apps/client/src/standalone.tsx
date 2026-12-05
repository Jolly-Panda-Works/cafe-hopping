import { createRoot } from "react-dom/client";

import { CafeGard } from "./app/cafegard/cafe-gard";
import { newWaterBoard, waterLevels } from "./modules/home/mini-games/color-sort/server/water-levels";

import "./app/fonts/face.css";
import "./app/globals.css";

const entry = document.getElementById("root");
if (!entry) throw new Error("Missing game root");

createRoot(entry).render(<CafeGard initialBoard={newWaterBoard(waterLevels[0]!)} />);
