import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  // `eyebrow` is intentionally unused now — one tight title line reads better on a phone.
  void eyebrow;
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <div className="min-w-0">
        <h1 className="truncate text-xl font-extrabold uppercase tracking-tight sm:text-2xl">{title}</h1>
        {description && (
          <p className="mt-0.5 line-clamp-1 max-w-2xl text-[12px] text-muted-foreground">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="panel flex flex-col items-center justify-center gap-0.5 px-5 py-7 text-center">
      <p className="text-sm font-semibold">{title}</p>
      {hint && <p className="text-[12px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
