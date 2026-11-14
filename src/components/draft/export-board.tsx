/**
 * Export the league's draft board (same order as live picks and autopick) as
 * a CSV file or a plain-text list. Lives in the draft room header.
 */
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, FileDown, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { exportDraftBoard } from "@/lib/board-export.functions";
import {
  EXPORT_SIZES,
  boardToCsv,
  boardToText,
  defaultExportSize,
  exportFileName,
  type ExportBoardRow,
} from "@/lib/board-export";

interface Props {
  leagueId: string;
  leagueName: string;
  boardLabel: string;
  teamCount: number;
  rounds: number;
  /** Picks made so far in this draft, so the export can say who took whom. */
  picks: { playerId: string | null; teamId: string | null }[];
  teams: { id: string; name: string }[];
}

type Built = { rows: ExportBoardRow[]; size: number };

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Some in-app web views block the clipboard API; fall back to a hidden text box.
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function ExportBoardButton(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Export draft board"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"
      >
        <FileDown className="h-4 w-4" />
      </button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="bg-background">
          {open && <ExportBoardSheet {...props} />}
        </DrawerContent>
      </Drawer>
    </>
  );
}

function ExportBoardSheet({ leagueId, leagueName, boardLabel, teamCount, rounds, picks, teams }: Props) {
  const exportFn = useServerFn(exportDraftBoard);
  const [size, setSize] = useState(() => defaultExportSize(teamCount, rounds));
  const [built, setBuilt] = useState<Built | null>(null);
  const [busy, setBusy] = useState<null | "share" | "download" | "copy">(null);
  const [copied, setCopied] = useState(false);
  const totalPicks = teamCount * rounds;

  const load = async (): Promise<ExportBoardRow[]> => {
    if (built && built.size === size) return built.rows;
    const res = await exportFn({ data: { leagueId, limit: size } });
    const teamName = new Map(teams.map((t) => [t.id, t.name]));
    const takenBy = new Map<string, string>();
    for (const p of picks) if (p.playerId && p.teamId) takenBy.set(p.playerId, teamName.get(p.teamId) ?? "a team");
    const rows = res.rows.map((r, i) => ({ ...r, draftedBy: takenBy.get(res.ids[i] ?? "") ?? null }));
    setBuilt({ rows, size });
    return rows;
  };

  const meta = () => ({ leagueName, boardLabel, exportedAt: new Date().toISOString() });

  const run = async (kind: "share" | "download" | "copy") => {
    setBusy(kind);
    try {
      const rows = await load();
      if (!rows.length) { toast.error("The board is empty right now. Try again in a minute."); return; }
      if (kind === "copy") {
        if (await copyText(boardToText(rows, meta()))) {
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
          toast.success(`Copied ${rows.length} players — paste it anywhere`);
        } else {
          toast.error("Couldn't copy on this device. Use Share file instead.");
        }
        return;
      }
      const m = meta();
      const file = new File([boardToCsv(rows)], exportFileName(leagueName, m.exportedAt), { type: "text/csv" });
      if (kind === "share") {
        const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
        if (nav.share && nav.canShare?.({ files: [file] })) {
          try {
            await nav.share({ files: [file], title: `${leagueName} draft board` });
            return;
          } catch (e) {
            if (e instanceof Error && e.name === "AbortError") return;
          }
        }
        toast("Sharing files isn't supported here — downloading instead.");
      }
      downloadFile(file);
      toast.success(`Saved ${file.name}`);
    } catch (e) {
      toast.error((e as Error).message || "Couldn't build the board. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const preview = built && built.size === size ? built.rows.slice(0, 5) : null;

  return (
    <div className="mx-auto w-full max-w-md px-4 pb-[calc(var(--safe-bottom)+1rem)] pt-1">
      <DrawerHeader className="px-0 pt-1 text-left">
        <DrawerTitle className="text-base font-bold">Export draft board</DrawerTitle>
        <p className="text-xs text-muted-foreground">
          {boardLabel}. This is the exact order the draft room and autopick use for your league.
        </p>
      </DrawerHeader>

      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">How many players</p>
      <div className="grid grid-cols-4 gap-1.5">
        {EXPORT_SIZES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSize(s)}
            className={`num h-10 rounded-lg border text-sm font-bold ${s === size ? "border-primary bg-primary/10 text-primary" : "border-border bg-surface-2 text-muted-foreground"}`}
          >
            Top {s}
          </button>
        ))}
      </div>
      {totalPicks > 0 && (
        <p className="mt-1.5 text-[11px] text-muted-foreground">
          Your draft has {totalPicks} picks ({teamCount} teams × {rounds} rounds){size < totalPicks ? " — pick a bigger list to cover every pick." : "."}
        </p>
      )}

      <div className="mt-4 grid gap-2">
        <button
          type="button"
          disabled={!!busy}
          onClick={() => void run("share")}
          className="flex h-12 items-center justify-center gap-2 rounded-lg bg-primary text-sm font-bold text-primary-foreground disabled:opacity-60"
        >
          <Share2 className="h-4 w-4" /> {busy === "share" ? "Building…" : "Share CSV file"}
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!!busy}
            onClick={() => void run("copy")}
            className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface-2 text-sm font-semibold disabled:opacity-60"
          >
            {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
            {busy === "copy" ? "Building…" : copied ? "Copied" : "Copy as text"}
          </button>
          <button
            type="button"
            disabled={!!busy}
            onClick={() => void run("download")}
            className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface-2 text-sm font-semibold disabled:opacity-60"
          >
            <FileDown className="h-4 w-4" /> {busy === "download" ? "Building…" : "Download"}
          </button>
        </div>
      </div>

      <ul className="mt-4 space-y-1 text-[11px] text-muted-foreground">
        <li><span className="font-semibold text-foreground">Share CSV file</span> — send the spreadsheet to Messages, Files, email or another app.</li>
        <li><span className="font-semibold text-foreground">Copy as text</span> — a numbered list you can paste into a chat or notes.</li>
        <li>Includes rank, position rank, team, age, bye, tier, dynasty value, projection, injury and who drafted each player so far.</li>
      </ul>

      {preview && (
        <div className="mt-4 rounded-lg border border-border bg-surface-2 p-2.5">
          <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Top of your board</p>
          {preview.map((r) => (
            <p key={r.rank} className="num truncate text-xs">
              <span className="text-muted-foreground">{r.rank}.</span> {r.name} <span className="text-muted-foreground">· {r.position} · {r.nflTeam || "FA"}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
