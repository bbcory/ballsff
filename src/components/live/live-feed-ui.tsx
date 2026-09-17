import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function FeedSection({
  title,
  action,
  children,
  className,
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("border-t border-border/70 pt-2", className)}>
      <header className="mb-1.5 flex min-h-6 items-center justify-between gap-3 px-0.5">
        <h2 className="text-[12px] font-semibold uppercase text-foreground">{title}</h2>
        {action ? <div className="shrink-0 text-[11px] font-semibold text-primary">{action}</div> : null}
      </header>
      {children}
    </section>
  );
}

export function ViewAllLabel({ children = "View all" }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {children}
      <ChevronRight className="h-3 w-3" />
    </span>
  );
}

export function CompactEmpty({ children }: { children: ReactNode }) {
  return <p className="border-y border-border/60 py-3 text-[12px] text-muted-foreground">{children}</p>;
}