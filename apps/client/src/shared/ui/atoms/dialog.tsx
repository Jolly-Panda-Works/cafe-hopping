import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";

/** Native dialog for managed modal focus, Escape and top-layer presentation. */
export function Dialog({ className, ...props }: ComponentProps<"dialog">) {
  return <dialog data-slot="dialog" className={cn("text-foreground", className)} {...props} />;
}
