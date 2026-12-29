/**
 * Rebuild — Staff: your coaches, the schemes they run, and the playbook.
 * Hiring, firing, scheme changes and custom playbooks happen in the offseason.
 */
import { useMemo, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { askConfirm } from "@/components/confirm-host";
import { DEF_AREAS, DEF_FOCUS, DEF_LABEL, DEF_NOTE, DEFENSE_POS, fitLabel, fitOf, OFF_AREAS, OFF_FOCUS, OFF_LABEL, OFF_NOTE, OFFENSE_POS, AREA_MAX, AREA_MIN, type DefScheme, type OffScheme } from "@/lib/rebuild/schemes";
import { depthOf, rosterOf, type RebuildSave } from "@/lib/rebuild/season";
import {
  coachById,
  fireCoach,
  hcCallsSide,
  hireCoach,
  rankSchemes,
  ROLE_LABEL,
  setBook,
  setScheme,
  staffChangesOpen,
  staffOf,
  STRENGTH_LABEL,
  STRENGTH_NOTE,
  willJoin,
  type Coach,
  type CoachRole,
} from "@/lib/rebuild/staff";
import type { Player, Pos } from "@/lib/rebuild/types";
import { GradeBar, Ovr, Panel, Segmented, Sheet, recordText } from "./kit";

type Update = (fn: (s: RebuildSave) => void) => void;

export function StaffView({ save, update, openPlayer }: { save: RebuildSave; update: Update; openPlayer: (id: string) => void }) {
  const [side, setSide] = useState<"off" | "def">("off");
  const [hiring, setHiring] = useState<CoachRole | null>(null);
  const [schemePick, setSchemePick] = useState(false);
  const { s, hc, oc, dc } = staffOf(save, save.team);
  const open = staffChangesOpen(save);
  if (!s) return <Panel>Staff arrives with this save's next update.</Panel>;

  const fire = async (role: CoachRole, c: Coach) => {
    const ok = await askConfirm({ title: `Fire ${c.n}?`, description: role === "HC" ? "The job opens. If he also calls plays, that job opens too. Hire from the coaches looking for work." : "The job opens. A new coordinator brings his own scheme and playbook, and your players start a few points behind on it.", confirmLabel: "Fire him", destructive: true });
    if (!ok) return;
    update((x) => {
      const r = fireCoach(x, role);
      if (!r.ok) toast.error(r.why);
    });
  };

  return (
    <div className="space-y-3">
      {!open && <p className="ps-paper bg-surface-2 px-3 py-2 text-xs text-muted-foreground">Coaching, scheme and playbook changes open in the offseason (and before Week 1).</p>}
      <Panel title="Coaching staff">
        <div className="space-y-2">
          {(["HC", "OC", "DC"] as const).map((role) => {
            const c = role === "HC" ? hc : role === "OC" ? oc : dc;
            const same = role !== "HC" && c && c.id === hc?.id;
            return (
              <CoachCard
                key={role}
                save={save}
                role={role}
                c={c}
                note={same ? `The head coach calls the ${role === "OC" ? "offense" : "defense"} himself.` : undefined}
                onFire={open && c && !same ? () => void fire(role, c) : undefined}
                onHire={open && !c ? () => setHiring(role) : undefined}
                onHcCalls={
                  open && !c && role !== "HC" && hc
                    ? () =>
                        update((x) => {
                          const r = hcCallsSide(x, role === "OC" ? "off" : "def");
                          if (!r.ok) toast.error(r.why);
                        })
                    : undefined
                }
              />
            );
          })}
        </div>
      </Panel>

      <Segmented
        value={side}
        onChange={setSide}
        options={[
          { v: "off", label: "Offense" },
          { v: "def", label: "Defense" },
        ]}
      />
      <SchemePanel save={save} side={side} onChange={open ? () => setSchemePick(true) : undefined} openPlayer={openPlayer} />
      <PlaybookPanel save={save} side={side} update={update} editable={open} />

      {hiring && <HireSheet save={save} role={hiring} update={update} onClose={() => setHiring(null)} />}
      {schemePick && <SchemeSheet save={save} side={side} update={update} onClose={() => setSchemePick(false)} />}
    </div>
  );
}

function CoachCard({ save, role, c, note, onFire, onHire, onHcCalls }: { save: RebuildSave; role: CoachRole; c: Coach | undefined; note?: string | undefined; onFire?: (() => void) | undefined; onHire?: (() => void) | undefined; onHcCalls?: (() => void) | undefined }) {
  if (!c)
    return (
      <div className="ps-paper border border-dashed border-border p-3">
        <div className="text-xs font-semibold text-muted-foreground">{ROLE_LABEL[role]}</div>
        <div className="mt-1 text-sm">Open job</div>
        <div className="mt-2 flex gap-2">
          {onHire && (
            <button type="button" onClick={onHire} className="h-9 flex-1 bg-foreground text-sm font-semibold text-background">
              Hire
            </button>
          )}
          {onHcCalls && (
            <button type="button" onClick={onHcCalls} className="ps-small h-9 flex-1 border border-border bg-surface-2 text-sm font-semibold">
              Head coach calls it
            </button>
          )}
        </div>
        {!onHire && <p className="mt-1 text-xs text-muted-foreground">An open job is filled with the best coach left when the season starts.</p>}
      </div>
    );
  const years = save.season - c.y + (save.off && save.week > 0 ? 1 : 0);
  return (
    <div className="ps-paper bg-surface-2 p-3">
      <div className="flex items-start gap-3">
        <Ovr v={c.ovr} />
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold text-muted-foreground">{ROLE_LABEL[role]}</div>
          <div className="truncate font-semibold">{c.n}</div>
          <div className="text-xs text-muted-foreground">
            Age {c.age} · {years <= 0 ? "First season" : `Year ${years + 1}`}
            {c.real ? " · Real coach" : c.ex ? " · Former player" : ""}
          </div>
        </div>
        {onFire && (
          <button type="button" onClick={onFire} className="ps-small border border-border px-2.5 py-1 text-xs font-semibold text-destructive">
            Fire
          </button>
        )}
      </div>
      {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {c.str.map((k) => (
          <span key={k} title={STRENGTH_NOTE[k]} className="ps-flag border border-primary/60 px-1.5 py-px text-[11px] font-semibold text-primary">
            {STRENGTH_LABEL[k]}
          </span>
        ))}
        {role === "HC" && (
          <span className="ps-flag border border-border px-1.5 py-px text-[11px] font-semibold text-muted-foreground">
            {c.aggr >= 0.35 ? "Aggressive on 4th down" : c.aggr <= -0.35 ? "Cautious on 4th down" : "Normal on 4th down"}
          </span>
        )}
      </div>
      <div className="mt-2 text-xs text-muted-foreground">
        {c.str.map((k) => STRENGTH_NOTE[k]).join(" ")}
        {role === "HC" && c.rec.w + c.rec.l > 0 ? ` Record in this league: ${recordText(c.rec.w, c.rec.l, 0)}${c.rec.po ? `, ${c.rec.po} playoff trips` : ""}${c.rec.sb ? `, ${c.rec.sb} title${c.rec.sb > 1 ? "s" : ""}` : ""}.` : ""}
      </div>
    </div>
  );
}

/** Starters on one side of the ball, with their fit. */
function startersFit(save: RebuildSave, side: "off" | "def", scheme: OffScheme | DefScheme): { p: Player; f: number }[] {
  const d = depthOf(save, save.team);
  const roster = new Map(rosterOf(save, save.team).map((p) => [p.id, p]));
  const n: Partial<Record<Pos, number>> = side === "off" ? { QB: 1, RB: 1, WR: 3, TE: 1, OT: 2, IOL: 3 } : { EDGE: 2, IDL: 2, LB: 2, CB: 3, S: 2 };
  const out: { p: Player; f: number }[] = [];
  for (const [pos, k] of Object.entries(n) as [Pos, number][]) {
    for (const id of (d[pos] ?? []).slice(0, k)) {
      const p = roster.get(id);
      if (p) out.push({ p, f: fitOf(p, scheme, side) });
    }
  }
  return out;
}

function SchemePanel({ save, side, onChange, openPlayer }: { save: RebuildSave; side: "off" | "def"; onChange?: (() => void) | undefined; openPlayer: (id: string) => void }) {
  const s = save.staff[save.team]!;
  const scheme = side === "off" ? s.off : s.def;
  const list = startersFit(save, side, scheme);
  const great = list.filter((x) => x.f >= 3).length;
  const good = list.filter((x) => x.f === 1).length;
  const poor = list.filter((x) => x.f <= -2);
  const total = list.reduce((a, b) => a + b.f, 0);
  return (
    <Panel
      title={`${side === "off" ? "Offensive" : "Defensive"} scheme`}
      action={
        onChange ? (
          <button type="button" onClick={onChange} className="text-xs font-semibold text-primary">
            Change
          </button>
        ) : undefined
      }
    >
      <div className="ps-paper ps-pad">
        <div className="font-display text-lg">{side === "off" ? OFF_LABEL[s.off] : DEF_LABEL[s.def]}</div>
        <p className="text-sm text-muted-foreground">{side === "off" ? OFF_NOTE[s.off] : DEF_NOTE[s.def]}</p>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <Count label="Great fits" v={great} />
          <Count label="Good fits" v={good} />
          <Count label="Poor fits" v={poor.length} bad={poor.length > 0} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Starters' total fit: {total >= 0 ? "+" : ""}
          {total}. Fit adds to what a player does on the field (great +3 … poor −2), on top of his ratings.
        </p>
        {poor.length > 0 && (
          <div className="mt-2 space-y-1">
            {poor.map(({ p }) => (
              <button key={p.id} type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-center gap-2 bg-surface-2 px-2 py-1.5 text-left text-sm">
                <Ovr v={p.ovr} size="sm" />
                <span className="min-w-0 flex-1 truncate">
                  {p.n} <span className="text-muted-foreground">· {p.p} · {p.arch}</span>
                </span>
                <span className="text-xs font-semibold text-destructive">{fitLabel(-2)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
}

function Count({ label, v, bad }: { label: string; v: number; bad?: boolean }) {
  return (
    <div className="bg-surface-2 p-2">
      <div className={`font-display text-xl tabular-nums ${bad ? "text-destructive" : ""}`}>{v}</div>
      <div className="text-[10px] font-semibold text-muted-foreground">{label}</div>
    </div>
  );
}

function PlaybookPanel({ save, side, update, editable }: { save: RebuildSave; side: "off" | "def"; update: Update; editable: boolean }) {
  const s = save.staff[save.team]!;
  const book = side === "off" ? s.book.off : s.book.def;
  const labels = side === "off" ? OFF_AREAS : DEF_AREAS;
  const focus = side === "off" ? OFF_FOCUS[s.off] : DEF_FOCUS[s.def];
  const [draft, setDraft] = useState<number[] | null>(null);
  const cur = draft ?? book;
  const budget = book.reduce((a, b) => a + b, 0) - cur.reduce((a, b) => a + b, 0);
  const league = useMemo(() => {
    const all = save.staff.map((x) => (side === "off" ? x.book.off : x.book.def));
    return labels.map((_, i) => all.map((b) => b[i] ?? 75).sort((a, b) => b - a));
  }, [save.staff, side, labels]);
  const rankOf = (i: number, v: number) => (league[i]?.findIndex((x) => x <= v) ?? 0) + 1;
  const nudge = (i: number, d: number) => {
    const next = [...cur];
    const v = (next[i] ?? 75) + d;
    if (v < AREA_MIN || v > AREA_MAX) return;
    if (d > 0 && budget < d) return;
    next[i] = v;
    setDraft(next);
  };
  return (
    <Panel
      title="Playbook"
      action={
        editable && !draft ? (
          <button type="button" onClick={() => setDraft([...book])} className="text-xs font-semibold text-primary">
            Customize
          </button>
        ) : undefined
      }
    >
      <div className="ps-paper ps-pad">
        <p className="mb-2 text-xs text-muted-foreground">
          Grades 1–99 (75 is average). Built from your team's real {save.season} play at the start; it grows +2 a year in {focus.map((i) => labels[i]).join(", ").toLowerCase()} while the same coordinator stays. A new coordinator brings his own book, 5 points behind.
        </p>
        {draft && (
          <div className="ps-round mb-2 flex items-center justify-between bg-primary/10 px-3 py-2 text-sm">
            <span>
              Points to spend: <span className="font-display text-lg tabular-nums">{budget}</span>
            </span>
            <button type="button" onClick={() => setDraft([...book])} className="flex items-center gap-1 text-xs font-semibold text-primary">
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        )}
        <div className="space-y-2.5">
          {labels.map((label, i) => {
            const v = cur[i] ?? 75;
            return (
              <div key={label} className="flex items-center gap-2">
                <GradeBar className="flex-1" label={label} v={v} note={`${rankOf(i, v)}${ord(rankOf(i, v))} in NFL${focus.includes(i) ? " · grows" : ""}`} />
                {draft && (
                  <div className="flex gap-1">
                    <button type="button" aria-label={`Lower ${label}`} onClick={() => nudge(i, -1)} className="ps-small flex h-8 w-8 items-center justify-center bg-surface-2">
                      <Minus className="h-4 w-4" />
                    </button>
                    <button type="button" aria-label={`Raise ${label}`} onClick={() => nudge(i, 1)} disabled={budget <= 0} className="ps-small flex h-8 w-8 items-center justify-center bg-surface-2 disabled:opacity-40">
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {draft && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setDraft(null)} className="ps-small h-10 border border-border bg-surface-2 text-sm font-semibold">
              Cancel
            </button>
            <button
              type="button"
              onClick={() =>
                update((x) => {
                  const r = setBook(x, side, draft);
                  if (!r.ok) toast.error(r.why);
                  else {
                    toast.success("Playbook saved");
                    setDraft(null);
                  }
                })
              }
              className="ps-main h-10 bg-foreground text-sm font-semibold text-background"
            >
              Save playbook
            </button>
          </div>
        )}
        {editable && draft && <p className="mt-2 text-xs text-muted-foreground">Take points from one area to put them in another. Each area stays between 50 and 95, and the total can't go up: you can't be great at everything.</p>}
      </div>
    </Panel>
  );
}

const ord = (x: number) => (x % 100 >= 11 && x % 100 <= 13 ? "th" : x % 10 === 1 ? "st" : x % 10 === 2 ? "nd" : x % 10 === 3 ? "rd" : "th");

function HireSheet({ save, role, update, onClose }: { save: RebuildSave; role: CoachRole; update: Update; onClose: () => void }) {
  const side = role === "OC" ? "off" : role === "DC" ? "def" : null;
  const pool = save.coaches
    .filter((c) => c.t === -1 && (!side || c.side === side || c.role === "HC"))
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 30);
  return (
    <Sheet title={`Hire ${role === "OC" ? "an" : "a"} ${ROLE_LABEL[role].toLowerCase()}`} onClose={onClose}>
      <div className="space-y-2">
        {pool.map((c) => {
          const ok = willJoin(save, c, role);
          return (
            <div key={c.id} className="bg-surface-2 p-3">
              <div className="flex items-center gap-3">
                <Ovr v={c.ovr} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{c.n}</div>
                  <div className="text-xs text-muted-foreground">
                    Age {c.age} · {c.side === "off" ? OFF_LABEL[c.off] : DEF_LABEL[c.def]}
                    {c.rec.w + c.rec.l > 0 ? ` · ${recordText(c.rec.w, c.rec.l, 0)} as HC` : ""}
                    {c.ex ? " · Former player" : c.real ? " · Real coach" : ""}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!ok}
                  onClick={() =>
                    update((x) => {
                      const r = hireCoach(x, c.id, role);
                      if (!r.ok) toast.error(r.why);
                      else {
                        toast.success(`${c.n} hired`, r.note ? { description: r.note } : undefined);
                        onClose();
                      }
                    })
                  }
                  className="h-9 bg-foreground px-3 text-sm font-semibold text-background disabled:opacity-40"
                >
                  Hire
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {c.str.map((k) => (
                  <span key={k} className="ps-flag border border-primary/60 px-1.5 py-px text-[11px] font-semibold text-primary">
                    {STRENGTH_LABEL[k]}
                  </span>
                ))}
              </div>
              {!ok && <p className="mt-1 text-xs text-muted-foreground">Wants a team coming off a winning season.</p>}
            </div>
          );
        })}
        {!pool.length && <p className="text-sm text-muted-foreground">No one is looking for this job right now.</p>}
      </div>
    </Sheet>
  );
}

function SchemeSheet({ save, side, update, onClose }: { save: RebuildSave; side: "off" | "def"; update: Update; onClose: () => void }) {
  const s = save.staff[save.team]!;
  const ranked = rankSchemes(save, save.team, side);
  const cur = side === "off" ? s.off : s.def;
  const coord = coachById(save, side === "off" ? s.oc : s.dc);
  return (
    <Sheet title={`${side === "off" ? "Offensive" : "Defensive"} scheme`} onClose={onClose}>
      <p className="mb-3 text-sm text-muted-foreground">Ranked by how your starters fit. Switching costs 3 points in every playbook area this year while your players learn it{coord ? `; ${coord.n} will run it` : ""}.</p>
      <div className="space-y-2">
        {ranked.map((r) => {
          const label = side === "off" ? OFF_LABEL[r.scheme as OffScheme] : DEF_LABEL[r.scheme as DefScheme];
          const note = side === "off" ? OFF_NOTE[r.scheme as OffScheme] : DEF_NOTE[r.scheme as DefScheme];
          return (
            <button
              key={r.scheme}
              type="button"
              disabled={r.scheme === cur}
              onClick={() =>
                update((x) => {
                  const res = setScheme(x, side, r.scheme);
                  if (!res.ok) toast.error(res.why);
                  else {
                    if (res.note) toast.success(`Now running ${label}`, { description: res.note });
                    onClose();
                  }
                })
              }
              className={`flex w-full items-start gap-3 p-3 text-left ${r.scheme === cur ? "rb-edge bg-surface" : "bg-surface-2"}`}
            >
              <span className={`font-display text-lg tabular-nums ${r.fit < 0 ? "text-destructive" : ""}`}>
                {r.fit >= 0 ? "+" : ""}
                {r.fit}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">
                  {label}
                  {r.scheme === cur ? " · current" : ""}
                </span>
                <span className="block text-xs text-muted-foreground">{note}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Fit counts your starters: {side === "off" ? OFFENSE_POS.join(", ") : DEFENSE_POS.join(", ")}.</p>
    </Sheet>
  );
}
