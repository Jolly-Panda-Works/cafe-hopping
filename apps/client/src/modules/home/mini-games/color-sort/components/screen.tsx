import { ModulePage } from "@/shared/ui/organisms/module-page";

import { colorSortModule } from "../module";
import { ColorSortScene } from "./scene";
import "./color-sort.css";

export function ColorSortScreen({ level }: { level?: number }) {
  return (
    <ModulePage module={colorSortModule}>
      <ColorSortScene key={level} level={level} />
    </ModulePage>
  );
}
