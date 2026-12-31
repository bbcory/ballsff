/**
 * Rebuild — the trade desk. Pick a partner (you see what they need and what they're trying to do),
 * build both sides, and before you send it the screen shows what the deal does: how close they are
 * to yes and why, your cap this year and next, what changes on your depth chart, and whether it
 * gives them what they need. Rules: lib/rebuild/trade.ts. Impact facts: lib/rebuild/insight.ts.
 */
import { useArrival } from "./use-arrival";
import { useEffect, useMemo, useRef, useState } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { toast } from "sonner";
import { ArrowLeftRight, Check, Plus, Search, X } from "lucide-react";
import { capHit, fmtMoney, lastSeason } from "@/lib/rebuild/contracts";
import { record } from "@/lib/rebuild/hq";
import { bestRooms, leagueRooms, NEED_LABEL, ordinal, schemeFit, slotOn, teamNeeds, teamStrengths, tradeImpact, weakestRooms, type Room } from "@/lib/rebuild/insight";
import { capSheetNow, injuryLabel } from "@/lib/rebuild/office";
import { phaseOf, tradeStatus } from "@/lib/rebuild/phase";
import { POSITIONS } from "@/lib/rebuild/positions";
import { rosterOf, standings, weekLabel, type RebuildSave } from "@/lib/rebuild/season";
import { closeness, evaluate, executeTrade, findOffersFor, GM_LABEL, GM_NOTE, gmStyle, pickLabel, picksOf, pickValue, shopPlayer, teamMode, whatWouldItTake, type Asset, type Offer } from "@/lib/rebuild/trade";
import { reasonsFor } from "@/lib/rebuild/trade-why";
import type { Pos } from "@/lib/rebuild/types";
import { dealOffer, decodeDeal, encodeDeal, sameAsset, toggleAsset, type Deal } from "./deal";
import { pickWord, tradeAsk } from "@/lib/rebuild/trade-ask";
import { sure } from "./sure";
import { Chips, Segmented, TeamMark, lastName } from "./kit";
import { celebrate, Cta, Flag, Ghost, Plate, PlayerRow, SecLink, Section } from "./ui";
import { stampOf } from "./use-save";

type Update = (fn: (s: RebuildSave) => void) => void;

function assetName(save: RebuildSave, a: Asset): string {
  if (a.kind === "player") {
    const p = save.players.find((x) => x.id === a.id);
    return p ? `${p.p} ${p.n}` : "Player";
  }
  return `${pickLabel(save, a)} round pick (${save.teams[a.o]?.ab ?? ""})`;
}

const MODE: Record<string, string> = { contend: "Contending", rebuild: "Rebuilding", middle: "In the middle" };

