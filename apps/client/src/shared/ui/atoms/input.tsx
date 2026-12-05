import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input data-slot="input" className={cn("min-h-11 rounded-xl border border-border bg-card px-3 text-foreground", className)} {...props} />;
}
