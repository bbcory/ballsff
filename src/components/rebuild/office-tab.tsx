/**
 * Rebuild — Front Office: the cap sheet (with Cap Doctor and a five-year
 * outlook), trades, free agents + waivers, and every transaction.
 * All rules live in lib/rebuild/office.ts and trade.ts; this file only shows them.
 */
import { tradeStatus } from "@/lib/rebuild/phase";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowLeftRight, Check, ChevronRight, Plus, Search, Stethoscope, X } from "lucide-react";
import { capHit, fmtMoney, lastSeason } from "@/lib/rebuild/contracts";
import { askOf, capDoctor, capOutlook, capSheet, capSheetNow, freeAgents, injuryLabel, PS_MAX, signFreeAgent, toggleClaim, waiverOrder, type Result } from "@/lib/rebuild/office";
import { POSITIONS } from "@/lib/rebuild/positions";
import { rosterOf, weekLabel, type RebuildSave } from "@/lib/rebuild/season";
import {
  closeness,
  evaluate,
  executeTrade,
  findOffersFor,
  GM_LABEL,
  GM_NOTE,
  gmStyle,
  pickLabel,
  picksOf,
  shopPlayer,
  teamMode,
  tradeWindowOpen,
  whatWouldItTake,
  type Asset,
  type Offer,
} from "@/lib/rebuild/trade";
import type { Player, Pos } from "@/lib/rebuild/types";
import { dealOffer, decodeDeal, encodeDeal, sameAsset, toggleAsset, type Deal } from "./deal";
import { Face, Ovr, Panel, Segmented, TeamMark } from "./kit";

export type OfficeView = "cap" | "trade" | "agents" | "moves";

type Update = (fn: (s: RebuildSave) => void) => void;

/** Run a front-office action and tell the user how it went. */
export function act(update: Update, fn: (s: RebuildSave) => Result, done: string): boolean {
  let r: Result = { ok: false, why: "Something went wrong." };
  update((s) => {
    r = fn(s);
  });
  const res = r as Result;
  if (res.ok) toast.success(res.note ? `${done} ${res.note}` : done);
  else toast.error(res.why);
  return res.ok;
}

export function OfficeTab({
  save,
  view,
  setView,
  update,
  openPlayer,
  deal,
  setDeal,
}: {
  save: RebuildSave;
  view: OfficeView;
  setView: (v: OfficeView) => void;
  update: Update;
  openPlayer: (id: string) => void;
  deal: string | undefined;
  setDeal: (d: string | undefined) => void;
}) {
  return (
    <div className="space-y-3">
      <Segmented
        value={view}
        onChange={setView}
        options={[
          { v: "cap", label: "Cap" },
          { v: "trade", label: "Trades" },
          { v: "agents", label: "Free agents" },
          { v: "moves", label: "Moves" },
        ]}
      />
      {view === "cap" && <CapView save={save} openPlayer={openPlayer} />}
      {view === "trade" && <TradeView save={save} update={update} openPlayer={openPlayer} deal={deal} setDeal={setDeal} />}
      {view === "agents" && <AgentsView save={save} update={update} openPlayer={openPlayer} />}
      {view === "moves" && <MovesView save={save} openPlayer={openPlayer} />}
    </div>
  );
}

// ---------------------------------------------------------------- cap

