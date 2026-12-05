import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select data-slot="select" className={cn("min-h-11 w-full rounded-xl border border-border bg-card px-3 text-foreground", className)} {...props} />;
}
