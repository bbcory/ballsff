import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Trash2 } from "lucide-react";

import { checkInsQuery } from "@/lib/league-queries";
import { clearCheckIns } from "@/lib/league.functions";
import { Button } from "@/components/ui/button";

/** Site-wide visit log. Owner only. */
export function CheckInsPanel() {
  const queryClient = useQueryClient();
  const { data: checkIns = [], isLoading } = useQuery(checkInsQuery);
  const clear = useServerFn(clearCheckIns);

  const uniqueVisitors = new Set(checkIns.map((c) => c.display_name.toLowerCase())).size;

  return (
    <section className="panel p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold uppercase tracking-tight">Check-ins</h2>
          <p className="text-xs text-muted-foreground">
            {isLoading
              ? "Loading…"
              : `${checkIns.length} visit${checkIns.length === 1 ? "" : "s"} · ${uniqueVisitors} people`}
          </p>
        </div>
        {checkIns.length > 0 && (
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              await clear({});
              await queryClient.invalidateQueries({ queryKey: ["check-ins"] });
            }}
          >
            <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Clear log
          </Button>
        )}
      </div>

      {!isLoading && checkIns.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nobody has checked in yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {checkIns.map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1 truncate font-semibold">{c.display_name || "—"}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                {c.team_name || "No team picked"}
              </span>
              <span className="num shrink-0 text-[11px] uppercase tracking-widest text-muted-foreground">
                {new Date(c.created_at).toLocaleString([], {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
