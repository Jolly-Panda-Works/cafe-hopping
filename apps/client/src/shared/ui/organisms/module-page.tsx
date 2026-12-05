import Link from "next/link";
import type { ReactNode } from "react";

import { parentPath, type ModuleInfo } from "@/shared/module-info";
import { Button } from "@/shared/ui/atoms/button";

interface ModulePageProps {
  module: ModuleInfo;
  /** Module-specific content (e.g. the garage screen). */
  children?: ReactNode;
}

export function ModulePage({ module, children }: ModulePageProps) {
  const back = parentPath(module.path);
  const subModules = module.children ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex shrink-0 items-center gap-3">
        {back && (
          <Button asChild variant="outline">
            <Link href={back}>
              <span aria-hidden="true">→</span>
              بازگشت
            </Link>
          </Button>
        )}
        <h1 className="text-2xl font-bold">{module.title}</h1>
      </div>

      {subModules.length > 0 && (
        <nav aria-label="زیرمجموعه‌ها" className="min-h-0 overflow-y-auto">
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">
            {subModules.map((child) => (
              <li key={child.path}>
                <Link
                  href={child.path}
                  className="flex min-h-16 items-center rounded-2xl border border-border bg-card px-4 text-base font-medium transition-colors hover:border-primary hover:bg-muted"
                >
                  {child.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {children ?? (subModules.length === 0 && <p className="text-muted-foreground">به‌زودی</p>)}
    </div>
  );
}
