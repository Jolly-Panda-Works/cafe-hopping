import type { ReactNode } from "react";

import { OrientationGuard } from "@/shared/ui/organisms/orientation-guard";

export default function GameLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div id="classic-game-frame" className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-gutter py-4">
        {children}
      </div>
      <OrientationGuard appId="classic-game-frame" />
    </>
  );
}