function CapView({ save, openPlayer }: { save: RebuildSave; openPlayer: (id: string) => void }) {
  const me = save.team;
  // The year on this screen is the league year being managed (next year once the season is over): phase.ts.
  const sheet = capSheetNow(save, me);
  const yr = sheet.year;
  const outlook = capOutlook(save, me);
  const tips = capDoctor(save, me);
  const deals = rosterOf(save, me)
    .filter((p) => p.st !== "ps")
    .sort((a, b) => capHit(b.k, yr) - capHit(a.k, yr));
  const dead = save.dead.filter((d) => d.t === me && d.s >= yr);
  const [all, setAll] = useState(false);
  return (
    <>
      <Panel>
        <div className="text-xs font-semibold uppercase text-muted-foreground">Cap space · {yr}{sheet.projected ? " · as the league year will open" : ""}</div>
        <div className={`font-display text-4xl tabular-nums ${sheet.space < 0 ? "text-destructive" : ""}`}>{fmtMoney(sheet.space)}</div>
        <div className="mt-2 space-y-1 text-sm">
          <Line label="Salary cap" v={fmtMoney(sheet.cap)} />
          {sheet.carry > 0 && <Line label={`Carried over from ${yr - 1}`} v={`+ ${fmtMoney(sheet.carry)}`} />}
          <Line label="Player contracts" v={`− ${fmtMoney(sheet.payroll)}`} />
          {sheet.dead > 0 && <Line label="Dead money" v={`− ${fmtMoney(sheet.dead)}`} />}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <Count label="Active" v={`${sheet.active}/53`} warn={sheet.active > 53} />
          <Count label="Practice" v={`${sheet.ps}/${PS_MAX}`} />
          <Count label="IR" v={String(sheet.ir)} />
        </div>
        {sheet.carry > 0 && <p className="mt-2 text-xs text-muted-foreground">Real teams roll unused cap room into the next year, so a team's working cap is often above the league number.</p>}
      </Panel>

      <Panel
        title={
          <span className="flex items-center gap-1.5">
            <Stethoscope className="h-4 w-4 text-primary" /> Cap Doctor
          </span>
        }
      >
        <div className="space-y-2">
          {tips.map((t, i) => {
            const body = (
              <>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">{t.title}</div>
                  <div className="text-xs text-muted-foreground">{t.detail}</div>
                </div>
                {t.saves ? <span className="shrink-0 rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">+{fmtMoney(t.saves)}</span> : null}
                {t.id && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
              </>
            );
            return t.id ? (
              <button key={i} type="button" onClick={() => openPlayer(t.id as string)} className="flex w-full items-start gap-2 rounded-xl bg-surface-2 p-2.5 text-left">
                {body}
              </button>
            ) : (
              <div key={i} className="flex items-start gap-2 rounded-xl bg-surface-2 p-2.5">
                {body}
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel title="Five-year outlook">
        <div className="grid grid-cols-[3.2rem_1fr_1fr_2.6rem] gap-x-2 gap-y-1.5 text-sm">
          <span className="text-[10px] font-semibold uppercase text-muted-foreground">Year</span>
          <span className="text-right text-[10px] font-semibold uppercase text-muted-foreground">Committed</span>
          <span className="text-right text-[10px] font-semibold uppercase text-muted-foreground">Space</span>
          <span className="text-right text-[10px] font-semibold uppercase text-muted-foreground">Signed</span>
          {outlook.map((y) => (
            <OutlookRow key={y.season} season={y.season} committed={y.committed + y.dead} space={y.space} players={y.players} />
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Later years only count players still under contract, so space looks bigger than it will be once you re-sign and draft.</p>
      </Panel>

      <Panel title="Contracts" action={<span className="text-xs text-muted-foreground">Cap hit {yr}</span>}>
        <div className="-mx-3">
          {(all ? deals : deals.slice(0, 15)).map((p, i) => (
            <button key={p.id} type="button" onClick={() => openPlayer(p.id)} className={`flex w-full items-center gap-2.5 px-3 py-2 text-left ${i % 2 ? "bg-surface-2/50" : ""}`}>
              <Ovr v={p.ovr} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{p.n}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {p.p} · {p.k ? (lastSeason(p.k) < yr ? `deal ended after ${lastSeason(p.k)}` : `through ${lastSeason(p.k)}`) : "no deal"}
                  {p.k?.real ? " · real deal" : p.k?.rk ? " · rookie deal" : ""}
                  {p.st === "ir" ? " · IR" : ""}
                </div>
              </div>
              <span className="font-display text-sm tabular-nums">{p.k && lastSeason(p.k) < yr ? "Free agent" : fmtMoney(capHit(p.k, yr))}</span>
            </button>
          ))}
        </div>
        {deals.length > 15 && (
          <button type="button" onClick={() => setAll(!all)} className="mt-2 w-full text-center text-xs font-semibold text-primary">
            {all ? "Show fewer" : `Show all ${deals.length}`}
          </button>
        )}
      </Panel>

      {dead.length > 0 && (
        <Panel title="Dead money">
          <div className="space-y-1 text-sm">
            {dead.map((d, i) => (
              <Line key={i} label={`${d.n}${d.s > yr ? ` (${d.s})` : ""}`} v={fmtMoney(d.amt)} />
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}

function OutlookRow({ season, committed, space, players }: { season: number; committed: number; space: number; players: number }) {
  return (
    <>
      <span className="font-semibold">{season}</span>
      <span className="text-right tabular-nums">{fmtMoney(committed)}</span>
      <span className={`text-right font-semibold tabular-nums ${space < 0 ? "text-destructive" : "text-success"}`}>{fmtMoney(space)}</span>
      <span className="text-right tabular-nums text-muted-foreground">{players}</span>
    </>
  );
}

function Line({ label, v }: { label: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="truncate text-muted-foreground">{label}</span>
      <span className="shrink-0 font-semibold tabular-nums">{v}</span>
    </div>
  );
}

function Count({ label, v, warn }: { label: string; v: string; warn?: boolean }) {
  return (
    <div className="rounded-xl bg-surface-2 p-2">
      <div className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</div>
      <div className={`font-display text-lg tabular-nums ${warn ? "text-destructive" : ""}`}>{v}</div>
    </div>
  );
}

// ---------------------------------------------------------------- trades

function assetName(save: RebuildSave, a: Asset): string {
  if (a.kind === "player") {
    const p = save.players.find((x) => x.id === a.id);
    return p ? `${p.p} ${p.n}` : "Player";
  }
  return `${pickLabel(save, a)} round pick (${save.teams[a.o]?.ab ?? ""})`;
}

function TradeView({ save, update, openPlayer, deal, setDeal }: { save: RebuildSave; update: Update; openPlayer: (id: string) => void; deal: string | undefined; setDeal: (d: string | undefined) => void }) {
  const me = save.team;
  const d: Deal | null = decodeDeal(deal);
  const open = tradeWindowOpen(save);
  const [picker, setPicker] = useState<"give" | "get" | null>(null);
  const [found, setFound] = useState<Offer[] | null>(null);
  const [shop, setShop] = useState<{ team: number; offer: Offer }[] | null>(null);
  const set = (next: Deal | null) => {
    setFound(null);
    setShop(null);
    setDeal(next ? encodeDeal(next) : undefined);
  };
  const offer = d ? dealOffer(me, d) : null;
  const verdict = offer && (offer.give.length || offer.get.length) ? evaluate(save, offer) : null;
  const leagueTrades = save.tx.filter((x) => x.k === "trade" && x.s === save.season).slice(-8).reverse();

  return (
    <>
      <div className={`rounded-xl px-3 py-2 text-sm ${open ? "bg-surface" : "bg-destructive/10 text-destructive"}`}>
        {tradeStatus(save).text}
      </div>

      <Panel title="Trade with">
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" data-no-pull>
          {save.teams.map((t, i) =>
            i === me ? null : (
              <button key={t.ab} type="button" onClick={() => set({ to: i, give: d?.to === i ? d.give : [], get: d?.to === i ? d.get : [] })} className={`shrink-0 rounded-xl p-1 ${d?.to === i ? "ring-2 ring-primary" : ""}`}>
                <TeamMark team={t} size={38} />
              </button>
            ),
          )}
        </div>
        {d && (
          <div className="mt-2 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">{save.teams[d.to]?.n}</span> · {teamMode(save, d.to) === "contend" ? "Contending" : teamMode(save, d.to) === "rebuild" ? "Rebuilding" : "In the middle"} · {GM_LABEL[gmStyle(save, d.to)]} GM — {GM_NOTE[gmStyle(save, d.to)]}
          </div>
        )}
      </Panel>

      {d && (
        <>
          <Side title="You send" assets={d.give} save={save} onAdd={() => setPicker("give")} onRemove={(a) => set({ ...d, give: d.give.filter((x) => !sameAsset(x, a)) })} openPlayer={openPlayer} />
          <Side title={`You get from the ${save.teams[d.to]?.nick}`} assets={d.get} save={save} onAdd={() => setPicker("get")} onRemove={(a) => set({ ...d, get: d.get.filter((x) => !sameAsset(x, a)) })} openPlayer={openPlayer} />

          {verdict && (
            <Panel>
              <div className="flex items-center justify-between gap-2">
                <div className="font-display text-lg">{closeness(verdict)}</div>
                {!verdict.blocked && <Meter got={verdict.theyGet} short={verdict.short} />}
              </div>
              {verdict.blocked ? (
                <p className="mt-1 text-sm text-destructive">{verdict.blocked}</p>
              ) : (
                verdict.reasons.length > 0 && (
                  <ul className="mt-1.5 space-y-1 text-sm text-muted-foreground">
                    {verdict.reasons.slice(0, 4).map((r) => (
                      <li key={r}>• {r}</li>
                    ))}
                  </ul>
                )
              )}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!verdict.accept || !offer}
                  onClick={() => {
                    if (!offer) return;
                    let ok = false;
                    update((s) => {
                      ok = executeTrade(s, offer);
                    });
                    if (ok) {
                      toast.success("Trade done.");
                      set(null);
                    } else toast.error("That trade can't go through anymore.");
                  }}
                  className="h-11 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-40"
                >
                  Make the trade
                </button>
                <button
                  type="button"
                  disabled={!offer || verdict.accept || !!verdict.blocked}
                  onClick={() => {
                    if (!offer) return;
                    const fix = whatWouldItTake(save, offer);
                    if (!fix) toast.error("Nothing reasonable from your side gets this done.");
                    else {
                      set({ to: fix.to, give: fix.give, get: fix.get });
                      toast("Added what it would take. Look it over before you accept.");
                    }
                  }}
                  className="h-11 rounded-xl border border-border text-sm font-semibold disabled:opacity-40"
                >
                  What would it take?
                </button>
              </div>
            </Panel>
          )}

          {d.get.length === 1 && d.get[0]?.kind === "player" && d.give.length === 0 && (
            <button
              type="button"
              onClick={() => setFound(findOffersFor(save, (d.get[0] as { id: string }).id))}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold"
            >
              <Search className="h-4 w-4" /> Find offers they'd take
            </button>
          )}
          {d.give.length === 1 && d.give[0]?.kind === "player" && d.get.length === 0 && (
            <button type="button" onClick={() => setShop(shopPlayer(save, (d.give[0] as { id: string }).id))} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold">
              <ArrowLeftRight className="h-4 w-4" /> See what every team would give
            </button>
          )}
          {found && (
            <Panel title="Offers they'd take">
              {found.length === 0 && <p className="text-sm text-muted-foreground">Nothing in your spare players and picks gets there. Try adding a starter or a 1st.</p>}
              <div className="space-y-2">
                {found.map((o, i) => (
                  <button key={i} type="button" onClick={() => set({ to: o.to, give: o.give, get: o.get })} className="w-full rounded-xl bg-surface-2 p-2.5 text-left text-sm">
                    <span className="text-muted-foreground">You send:</span> {o.give.map((a) => assetName(save, a)).join(", ")}
                  </button>
                ))}
              </div>
            </Panel>
          )}
          {shop && (
            <Panel title="What teams would give">
              {shop.length === 0 && <p className="text-sm text-muted-foreground">No team would give real value for him right now.</p>}
              <div className="space-y-2">
                {shop.map((x) => (
                  <button key={x.team} type="button" onClick={() => set({ to: x.team, give: x.offer.give, get: x.offer.get })} className="flex w-full items-center gap-2 rounded-xl bg-surface-2 p-2.5 text-left text-sm">
                    <TeamMark team={save.teams[x.team]} size={28} />
                    <span className="min-w-0 flex-1">{x.offer.get.map((a) => assetName(save, a)).join(", ")}</span>
                  </button>
                ))}
              </div>
            </Panel>
          )}
        </>
      )}

      {!d && <p className="px-1 text-sm text-muted-foreground">Pick a team to start a trade, or open any player's card and tap “Trade for him”.</p>}

      {leagueTrades.length > 0 && (
        <Panel title="Around the league">
          <div className="space-y-1.5 text-sm">
            {leagueTrades.map((x, i) => (
              <div key={i}>
                <span className="text-xs font-semibold text-muted-foreground">{weekLabel(x.w)} · </span>
                {x.txt}
              </div>
            ))}
          </div>
        </Panel>
      )}

      {picker && d && (
        <AssetPicker
          save={save}
          team={picker === "give" ? me : d.to}
          chosen={picker === "give" ? d.give : d.get}
          onToggle={(a) => set(picker === "give" ? { ...d, give: toggleAsset(d.give, a) } : { ...d, get: toggleAsset(d.get, a) })}
          onClose={() => setPicker(null)}
        />
      )}
    </>
  );
}

function Meter({ got, short }: { got: number; short: number }) {
  const pct = Math.max(4, Math.min(100, (got / Math.max(1, got + short)) * 100));
  return (
    <div className="h-2 w-28 overflow-hidden rounded-full bg-surface-2">
      <div className={`h-full rounded-full ${short === 0 ? "bg-success" : pct > 75 ? "bg-primary" : "bg-muted-foreground"}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function Side({ title, assets, save, onAdd, onRemove, openPlayer }: { title: string; assets: Asset[]; save: RebuildSave; onAdd: () => void; onRemove: (a: Asset) => void; openPlayer: (id: string) => void }) {
  return (
    <Panel
      title={title}
      action={
        <button type="button" onClick={onAdd} className="flex items-center gap-1 text-xs font-semibold text-primary">
          <Plus className="h-3.5 w-3.5" /> Add
        </button>
      }
    >
      {assets.length === 0 && <p className="text-sm text-muted-foreground">Nothing yet.</p>}
      <div className="space-y-1.5">
        {assets.map((a) => {
          const p = a.kind === "player" ? save.players.find((x) => x.id === a.id) : undefined;
          return (
            <div key={a.kind === "player" ? a.id : `${a.s}-${a.r}-${a.o}`} className="flex items-center gap-2 rounded-xl bg-surface-2 px-2.5 py-2">
              {p ? (
                <button type="button" onClick={() => openPlayer(p.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                  <Ovr v={p.ovr} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{p.n}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {p.p} · Age {p.age} · {fmtMoney(capHit(p.k, save.season))}
                      {p.k ? ` through ${lastSeason(p.k)}` : ""}
                    </div>
                  </div>
                </button>
              ) : (
                <span className="min-w-0 flex-1 text-sm font-semibold">{assetName(save, a)}</span>
              )}
              <button type="button" onClick={() => onRemove(a)} aria-label="Remove" className="rounded-full p-1 text-muted-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function AssetPicker({ save, team, chosen, onToggle, onClose }: { save: RebuildSave; team: number; chosen: Asset[]; onToggle: (a: Asset) => void; onClose: () => void }) {
  const [tab, setTab] = useState<"players" | "picks">("players");
  const [pos, setPos] = useState<Pos | "all">("all");
  const players = rosterOf(save, team)
    .filter((p) => p.st !== "ps" && (pos === "all" || p.p === pos))
    .sort((a, b) => b.ovr - a.ovr);
  const picks = picksOf(save, team);
  const has = (a: Asset) => chosen.some((x) => sameAsset(x, a));
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div className="flex max-h-[85dvh] w-full flex-col rounded-t-2xl border-t border-border bg-background desk:mx-auto desk:max-w-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 p-3">
          <TeamMark team={save.teams[team]} size={28} />
          <div className="flex-1 font-display text-lg">{save.teams[team]?.nick}</div>
          <button type="button" onClick={onClose} className="rounded-xl bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground">
            Done
          </button>
        </div>
        <div className="space-y-2 px-3">
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { v: "players", label: "Players" },
              { v: "picks", label: `Picks ${picks.length}` },
            ]}
          />
          {tab === "players" && (
            <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1" data-no-pull>
              {(["all", ...POSITIONS] as (Pos | "all")[]).map((k) => (
                <button key={k} type="button" onClick={() => setPos(k)} className={`h-8 shrink-0 rounded-full border px-3 text-xs font-semibold ${pos === k ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>
                  {k === "all" ? "All" : k}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="mt-2 flex-1 overflow-y-auto overscroll-contain pb-[calc(1rem+var(--safe-bottom,0px))]">
          {tab === "players" &&
            players.map((p) => {
              const a: Asset = { kind: "player", id: p.id };
              return <PickRow key={p.id} on={has(a)} onToggle={() => onToggle(a)} p={p} save={save} />;
            })}
          {tab === "picks" &&
            picks.map((pk) => {
              const a: Asset = { kind: "pick", s: pk.s, r: pk.r, o: pk.o };
              return (
                <div key={`${pk.s}-${pk.r}-${pk.o}`} className="flex items-center gap-3 border-b border-border/60 px-3 py-2.5">
                  <span className="flex-1 text-sm font-semibold">{pickLabel(save, pk)}</span>
                  <RoundToggle on={has(a)} onClick={() => onToggle(a)} />
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}

function PickRow({ p, on, onToggle, save }: { p: Player; on: boolean; onToggle: () => void; save: RebuildSave }) {
  const inj = injuryLabel(p);
  return (
    <div className="flex items-center gap-2.5 border-b border-border/60 px-3 py-2">
      <Face p={p} team={save.teams[p.t]} size={34} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{p.n}</div>
        <div className="truncate text-xs text-muted-foreground">
          {p.p} · Age {p.age} · {fmtMoney(capHit(p.k, save.season))}
          {p.k ? ` thru ${lastSeason(p.k)}` : ""}
          {inj ? ` · ${inj}` : ""}
        </div>
      </div>
      <Ovr v={p.ovr} size="sm" />
      <RoundToggle on={on} onClick={onToggle} />
    </div>
  );
}

function RoundToggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={on ? "Remove" : "Add"} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${on ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>
      {on ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
    </button>
  );
}

// ---------------------------------------------------------------- free agents

function AgentsView({ save, update, openPlayer }: { save: RebuildSave; update: Update; openPlayer: (id: string) => void }) {
  const [tab, setTab] = useState<"fa" | "waivers">("fa");
  const [pos, setPos] = useState<Pos | "all">("all");
  const me = save.team;
  const sheet = capSheet(save, me);
  const list = useMemo(() => freeAgents(save).filter((p) => pos === "all" || p.p === pos), [save, pos, save.tx.length, save.updated]);
  const order = waiverOrder(save);
  const mySpot = order.indexOf(me) + 1;
  return (
    <>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { v: "fa", label: "Free agents" },
          { v: "waivers", label: `Waivers ${save.waivers.length}` },
        ]}
      />
      <div className="flex items-center justify-between rounded-xl bg-surface px-3 py-2 text-sm">
        <span className="text-muted-foreground">Cap space</span>
        <span className="font-semibold tabular-nums">{fmtMoney(sheet.space)}</span>
        <span className="text-muted-foreground">Roster</span>
        <span className="font-semibold tabular-nums">
          {sheet.active}/53 · PS {sheet.ps}/{PS_MAX}
        </span>
      </div>

      {tab === "fa" && (
        <>
          <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1" data-no-pull>
            {(["all", ...POSITIONS] as (Pos | "all")[]).map((k) => (
              <button key={k} type="button" onClick={() => setPos(k)} className={`h-8 shrink-0 rounded-full border px-3 text-xs font-semibold ${pos === k ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>
                {k === "all" ? "All" : k}
              </button>
            ))}
          </div>
          <p className="px-1 text-xs text-muted-foreground">In-season signings are one-year deals; you only pay the weeks that are left. Full free agency opens in the offseason.</p>
          <div className="overflow-hidden rounded-2xl border border-border">
            {list.slice(0, 80).map((p, i) => {
              const inj = injuryLabel(p);
              return (
                <div key={p.id} className={`flex items-center gap-2.5 px-3 py-2 ${i % 2 ? "bg-surface" : "bg-background"}`}>
                  <button type="button" onClick={() => openPlayer(p.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                    <Ovr v={p.ovr} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{p.n}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {p.p} · Age {p.age} · asks {fmtMoney(askOf(p, save))}
                        {inj ? ` · ${inj}` : ""}
                      </div>
                    </div>
                  </button>
                  {p.exp <= 9 && (
                    <button type="button" onClick={() => act(update, (s) => signFreeAgent(s, p.id, s.team, { ps: true }), `${p.n} joins the practice squad.`)} className="h-8 rounded-lg border border-border px-2 text-xs font-semibold">
                      PS
                    </button>
                  )}
                  <button type="button" onClick={() => act(update, (s) => signFreeAgent(s, p.id), `Signed ${p.n}.`)} className="h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground">
                    Sign
                  </button>
                </div>
              );
            })}
            {list.length === 0 && <div className="p-4 text-sm text-muted-foreground">No free agents here.</div>}
          </div>
        </>
      )}

      {tab === "waivers" && (
        <>
          <p className="px-1 text-xs text-muted-foreground">Claims settle when you play the week. Worst record claims first — you're #{mySpot} in line. A claimed player brings his contract with him.</p>
          <div className="overflow-hidden rounded-2xl border border-border">
            {save.waivers.map((w, i) => {
              const p = save.players.find((x) => x.id === w.id);
              if (!p) return null;
              const claimed = save.claims.includes(p.id);
              return (
                <div key={w.id} className={`flex items-center gap-2.5 px-3 py-2 ${i % 2 ? "bg-surface" : "bg-background"}`}>
                  <button type="button" onClick={() => openPlayer(p.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                    <Ovr v={p.ovr} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{p.n}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {p.p} · from {save.teams[w.from]?.ab} · {fmtMoney(capHit(p.k, save.season))}
                      </div>
                    </div>
                  </button>
                  {w.from !== me && (
                    <button
                      type="button"
                      onClick={() => act(update, (s) => toggleClaim(s, p.id), claimed ? "Claim removed." : "Claim in.")}
                      className={`h-8 rounded-lg px-3 text-xs font-semibold ${claimed ? "bg-success text-success-foreground" : "bg-primary text-primary-foreground"}`}
                    >
                      {claimed ? "Claimed" : "Claim"}
                    </button>
                  )}
                </div>
              );
            })}
            {save.waivers.length === 0 && <div className="p-4 text-sm text-muted-foreground">Nobody is on waivers right now.</div>}
          </div>
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------- moves

function MovesView({ save, openPlayer }: { save: RebuildSave; openPlayer: (id: string) => void }) {
  const [mine, setMine] = useState(true);
  const list = save.tx.filter((x) => !mine || x.t.includes(save.team)).slice(-150).reverse();
  return (
    <>
      <Segmented
        value={mine ? "mine" : "all"}
        onChange={(v) => setMine(v === "mine")}
        options={[
          { v: "mine", label: "My team" },
          { v: "all", label: "Whole league" },
        ]}
      />
      <div className="overflow-hidden rounded-2xl border border-border">
        {list.map((x, i) => (
          <button key={i} type="button" disabled={!x.ids?.length} onClick={() => x.ids?.[0] && openPlayer(x.ids[0])} className={`block w-full px-3 py-2 text-left text-sm ${i % 2 ? "bg-surface" : "bg-background"}`}>
            <span className="text-xs font-semibold text-muted-foreground">
              {x.s} · {weekLabel(x.w)} ·{" "}
            </span>
            {x.txt}
          </button>
        ))}
        {list.length === 0 && <div className="p-4 text-sm text-muted-foreground">No moves yet.</div>}
      </div>
    </>
  );
}
