/**
 * Rebuild — player card: bio, overall, potential, attributes and season stats.
 * Your own players show their true potential grade; other teams' young players
 * show the range your scouts can see.
 */
import type { ReactNode } from "react";
import { HeartPulse, X } from "lucide-react";
import { askConfirm } from "@/components/confirm-host";
import { capHit, fmtMoney, lastSeason, restructurePlan } from "@/lib/rebuild/contracts";
import { activateFromIr, askOf, canActivate, cutPreview, demote, injuryLabel, placeOnIr, promote, releasePlayer, restructure, signFreeAgent, weeksPaid } from "@/lib/rebuild/office";
import { tradeWindowOpen } from "@/lib/rebuild/trade";
import { act } from "./office-tab";
import { toast } from "sonner";
import { knownFlags, ovrRange, potRangeText, scoutProspect, SCOUT_ONE, toggleStar } from "@/lib/rebuild/prospects";
import { PersonPanel } from "./person-panel";
import { encodeDeal } from "./deal";
import { placeInDepth } from "@/lib/rebuild/depth";
import { ATTR_LABEL, DEV_LABEL, OVR_WEIGHTS, POS_ATTRS, POS_LABEL, ovrTier, potGrade } from "@/lib/rebuild/positions";
import { hashId } from "@/lib/rebuild/ratings";
import { depthOf, type RebuildSave } from "@/lib/rebuild/season";
import type { AttrKey, Player, StatLine } from "@/lib/rebuild/types";
import { Face, Ovr, Panel, TeamMark } from "./kit";

const GRADES = ["F", "D", "C", "C+", "B", "B+", "A", "A+"];

/** What the user is shown for potential: exact for your team and veterans, a two-grade range for other teams' young players. */
export function potentialShown(save: RebuildSave, p: Player): string {
  const g = potGrade(p.pot);
  if (p.t === save.team || p.age > 25 || save.settings.sandbox) return g;
  const i = GRADES.indexOf(g);
  const below = hashId(`${save.seed}:${p.id}`) % 2 === 0;
  const lo = GRADES[Math.max(0, below ? i - 1 : i)] ?? g;
  const hi = GRADES[Math.min(GRADES.length - 1, below ? i : i + 1)] ?? g;
  return lo === hi ? g : `${lo}–${hi}`;
}

const height = (inches: number) => (inches ? `${Math.floor(inches / 12)}'${inches % 12}"` : "—");

