import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

export function AccountRow({ to, icon, title, hint, tone = "default" }: { to: string; icon: ReactNode; title: string; hint: string; tone?: "default" | "admin" }) {
  return (
    <Link to={to} className="flex min-h-16 items-center gap-3 border-b border-border/70 px-3 py-2.5 last:border-b-0">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md border ${tone === "admin" ? "border-warning/40 bg-warning/10 text-warning" : "border-border bg-surface-2 text-primary"}`}>{icon}</span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{title}</span><span className="block text-[11px] leading-tight text-muted-foreground">{hint}</span></span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}
