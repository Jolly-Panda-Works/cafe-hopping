import { createRoot } from "react-dom/client";

import { CafeGard } from "./app/cafegard/cafe-gard";
import { cafeMessages, type CafeLanguage } from "./app/cafegard/messages";
import { newWaterBoard, waterLevels } from "./modules/home/mini-games/color-sort/server/water-levels";

import "./app/fonts/face.css";
import "./app/globals.css";

const entry = document.getElementById("root");
if (!entry) throw new Error("Missing game root");

const root = createRoot(entry);

async function loadLanguage(): Promise<CafeLanguage> {
  try {
    const response = await fetch("./cafe-edition.json");
    const edition: { language?: string } = await response.json();
    return edition.language === "en" ? "en" : "fa";
  } catch {
    return "fa";
  }
}

void loadLanguage().then(language => {
  document.documentElement.lang = language;
  document.documentElement.dir = language === "fa" ? "rtl" : "ltr";
  document.title = cafeMessages[language].title;
  root.render(<CafeGard initialBoard={newWaterBoard(waterLevels[0]!)} language={language} />);
});