export function PlayerSheet({
  save,
  id,
  onClose,
  update,
  goTrade,
}: {
  save: RebuildSave;
  id: string | undefined;
  onClose: () => void;
  update: (fn: (s: RebuildSave) => void) => void;
  goTrade: (deal: string) => void;
}) {
  if (!id) return null;
  const prospect = save.prospects.find((x) => x.id === id);
  if (prospect) return <ProspectSheet save={save} p={prospect} onClose={onClose} update={update} />;
  const p = save.players.find((x) => x.id === id);
  if (!p) return null;
  const team = save.teams[p.t];
  const mine = p.t === save.team;
  const depth = mine ? depthOf(save, save.team) : null;
  const spot = depth ? (depth[p.p] ?? []).indexOf(p.id) : -1;
  const stats = save.stats[p.id] ?? {};
  const keys = [...POS_ATTRS[p.p]].sort((a, b) => (OVR_WEIGHTS[p.p][b] ?? 0) - (OVR_WEIGHTS[p.p][a] ?? 0));
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border-t border-border bg-background pb-[calc(1rem+var(--safe-bottom,0px))] desk:mx-auto desk:max-w-xl" onClick={(e) => e.stopPropagation()}>
        <div className="relative p-4" style={{ background: `linear-gradient(160deg, ${team?.c ?? "#333333"}, transparent 75%)` }}>
          <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 rounded-full bg-background/70 p-1.5">
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-end gap-3">
            <Face p={p} team={team} size={88} />
            <div className="min-w-0 flex-1 pb-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <TeamMark team={team} size={20} />
                <span>{team?.nick ?? "Free agent"}</span>
                {p.j && <span className="text-muted-foreground">#{p.j}</span>}
              </div>
              <div className="mt-1 font-display text-2xl leading-tight">{p.n}</div>
              <div className="text-sm text-muted-foreground">
                {POS_LABEL[p.p]} · {p.arch}
              </div>
            </div>
          </div>
        </div>
        <div className="space-y-3 px-4">
          <div className="grid grid-cols-4 gap-2 text-center">
            <Stat label="Overall">
              <Ovr v={p.ovr} />
            </Stat>
            <Stat label="Tier">
              <span className="text-sm font-semibold">{ovrTier(p.ovr)}</span>
            </Stat>
            <Stat label="Potential">
              <span className="font-display text-lg">{potentialShown(save, p)}</span>
            </Stat>
            <Stat label="Dev">
              <span className="text-sm font-semibold">{DEV_LABEL[p.dev]}</span>
            </Stat>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-sm">
            <Bio label="Age" v={String(p.age)} />
            <Bio label="Height · weight" v={`${height(p.ht)} · ${p.wt || "—"}`} />
            <Bio label="Experience" v={p.exp ? `${p.exp} yr` : "Rookie"} />
            <Bio label="College" v={p.col || "—"} />
            <Bio label="Drafted" v={p.dp ? `${p.dy} · Rd ${p.dr} #${p.dp}` : "Undrafted"} />
            <Bio label="Status" v={p.st === "act" ? (spot >= 0 ? `Depth #${spot + 1}` : "Active") : p.st === "ps" ? "Practice squad" : p.st === "fa" ? (save.waivers.some((w) => w.id === p.id) ? "On waivers" : "Free agent") : "Injured reserve"} />
          </div>
          {p.inj && (
            <div className="flex items-center gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">
              <HeartPulse className="h-4 w-4 shrink-0" /> {injuryLabel(p)}
            </div>
          )}
          {mine && p.st === "act" && spot > 0 && (
            <button
              type="button"
              onClick={() =>
                update((s) => {
                  s.depth[s.team] = placeInDepth(depthOf(s, s.team), p.p, p.id, 0);
                })
              }
              className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
            >
              Make him the starter
            </button>
          )}
          {p.rh && p.rh.length > 1 && <RatingHistory p={p} />}
          {save.job && !p.pr && <PersonPanel save={save} p={p} />}
          <ContractPanel save={save} p={p} />
          <Moves save={save} p={p} update={update} goTrade={goTrade} onClose={onClose} />
          <Panel title="Season stats">
            <StatSummary p={p} line={stats} />
          </Panel>
          <Panel title="Ratings">
            <div className="space-y-1.5">
              {keys.map((k) => (
                <AttrBar key={k} k={k} v={p.a[k] ?? 0} key2={(OVR_WEIGHTS[p.p][k] ?? 0) > 0} />
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Bold ratings count toward his overall at {p.p}.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl bg-surface p-2">
      <span className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

function Bio({ label, v }: { label: string; v: string }) {
  return (
    <div className="rounded-xl bg-surface p-2">
      <div className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</div>
      <div className="truncate text-sm font-semibold">{v}</div>
    </div>
  );
}

function AttrBar({ k, v, key2 }: { k: AttrKey; v: number; key2: boolean }) {
  const tone = v >= 90 ? "bg-primary" : v >= 80 ? "bg-success" : v >= 70 ? "bg-secondary-foreground/60" : "bg-muted-foreground/50";
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className={`w-32 shrink-0 truncate ${key2 ? "font-semibold" : "text-muted-foreground"}`}>{ATTR_LABEL[k]}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.max(4, Math.min(100, v))}%` }} />
      </div>
      <span className="w-7 text-right font-display tabular-nums">{v}</span>
    </div>
  );
}

function StatSummary({ p, line }: { p: Player; line: StatLine }) {
  const n = (k: keyof StatLine) => line[k] ?? 0;
  const cells: [string, string | number][] = [["Games", n("gp")]];
  if (p.p === "QB") {
    const att = n("pa");
    cells.push(["Comp", att ? `${n("pc")}/${att}` : "—"], ["Pass yds", n("py").toLocaleString()], ["Pass TD", n("ptd")], ["INT", n("int")], ["Rush yds", n("ry")]);
  } else if (p.p === "RB") {
    cells.push(["Carries", n("ra")], ["Rush yds", n("ry").toLocaleString()], ["YPC", n("ra") ? (n("ry") / n("ra")).toFixed(1) : "—"], ["Rush TD", n("rtd")], ["Rec", n("rc")], ["Rec yds", n("wy")]);
  } else if (p.p === "WR" || p.p === "TE") {
    cells.push(["Targets", n("tg")], ["Rec", n("rc")], ["Rec yds", n("wy").toLocaleString()], ["Rec TD", n("wtd")], ["Long", line.wl ?? "—"]);
  } else if (p.p === "K") {
    cells.push(["FG", `${n("fgm")}/${n("fga")}`], ["Long", line.fgl ?? "—"], ["XP", `${n("xpm")}/${n("xpa")}`]);
  } else if (p.p === "P") {
    cells.push(["Punts", n("pn")], ["Avg", n("pn") ? (n("pny") / n("pn")).toFixed(1) : "—"], ["Inside 20", n("pi20")]);
  } else if (p.p === "OT" || p.p === "IOL") {
    cells.push(["Starts", n("gp")]);
  } else {
    cells.push(["Tackles", n("tk")], ["TFL", n("tfl")], ["Sacks", n("sks")], ["INT", n("dint")], ["PD", n("pd")], ["FF", n("ff")]);
  }
  return (
    <div className="grid grid-cols-4 gap-2 text-center">
      {cells.map(([label, v]) => (
        <div key={label} className="rounded-lg bg-surface-2 p-1.5">
          <div className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</div>
          <div className="font-display text-base tabular-nums">{v}</div>
        </div>
      ))}
    </div>
  );
}

function ContractPanel({ save, p }: { save: RebuildSave; p: Player }) {
  const c = p.k;
  if (p.st === "fa" && !save.waivers.some((w) => w.id === p.id)) {
    return (
      <Panel title="Contract">
        <p className="text-sm">
          Free agent. Asks <span className="font-semibold">{fmtMoney(askOf(p, save))}</span> for the rest of this season (one-year deal).
        </p>
      </Panel>
    );
  }
  if (!c) return null;
  const years = c.base.map((_, i) => c.s + i).filter((y) => y >= save.season);
  const gtd = years.reduce((s, y) => s + (c.gtd[y - c.s] ?? 0), 0);
  return (
    <Panel title="Contract" action={<span className="text-xs text-muted-foreground">{c.real ? "Real contract" : c.rk ? "Rookie deal" : "App-made deal"}</span>}>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Bio label="Cap hit" v={p.st === "ps" ? "Practice squad" : fmtMoney(capHit(c, save.season))} />
        <Bio label="Signed through" v={String(lastSeason(c))} />
        <Bio label="Guaranteed left" v={fmtMoney(gtd)} />
      </div>
      {years.length > 1 && (
        <div className="mt-2 grid grid-cols-[3rem_1fr_1fr_1fr] gap-x-2 gap-y-1 text-sm">
          <span className="text-[10px] font-semibold uppercase text-muted-foreground">Year</span>
          <span className="text-right text-[10px] font-semibold uppercase text-muted-foreground">Salary</span>
          <span className="text-right text-[10px] font-semibold uppercase text-muted-foreground">Bonus</span>
          <span className="text-right text-[10px] font-semibold uppercase text-muted-foreground">Cap hit</span>
          {years.map((y) => (
            <ContractYear key={y} y={y} base={c.base[y - c.s] ?? 0} pro={c.pro[y - c.s] ?? 0} />
          ))}
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">Bonus money is already paid: it stays on your cap even if he's released or traded.</p>
    </Panel>
  );
}

function ContractYear({ y, base, pro }: { y: number; base: number; pro: number }) {
  return (
    <>
      <span className="font-semibold">{y}</span>
      <span className="text-right tabular-nums">{fmtMoney(base)}</span>
      <span className="text-right tabular-nums text-muted-foreground">{fmtMoney(pro)}</span>
      <span className="text-right font-semibold tabular-nums">{fmtMoney(base + pro)}</span>
    </>
  );
}

function Moves({ save, p, update, goTrade, onClose }: { save: RebuildSave; p: Player; update: (fn: (s: RebuildSave) => void) => void; goTrade: (deal: string) => void; onClose: () => void }) {
  const mine = p.t === save.team;
  const buttons: ReactNode[] = [];
  const btn = (key: string, label: string, onClick: () => void, tone: "primary" | "plain" | "danger" = "plain") =>
    buttons.push(
      <button
        key={key}
        type="button"
        onClick={onClick}
        className={`h-10 rounded-xl px-3 text-sm font-semibold ${tone === "primary" ? "bg-primary text-primary-foreground" : tone === "danger" ? "border border-destructive/50 text-destructive" : "border border-border"}`}
      >
        {label}
      </button>,
    );
  const open = tradeWindowOpen(save);

  if (mine) {
    if (open && p.st !== "ps") btn("shop", "Shop him in a trade", () => goTrade(encodeDeal({ to: (save.team + 1) % save.teams.length, give: [{ kind: "player", id: p.id }], get: [] })));
    if (p.st === "act" && p.inj && p.inj.w > 0) btn("ir", "Place on IR", () => act(update, (s) => placeOnIr(s, p.id), `${p.n} is on injured reserve.`));
    if (p.st === "ir") {
      const can = canActivate(save, p);
      btn("act", "Activate from IR", () => act(update, (s) => activateFromIr(s, p.id), `${p.n} is back on the active roster.`), can.ok ? "primary" : "plain");
    }
    if (p.st === "ps") btn("promote", "Sign to the 53", () => act(update, (s) => promote(s, p.id), `${p.n} is on the active roster.`), "primary");
    if (p.st === "act" && p.exp <= 9 && capHit(p.k, save.season) <= 1_500) btn("demote", "Move to practice squad", () => act(update, (s) => demote(s, p.id), `${p.n} was waived.`));
    const plan = restructurePlan(p, save.season, 1 - weeksPaid(save) / 18);
    if (plan && p.st !== "ps")
      btn("restructure", `Restructure +${fmtMoney(plan.saved)}`, async () => {
        const later = plan.later.reduce((a, b) => a + b, 0);
        const ok = await askConfirm({
          title: `Restructure ${p.n}?`,
          description: `${fmtMoney(plan.amount)} of his salary becomes bonus. You get ${fmtMoney(plan.saved)} of cap space now and add ${fmtMoney(later)} to the next ${plan.later.length} ${plan.later.length === 1 ? "season" : "seasons"}. It makes him harder to release later.`,
          confirmLabel: "Restructure",
        });
        if (ok) act(update, (s) => restructure(s, p.id), "Contract restructured.");
      });
    btn(
      "cut",
      "Release",
      async () => {
        const pv = cutPreview(save, p);
        const dead = pv.now - pv.paid + pv.next;
        const net = capHit(p.k, save.season) - pv.now;
        const ok = await askConfirm({
          title: `Release ${p.n}?`,
          description: `${net >= 0 ? `Saves ${fmtMoney(net)}` : `Costs ${fmtMoney(-net)}`} of cap space this season.${dead > 0 ? ` ${fmtMoney(dead)} stays on your cap as dead money.` : " No dead money."}${pv.waivers ? " He goes on waivers first, where any team can claim him." : " He becomes a free agent right away."}`,
          confirmLabel: "Release",
          destructive: true,
        });
        if (ok && act(update, (s) => releasePlayer(s, p.id), `Released ${p.n}.`)) onClose();
      },
      "danger",
    );
  } else if (p.t >= 0) {
    if (open && p.st !== "ps") btn("trade", "Trade for him", () => goTrade(encodeDeal({ to: p.t, give: [], get: [{ kind: "player", id: p.id }] })), "primary");
  } else if (!save.waivers.some((w) => w.id === p.id)) {
    btn("sign", `Sign (${fmtMoney(askOf(p, save))})`, () => act(update, (s) => signFreeAgent(s, p.id), `Signed ${p.n}.`), "primary");
    if (p.exp <= 9) btn("ps", "Sign to practice squad", () => act(update, (s) => signFreeAgent(s, p.id, s.team, { ps: true }), `${p.n} joins the practice squad.`));
  }
  if (!buttons.length) return null;
  return <div className="grid grid-cols-2 gap-2">{buttons}</div>;
}

function RatingHistory({ p }: { p: Player }) {
  const rows = (p.rh ?? []).slice(-8);
  return (
    <Panel title="Rating history">
      <div className="flex items-end gap-1.5 overflow-x-auto" data-no-pull>
        {rows.map(([y, o], i) => {
          const prev = rows[i - 1]?.[1];
          const d = prev == null ? 0 : o - prev;
          return (
            <div key={y} className="flex min-w-11 flex-col items-center rounded-lg bg-surface-2 px-1.5 py-1">
              <span className="text-[10px] text-muted-foreground">{y}</span>
              <span className="font-display text-base tabular-nums">{o}</span>
              <span className={`text-[10px] font-semibold ${d > 0 ? "text-success" : d < 0 ? "text-destructive" : "text-muted-foreground"}`}>{prev == null ? "start" : d > 0 ? `+${d}` : d}</span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

/** A draft prospect: only what your scouts know (ranges), never his true ratings. */
function ProspectSheet({ save, p, onClose, update }: { save: RebuildSave; p: Player; onClose: () => void; update: (fn: (s: RebuildSave) => void) => void }) {
  const pr = p.pr;
  const r = ovrRange(p);
  const f = knownFlags(p);
  const starred = save.scout.star.includes(p.id);
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border-t border-border bg-background p-4 pb-[calc(1rem+var(--safe-bottom,0px))] desk:mx-auto desk:max-w-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold uppercase text-muted-foreground">
              {pr?.y} prospect · board #{pr?.rk}
              {pr?.real ? "" : " · generated"}
            </div>
            <div className="font-display text-2xl leading-tight">{p.n}</div>
            <div className="text-sm text-muted-foreground">
              {POS_LABEL[p.p]} · {p.col}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full bg-surface p-1.5">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <Stat label="Overall">
            <span className="font-display text-lg tabular-nums">
              {r.lo}–{r.hi}
            </span>
          </Stat>
          <Stat label="Potential">
            <span className="font-display text-lg">{potRangeText(p)}</span>
          </Stat>
          <Stat label="Scouted">
            <span className="font-display text-lg tabular-nums">{pr?.kn ?? 0}%</span>
          </Stat>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2 text-center text-sm">
          <Bio label="Age" v={String(p.age)} />
          <Bio label="Height · weight" v={`${height(p.ht)} · ${p.wt || "—"}`} />
          <Bio label="Style" v={(pr?.kn ?? 0) >= 50 ? p.arch : "Scout to learn"} />
        </div>
        {pr?.comb ? (
          <div className="mt-2 grid grid-cols-4 gap-2 text-center text-sm">
            <Bio label="40" v={pr.comb.f.toFixed(2)} />
            <Bio label="Bench" v={String(pr.comb.b)} />
            <Bio label="Vertical" v={`${pr.comb.v}"`} />
            <Bio label="3-cone" v={pr.comb.c.toFixed(2)} />
          </div>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">Combine numbers come out in the offseason.</p>
        )}
        {(f.ww || f.med || f.red) && (
          <div className="mt-2 space-y-1 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
            {f.ww && <div>Workout warrior: his combine numbers are better than his tape.</div>}
            {f.med && <div>Medical flag: more likely to get hurt.</div>}
            {f.red && <div>Bust risk: our scouts think his ceiling is lower than everyone else does.</div>}
          </div>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => update((s) => toggleStar(s, p.id))} className="h-10 rounded-xl border border-border text-sm font-semibold">
            {starred ? "On your board" : "Add to your board"}
          </button>
          <button
            type="button"
            disabled={(pr?.kn ?? 0) >= 100}
            onClick={() =>
              update((s) => {
                const res = scoutProspect(s, p.id);
                if (!res.ok) toast.error(res.why);
              })
            }
            className="h-10 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-40"
          >
            Scout ({SCOUT_ONE} pts · {save.scout.pts} left)
          </button>
        </div>
      </div>
    </div>
  );
}