export function TradeView({ save, update, openPlayer, deal, setDeal }: { save: RebuildSave; update: Update; openPlayer: (id: string) => void; deal: string | undefined; setDeal: (d: string | undefined) => void }) {
  const arrive = useArrival(update);
  const me = save.team;
  const d: Deal | null = decodeDeal(deal);
  const status = tradeStatus(save);
  // The new look: every team at once until one is picked, then the row with him in sight.
  const [poster] = useState(arcadeOn);
  const row = useRef<HTMLDivElement>(null);
  const to = d?.to;
  useEffect(() => {
    if (poster && to !== undefined) row.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [poster, to]);
  const [picker, setPicker] = useState<"give" | "get" | null>(null);
  const [found, setFound] = useState<Offer[] | null>(null);
  const [shop, setShop] = useState<{ team: number; offer: Offer }[] | null>(null);
  const set = (next: Deal | null) => {
    setFound(null);
    setShop(null);
    setDeal(next ? encodeDeal(next) : undefined);
  };
  const rooms = useMemo(() => leagueRooms(save), [save, stampOf(save)]);
  const offer = d ? dealOffer(me, d) : null;
  const live = !!offer && (offer.give.length > 0 || offer.get.length > 0);
  const verdict = offer && live ? evaluate(save, offer) : null;
  const why = !verdict ? [] : arcadeOn() ? reasonsFor(verdict) : verdict.reasons;
  const impact = useMemo(() => (offer && live ? tradeImpact(save, offer, rooms) : null), [save, deal, rooms]); // eslint-disable-line react-hooks/exhaustive-deps
  const year = phaseOf(save).leagueYear;
  const leagueTrades = save.tx.filter((x) => x.k === "trade" && x.s === save.season).slice(-8).reverse();

  return (
    <>
      <div className="rb-alert text-sm" data-tone={status.open ? "team" : "bad"}>
        <span className="min-w-0 flex-1">{status.text}</span>
      </div>

      <Section title="Trade with">
        <div ref={row} className={poster && !d ? "ps-paper ps-pad ps-teams" : poster ? "ps-paper ps-team-row flex gap-1 overflow-x-auto p-1.5 [scrollbar-width:none]" : "-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none]"} data-no-pull data-no-swipe-back>
          {save.teams.map((t, i) =>
            i === me ? null : (
              <button key={t.ab} type="button" aria-label={t.n} aria-pressed={d?.to === i} onClick={() => set({ to: i, give: d?.to === i ? d.give : [], get: d?.to === i ? d.get : [] })} className={`shrink-0 pb-1.5 ${d?.to === i ? "border-b-[3px] border-foreground" : "border-b-[3px] border-transparent opacity-70"}`}>
                <TeamMark team={t} size={38} />
                {poster && <b>{t.ab}</b>}
              </button>
            ),
          )}
        </div>
        {d && rooms[d.to] && <PartnerBrief save={save} t={d.to} rooms={rooms[d.to] as Record<Pos, Room>} />}
        {!d && <p className="ps-note mt-1 text-sm text-muted-foreground">Pick a team to see what they need and start a deal. You can also open any player and tap “Trade for him”.</p>}
      </Section>

      {d && (
        <>
          <Side title="You send" year={year} assets={d.give} save={save} onAdd={() => setPicker("give")} onRemove={(a) => set({ ...d, give: d.give.filter((x) => !sameAsset(x, a)) })} openPlayer={openPlayer} />
          <Side title={`You get from the ${save.teams[d.to]?.nick}`} year={year} incoming assets={d.get} save={save} onAdd={() => setPicker("get")} onRemove={(a) => set({ ...d, get: d.get.filter((x) => !sameAsset(x, a)) })} openPlayer={openPlayer} />

          {verdict && (
            <Section title="Their answer">
              <div className="rb-board rb-board-cut px-3 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className={`font-display text-2xl leading-none ${verdict.blocked ? "text-destructive" : verdict.accept ? "text-success" : ""}`}>{verdict.blocked ? "Can't happen" : closeness(verdict)}</div>
                  {!verdict.blocked && <ValueMeter got={verdict.theyGet} short={verdict.short} />}
                </div>
                {verdict.blocked ? (
                  <p className="mt-2 text-sm text-destructive">{verdict.blocked}</p>
                ) : (
                  why.length > 0 && (
                    <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                      {why.slice(0, 4).map((r) => (
                        <li key={r} className="flex gap-2">
                          <i className="mt-2 h-px w-2 shrink-0 bg-muted-foreground" aria-hidden />
                          <span>{r}</span>
                        </li>
                      ))}
                    </ul>
                  )
                )}
              </div>
            </Section>
          )}

          {impact && (
            <Section title="What it does to you">
              <div className="ps-paper ps-pad grid grid-cols-2 gap-x-4">
                {impact.cap.map((c) => {
                  const delta = c.after - c.before;
                  return (
                    <div key={c.year} className="min-w-0">
                      <div className="text-[11px] font-semibold text-muted-foreground">{c.year} cap space</div>
                      <div className={`rb-num mt-1 text-[1.7rem] ${c.after < 0 ? "text-destructive" : ""}`}>{fmtMoney(c.after)}</div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        {delta === 0 ? "No change" : `${delta > 0 ? "+" : "−"}${fmtMoney(Math.abs(delta))} · was ${fmtMoney(c.before)}`}
                      </div>
                    </div>
                  );
                })}
              </div>
              {impact.rooms.length > 0 && (
                <div className="rb-list mt-3">
                  {impact.rooms.map((r) => {
                    const up = r.after > r.before;
                    const same = Math.round(r.after) === Math.round(r.before);
                    return (
                      <div key={r.pos} className="flex items-start gap-2.5 py-2">
                        <span className="rb-pos mt-0.5" data-tone={same ? undefined : up ? "team" : "hurt"}>
                          {r.pos}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline gap-1.5">
                            <span className="rb-num text-lg text-muted-foreground">{Math.round(r.before)}</span>
                            <span className="text-xs text-muted-foreground">to</span>
                            <span className={`rb-num text-lg ${same ? "" : up ? "text-success" : "text-destructive"}`}>{Math.round(r.after)}</span>
                            <span className="text-[11px] text-muted-foreground">starters average</span>
                          </span>
                          <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{r.text}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
              {impact.theirNeeds.some((n) => n.filledBy) && (
                <p className="ps-note mt-2 text-xs text-muted-foreground">
                  {impact.theirNeeds
                    .filter((n) => n.filledBy)
                    .map((n) => `${n.filledBy?.n} fills their ${n.room.need === "hole" ? "hole" : "thin spot"} at ${n.room.pos}`)
                    .join(". ")}
                  . That's worth more to them than his rating alone.
                </p>
              )}
              <p className="ps-note mt-1 text-xs text-muted-foreground">
                Active roster after the deal: {impact.rosterAfter}.
              </p>
            </Section>
          )}

          {verdict && (
            <div className="mt-4 space-y-2">
              <Cta
                disabled={!verdict.accept || !offer}
                onClick={async () => {
                  if (!offer) return;
                  const word = (a: Asset) => (a.kind === "pick" ? pickWord(a.s, save.season, a.r) : lastName(save.players.find((p) => p.id === a.id)?.n ?? "him"));
                  if (!(await sure(() => tradeAsk(offer.give.map(word), offer.get.map(word)), "Trade"))) return;
                  const got = offer.get.map((a) => assetName(save, a)).join(", ");
                  let ok = false;
                  update((s) => {
                    ok = executeTrade(s, offer);
                  });
                  if (ok) {
                    celebrate({ tag: "Traded", title: got || "Deal done", sub: `With the ${save.teams[offer.to]?.nick}` });
                    arrive(offer.get.flatMap((a) => (a.kind === "player" ? [a.id] : [])));
                    set(null);
                  } else toast.error("That trade can't go through anymore.");
                }}
              >
                Make the trade
              </Cta>
              <Ghost
                className="w-full"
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
              >
                What would it take?
              </Ghost>
            </div>
          )}

          {d.get.length === 1 && d.get[0]?.kind === "player" && d.give.length === 0 && (
            <Ghost className="mt-3 w-full" icon={Search} onClick={() => setFound(findOffersFor(save, (d.get[0] as { id: string }).id))}>
              Find offers they'd take
            </Ghost>
          )}
          {d.give.length === 1 && d.give[0]?.kind === "player" && d.get.length === 0 && (
            <Ghost className="mt-3 w-full" icon={ArrowLeftRight} onClick={() => setShop(shopPlayer(save, (d.give[0] as { id: string }).id))}>
              See what every team would give
            </Ghost>
          )}
          {found && (
            <Section title="Offers they'd take">
              {found.length === 0 && <p className="ps-note text-sm text-muted-foreground">Nothing in your spare players and picks gets there. Try adding a starter or a 1st.</p>}
              <div className="rb-list">
                {found.map((o, i) => (
                  <button key={i} type="button" onClick={() => set({ to: o.to, give: o.give, get: o.get })} className="block w-full py-2.5 text-left text-sm active:bg-surface-2/60">
                    <span className="text-muted-foreground">You send </span>
                    <span className="font-semibold">{o.give.map((a) => assetName(save, a)).join(", ")}</span>
                  </button>
                ))}
              </div>
            </Section>
          )}
          {shop && (
            <Section title="What teams would give">
              {shop.length === 0 && <p className="ps-note text-sm text-muted-foreground">No team would give real value for him right now.</p>}
              <div className="rb-list">
                {shop.map((x) => (
                  <button key={x.team} type="button" onClick={() => set({ to: x.team, give: x.offer.give, get: x.offer.get })} className="flex w-full items-center gap-2.5 py-2.5 text-left text-sm active:bg-surface-2/60">
                    <TeamMark team={save.teams[x.team]} size={28} />
                    <span className="min-w-0 flex-1 font-semibold">{x.offer.get.map((a) => assetName(save, a)).join(", ")}</span>
                  </button>
                ))}
              </div>
            </Section>
          )}
        </>
      )}

      {leagueTrades.length > 0 && (
        <Section title="Trades around the league">
          <div className="rb-list text-sm">
            {leagueTrades.map((x, i) => (
              <div key={i} className="py-2 leading-snug">
                <span className="mr-1.5 text-[11px] font-semibold text-muted-foreground">{x.w <= 0 ? "Offseason" : weekLabel(x.w)}</span>
                {x.txt}
              </div>
            ))}
          </div>
        </Section>
      )}

      {picker && d && (
        <AssetPicker
          save={save}
          team={picker === "give" ? me : d.to}
          other={picker === "give" ? d.to : me}
          rooms={rooms}
          chosen={picker === "give" ? d.give : d.get}
          onToggle={(a) => set(picker === "give" ? { ...d, give: toggleAsset(d.give, a) } : { ...d, get: toggleAsset(d.get, a) })}
          onClose={() => setPicker(null)}
        />
      )}
    </>
  );
}

/** Who you're dealing with: what they're trying to do, what they need, what they can spare. */
function PartnerBrief({ save, t, rooms }: { save: RebuildSave; t: number; rooms: Record<Pos, Room> }) {
  const team = save.teams[t];
  const needs = teamNeeds(rooms, 3);
  const strong = teamStrengths(rooms, 3);
  const style = gmStyle(save, t);
  const sheet = capSheetNow(save, t);
  const r = standings(save)[t];
  return (
    <div className="rb-board mt-2 px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        <TeamMark team={team} size={34} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-xl leading-none">{team?.n}</div>
          <div className="mt-1 text-xs text-muted-foreground">
            {record(r)} · {MODE[teamMode(save, t)]} · {fmtMoney(sheet.space)} of {sheet.year} cap space
          </div>
        </div>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-x-4 border-t border-border/70 pt-2">
        <div>
          <div className="text-[11px] font-semibold text-muted-foreground">{needs.length ? "They need" : "No hole. Weakest at"}</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {needs.length ? needs.map((n) => <Flag key={n.pos} tone={n.need === "hole" ? "bad" : "gold"}>{`${n.pos} · ${n.need === "set" ? ordinal(n.rank) : NEED_LABEL[n.need].toLowerCase()}`}</Flag>) : weakestRooms(rooms).map((n) => <Flag key={n.pos}>{`${n.pos} · ${ordinal(n.rank)}`}</Flag>)}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold text-muted-foreground">{strong.length ? "They're strong at" : "Best rooms"}</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {strong.length ? strong.map((n) => <Flag key={n.pos} tone="good">{`${n.pos} · ${ordinal(n.rank)}`}</Flag>) : bestRooms(rooms).map((n) => <Flag key={n.pos}>{`${n.pos} · ${ordinal(n.rank)}`}</Flag>)}
          </div>
        </div>
      </div>
      <p className="mt-2 text-xs leading-snug text-muted-foreground">
        <span className="font-semibold text-foreground">{GM_LABEL[style]} GM.</span> {GM_NOTE[style]}
      </p>
    </div>
  );
}

/** How much of what they want is on the table. Full = they say yes. */
function ValueMeter({ got, short }: { got: number; short: number }) {
  const pct = Math.max(4, Math.min(100, (got / Math.max(1, got + short)) * 100));
  return (
    <div className="w-28 shrink-0">
      <div className="ps-bar h-2 bg-surface-2">
        <div className="h-full" style={{ width: `${pct}%`, background: short === 0 ? "var(--success)" : pct > 75 ? "var(--primary)" : "var(--muted-foreground)" }} />
      </div>
      <div className="mt-0.5 text-right text-[10px] text-muted-foreground">{short === 0 ? "Enough value" : `${Math.round(pct)}% of the way`}</div>
    </div>
  );
}

function Side({ title, assets, save, year, incoming, onAdd, onRemove, openPlayer }: { title: string; assets: Asset[]; save: RebuildSave; year: number; incoming?: boolean; onAdd: () => void; onRemove: (a: Asset) => void; openPlayer: (id: string) => void }) {
  return (
    <Section
      title={title}
      action={
        <SecLink onClick={onAdd}>
          <Plus className="mr-0.5 h-3.5 w-3.5" /> Add
        </SecLink>
      }
    >
      {assets.length === 0 && (
        <button type="button" onClick={onAdd} className="ps-empty w-full border border-dashed border-border py-4 text-sm text-muted-foreground active:bg-surface-2/60">
          Nothing yet. Tap to add players or picks.
        </button>
      )}
      <div className="rb-list">
        {assets.map((a) => {
          const p = a.kind === "player" ? save.players.find((x) => x.id === a.id) : undefined;
          const slot = p && incoming ? slotOn(save, save.team, p) : null;
          return (
            <div key={a.kind === "player" ? a.id : `${a.s}-${a.r}-${a.o}`} className="flex items-center gap-1">
              <div className="min-w-0 flex-1">
                {p ? (
                  <PlayerRow
                    p={p}
                    team={save.teams[p.t]}
                    sub={
                      <span className="ps-wrap block truncate">
                        Age {p.age} · {fmtMoney(capHit(p.k, year))}
                        {p.k ? ` thru ${lastSeason(p.k)}` : ""}
                        {slot ? ` · ${low(slot.label)}` : ""}
                      </span>
                    }
                    right={<Plate v={p.ovr} />}
                    onClick={() => openPlayer(p.id)}
                  />
                ) : (
                  <div className="flex items-center gap-2.5 py-2.5">
                    <span className="rb-pos" data-tone="gold">
                      Pick
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{assetName(save, a)}</span>
                  </div>
                )}
              </div>
              <button type="button" onClick={() => onRemove(a)} aria-label="Remove from the deal" className="flex h-10 w-9 shrink-0 items-center justify-center text-muted-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function AssetPicker({ save, team, other, rooms, chosen, onToggle, onClose }: { save: RebuildSave; team: number; other: number; rooms: Record<Pos, Room>[]; chosen: Asset[]; onToggle: (a: Asset) => void; onClose: () => void }) {
  const [tab, setTab] = useState<"players" | "picks">("players");
  const [pos, setPos] = useState<Pos | "all" | "need">("all");
  const year = phaseOf(save).leagueYear;
  const mine = team === save.team;
  // What the side receiving these players needs: that's what makes one of them worth more in this deal.
  const wants = rooms[other] ? teamNeeds(rooms[other] as Record<Pos, Room>, 4).map((r) => r.pos) : [];
  const players = rosterOf(save, team)
    .filter((p) => p.st !== "ps" && (pos === "all" || (pos === "need" ? wants.includes(p.p) : p.p === pos)))
    .sort((a, b) => b.ovr - a.ovr);
  const picks = picksOf(save, team);
  const has = (a: Asset) => chosen.some((x) => sameAsset(x, a));
  const topPick = Math.max(1, ...picks.map((pk) => pickValue(save, pk)));
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div className="ps-paper ps-picker flex max-h-[88dvh] w-full flex-col border-t-2 border-[var(--tm-ink)] bg-background desk:mx-auto desk:max-w-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2.5 p-3">
          <TeamMark team={save.teams[team]} size={30} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-xl leading-none">{mine ? "Your players and picks" : save.teams[team]?.nick}</div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">{chosen.length} in the deal</div>
          </div>
          <button type="button" onClick={onClose} className="h-10 bg-foreground px-5 text-sm font-semibold text-background">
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
            <Chips
              value={pos}
              onChange={setPos}
              options={[{ v: "all", label: "All" }, ...(wants.length ? [{ v: "need" as const, label: mine ? "What they need" : "What you need" }] : []), ...POSITIONS.map((k) => ({ v: k, label: k }))]}
            />
          )}
        </div>
        <div className="mt-1 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(1rem+var(--safe-bottom,0px))]">
          {tab === "players" && (
            <div className="rb-list">
              {players.map((p) => {
                const a: Asset = { kind: "player", id: p.id };
                const inj = injuryLabel(p);
                // For their players: the role he'd have with you. For yours: whether you can spare him.
                const slot = mine ? slotOn(save, team, p) : slotOn(save, save.team, p);
                const fit = mine ? null : schemeFit(save, save.team, p);
                const note = mine ? (slot.starter ? "starter for you" : "depth for you") : `${low(slot.label)}${fit && fit.f >= 1 ? ` · ${fit.label.toLowerCase()}` : fit && fit.f <= -2 ? " · poor scheme fit" : ""}`;
                return (
                  <div key={p.id} className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <PlayerRow
                        p={p}
                        team={save.teams[p.t]}
                        tone={wants.includes(p.p) ? "gold" : undefined}
                        sub={
                          <>
                            <span className="block truncate">
                              Age {p.age} · {fmtMoney(capHit(p.k, year))}
                              {p.k ? ` thru ${lastSeason(p.k)}` : ""}
                              {inj ? ` · ${inj}` : ""}
                            </span>
                            <span className={`ps-wrap block truncate ${!mine && slot.starter ? "text-foreground" : ""}`}>{cap1(note)}</span>
                          </>
                        }
                        right={<Plate v={p.ovr} />}
                      />
                    </div>
                    <SquareToggle on={has(a)} onClick={() => onToggle(a)} />
                  </div>
                );
              })}
              {players.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Nobody at this position.</p>}
            </div>
          )}
          {tab === "picks" && (
            <div className="rb-list">
              {picks.map((pk) => {
                const a: Asset = { kind: "pick", s: pk.s, r: pk.r, o: pk.o };
                const v = pickValue(save, pk);
                return (
                  <div key={`${pk.s}-${pk.r}-${pk.o}`} className="flex items-center gap-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">
                        {pickLabel(save, pk)} round{pk.o !== team ? ` · from ${save.teams[pk.o]?.ab}` : ""}
                      </span>
                      {/* Value against this team's best pick, on the same scale trades are judged on. */}
                      <span className="ps-bar mt-1 block h-1 w-full max-w-40 bg-surface-2">
                        <i className="block h-full bg-primary" style={{ width: `${Math.max(3, (v / topPick) * 100)}%` }} />
                      </span>
                    </span>
                    <SquareToggle on={has(a)} onClick={() => onToggle(a)} />
                  </div>
                );
              })}
              {picks.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No picks to trade.</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Lower case for the middle of a line. (The new look keeps the position as it is: "starts at QB".) */
const low = (s: string) => (arcadeOn() ? s.charAt(0).toLowerCase() + s.slice(1) : s.toLowerCase());
const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function SquareToggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={on ? "Remove from the deal" : "Add to the deal"} aria-pressed={on} className={`ps-small ps-in flex h-10 w-10 shrink-0 items-center justify-center border ${on ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
      {on ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
    </button>
  );
}
