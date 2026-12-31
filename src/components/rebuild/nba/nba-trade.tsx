/**
 * Rebuild NBA — the trade desk: offers on your desk, the deal you're building, the league
 * office's check in plain words, the other team's answer with its reasons, "what would it
 * take", and shopping a player around the league.
 */
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { askConfirm } from "@/components/confirm-host";
import { Sheet } from "../kit";
import { Empty, Flag, Ghost } from "../ui";
import { Hard } from "../hard";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { plainWhy } from "@/lib/rebuild/nba/plain";
import { NbBadge, NbCta, NbLink, NbRow, NbSection, NbTabs, ps } from "./nba-ui";
import { PeopleOffers } from "./nba-friends";
import { useFriends } from "./use-nba-friends";
import type { NbaUpdate } from "./use-nba-save";
import { levels, ZONE_NAME, zoneOf } from "@/lib/rebuild/nba/cba";
import { recordOf } from "@/lib/rebuild/nba/league";
import { payroll } from "@/lib/rebuild/nba/office";
import { byId, pickKey, rosterOf, salaryIn, yearsLeft, type NbaSave, type TradeOffer } from "@/lib/rebuild/nba/save";
import { acceptOffer, answer, assetLabel, checkDeal, dealText, executeDeal, isPickKey, offerDeal, parseDeal, pickOf, shopPlayer, tradesOpen, untouchable, whatWouldItTake, type Deal } from "@/lib/rebuild/nba/trade";
import { money, type NPlayer } from "@/lib/rebuild/nba/types";
import { projectedPick, setSlot } from "@/lib/rebuild/nba/value";

const MODE_LINE = {
  contend: "Trying to win now. They pay for players who help this season and think less of picks.",
  middle: "In the middle. They'll listen on almost anyone at a fair price.",
  rebuild: "Rebuilding. They want picks and young players, and think less of veterans.",
} as const;
const MODE_WORD = { contend: "Win now", middle: "In the middle", rebuild: "Rebuilding" } as const;

interface Props {
  save: NbaSave;
  update: NbaUpdate;
  openPlayer: (id: string) => void;
  openTeam: (t: number) => void;
  deal: string | undefined;
  setDeal: (d: string | undefined) => void;
}

/** Where a payroll stands, in the new look's words: no "apron" until he taps for it. */
const ZONE_PLAIN = { room: "Room under the cap", over: "Over the salary cap", tax: "Pays luxury tax", apron1: "Very high payroll", apron2: "Highest payroll" } as const;
const ZONE_WORD = { apron1: "nba.apron1", apron2: "nba.apron2", tax: "nba.tax" } as const;
const zoneName = (z: keyof typeof ZONE_PLAIN) => (arcadeOn() ? ZONE_PLAIN[z] : ZONE_NAME[z]);
function ZoneMark({ z }: { z: keyof typeof ZONE_PLAIN }) {
  return arcadeOn() && z in ZONE_WORD ? <Hard w={ZONE_WORD[z as keyof typeof ZONE_WORD]} /> : null;
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((k) => b.includes(k));
const baseOf = (k: string) => k.split(":").slice(0, 4).join(":");
const protOf = (k: string) => Number(/:p(\d+)$/.exec(k)?.[1] ?? 0);

export function TradeDesk({ save, update, openPlayer, openTeam, deal, setDeal }: Props) {
  const focusOffer = deal && /^\d+$/.test(deal) ? Number(deal) : undefined;
  const d = parseDeal(save, focusOffer === undefined ? deal : undefined);
  const [picker, setPicker] = useState<"give" | "get" | "team" | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [shop, setShop] = useState<{ id: string; list: ReturnType<typeof shopPlayer> } | null>(null);
  const open = tradesOpen(save);
  const partner = d.b >= 0 ? save.teams[d.b] : undefined;
  const set = (next: Deal) => {
    setHint(null);
    setDeal(next.b < 0 && !next.give.length ? undefined : dealText(next));
  };
  const toggle = (side: "give" | "get", k: string) => {
    const list = side === "give" ? d.give : d.get;
    const has = list.some((x) => baseOf(x) === baseOf(k));
    const next = has ? list.filter((x) => baseOf(x) !== baseOf(k)) : [...list, k];
    set(side === "give" ? { ...d, give: next } : { ...d, get: next });
  };
  const hasBoth = d.b >= 0 && d.give.length > 0 && d.get.length > 0;
  const chk = d.b >= 0 ? checkDeal(save, d) : null;
  const standing = save.offers.find((o) => o.from === d.b && sameSet(o.give, d.get) && sameSet(o.want, d.give));
  // Another person runs that team: the deal goes to him, not to the computer.
  const friends = useFriends();
  const gm = friends && d.b >= 0 ? friends.view.gms.find((g) => g.team === d.b) : undefined;
  const ans = !gm && hasBoth && chk?.ok ? (standing ? { yes: true, gets: 1, gives: 1, why: [standing.why, "This is the offer they made. They'll do it as it stands."] } : answer(save, d)) : null;
  const wantPlayers = d.get.filter((k) => !isPickKey(k));

  const make = async () => {
    if (!partner || !chk?.ok || !ans?.yes) return;
    const ok = await askConfirm({
      title: `Make this trade with the ${partner.n}?`,
      description: `You send ${d.give.map((k) => assetLabel(save, k)).join(", ")}. You get ${d.get.map((k) => assetLabel(save, k)).join(", ")}. It can't be undone.`,
      confirmLabel: "Make the trade",
      cancelLabel: "Not yet",
    });
    if (!ok) return;
    update((s) => executeDeal(s, d), ["deal", d]);
    toast.success(`Trade made with the ${partner.n}`);
    setShop(null);
    setDeal(undefined);
  };
  const take = () => {
    const r = whatWouldItTake(save, d.b, wantPlayers);
    if ("deal" in r) {
      setHint("This is the smallest package of yours they'd say yes to. Change anything you like.");
      setDeal(dealText(r.deal));
    } else setHint(r.why);
  };

  return (
    <div>
      {!open && (
        <div className={`mb-4 border-l-2 border-warning py-1 pl-3 text-sm${ps("ps-paper nb-paper nb-note")}`}>
          <b>{save.phase === "reg" ? "The trade deadline has passed." : "Trades are closed during the playoffs."}</b>
          <span className="block text-[12px] text-muted-foreground">You can still build a deal to see what it would take. Trades open again after the season.</span>
        </div>
      )}

      {save.offers.length > 0 && (
        <NbSection title={arcadeOn() ? "Offers to you" : "On your desk"}>
          <div className="space-y-3">
            {save.offers.map((o) => (
              <OfferCard key={o.id} save={save} o={o} focus={o.id === focusOffer} update={update} edit={() => set(offerDeal(save, o))} />
            ))}
          </div>
        </NbSection>
      )}

      <PeopleOffers save={save} goTrade={() => window.scrollTo({ top: 0 })} />

      <NbSection title="Build a deal" action={d.b >= 0 || d.give.length ? <NbLink onClick={() => (setHint(null), setShop(null), setDeal(undefined))}>Clear</NbLink> : undefined}>
        <button type="button" onClick={() => setPicker("team")} className="flex w-full items-center gap-3 rounded-md border border-border px-3 py-2.5 text-left active:bg-surface-2">
          <NbBadge team={partner} size={36} />
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Trading with</span>
            <span className="block truncate text-base font-semibold">{partner ? `${partner.city} ${partner.n}` : "Pick a team"}</span>
          </span>
          <span className="text-xs font-semibold text-[var(--tm-ink)]">{partner ? "Change" : "Choose"}</span>
        </button>
        {partner && (
          <p className="mt-2 text-[12px] leading-snug text-muted-foreground">
            <button type="button" className="font-semibold text-foreground underline decoration-border underline-offset-2" onClick={() => openTeam(d.b)}>
              {recordOf(save, d.b)}
            </button>{" "}
            · {MODE_LINE[save.fo[d.b]!.mode]} {zoneName(zoneOf(payroll(save, d.b), levels(save.cap)))}.<ZoneMark z={zoneOf(payroll(save, d.b), levels(save.cap))} />
          </p>
        )}

        <Side save={save} title="You send" keys={d.give} mine onAdd={() => setPicker("give")} onRemove={(k) => toggle("give", k)} openPlayer={openPlayer} onProtect={(k) => set({ ...d, give: d.give.map((x) => (x === k ? nextProtection(x) : x)) })} />
        <Side save={save} title={partner ? `You get from the ${partner.n}` : "You get"} keys={d.get} onAdd={partner ? () => setPicker("get") : undefined} onRemove={(k) => toggle("get", k)} openPlayer={openPlayer} />

        {hint && <p className="mt-3 border-l-2 border-[var(--tm-ink)] py-0.5 pl-3 text-[13px] leading-snug"><Why line={hint} /></p>}

        {d.b < 0 && d.give.filter((k) => !isPickKey(k)).length === 1 && (
          <div className="mt-3">
            <Ghost
              className="w-full"
              onClick={() => {
                const id = d.give.find((k) => !isPickKey(k))!;
                setShop({ id, list: shopPlayer(save, id) });
              }}
            >
              See who wants {byId(save, d.give.find((k) => !isPickKey(k)))?.n}
            </Ghost>
          </div>
        )}
      </NbSection>

      {shop && <ShopResults save={save} shop={shop} use={(deal) => (setShop(null), set(deal))} />}

      {chk && (d.give.length > 0 || d.get.length > 0) && (
        <NbSection title={arcadeOn() ? "Do the salaries work?" : "League office"}>
          {chk.sides.map((s, i) => {
            const lv = levels(save.cap);
            return (
              <div key={i} className={i ? "mt-3 border-t border-border pt-3" : ""}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold">{s.t === save.team ? "You" : save.teams[s.t]!.n}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {arcadeOn() ? "Total salaries" : "Payroll"} {money(s.before)} → <b className="text-foreground">{money(s.after)}</b>
                  </span>
                </div>
                <div className="mt-1 grid grid-cols-3 gap-2 text-center">
                  <Money label={arcadeOn() ? "Salary going out" : "Sends"} v={s.out} />
                  <Money label={arcadeOn() ? "Salary coming in" : "Takes back"} v={s.in} bad={!s.ok} />
                  <Money label={arcadeOn() ? "Most allowed in" : "Could take"} v={Math.max(0, s.limit)} />
                </div>
                {(s.out > 0 || s.in > 0) && <p className="mt-1.5 text-[12px] leading-snug text-muted-foreground">{arcadeOn() ? plainWhy(s.rule).t : s.rule}</p>}
                {zoneOf(s.after, lv) !== zoneOf(s.before, lv) && <p className="mt-1 text-[12px] font-semibold">Ends up: {zoneName(zoneOf(s.after, lv)).toLowerCase()}.<ZoneMark z={zoneOf(s.after, lv)} /></p>}
              </div>
            );
          })}
          <ul className="mt-3 space-y-1.5">
            {chk.blocks.map((b, i) => (
              <li key={`b${i}`} className="flex items-start gap-2 text-[13px] leading-snug">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-destructive" />
                <span><Why line={b} /></span>
              </li>
            ))}
            {chk.notes.map((b, i) => (
              <li key={`n${i}`} className="flex items-start gap-2 text-[13px] leading-snug text-muted-foreground">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-warning" />
                <span><Why line={b} /></span>
              </li>
            ))}
            {chk.ok && (
              <li className="flex items-start gap-2 text-[13px] font-semibold leading-snug">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-success" />
                <span>The league office would approve this.</span>
              </li>
            )}
          </ul>
        </NbSection>
      )}

      {ans && partner && (
        <NbSection title={`The ${partner.n}'s answer`}>
          <div className="font-display text-3xl leading-none" style={{ color: ans.yes ? "var(--success)" : "var(--destructive)" }}>
            {ans.yes ? "They'd do it" : "They say no"}
          </div>
          {!standing && <Scale gets={ans.gets} gives={ans.gives} team={partner.n} />}
          <ul className="mt-3 space-y-1.5">
            {ans.why.map((w, i) => (
              <li key={i} className="text-[13px] leading-snug">
                <Why line={w} />
              </li>
            ))}
          </ul>
          {"ask" in ans && ans.ask && <p className="mt-2 border-l-2 border-[var(--tm-ink)] py-0.5 pl-3 text-[13px] font-semibold leading-snug">{ans.ask}</p>}
        </NbSection>
      )}

      {d.b >= 0 && (
        <div className="mt-5 space-y-2">
          {gm && friends ? (
            <NbCta
              disabled={!open || !hasBoth || !chk?.ok || !!friends.busy}
              sub={!hasBoth ? "Both teams have to send something" : !chk?.ok ? "The league office wouldn't allow it yet" : `${gm.name} decides`}
              onClick={async () => {
                if (!(await friends.offer(d))) return;
                toast.success(`Offer sent to ${gm.name}`);
                setDeal(undefined);
              }}
            >
              {friends.busy ?? "Send the offer"}
            </NbCta>
          ) : (
          <NbCta onClick={() => void make()} disabled={!open || !chk?.ok || !ans?.yes} sub={!hasBoth ? "Both teams have to send something" : !chk?.ok ? "The league office wouldn't allow it yet" : !ans?.yes ? "They haven't said yes" : undefined}>
            Make the trade
          </NbCta>
          )}
          {!gm && <Ghost className="w-full" disabled={!wantPlayers.length} onClick={take}>
            What would it take?
          </Ghost>}
          {!gm && !wantPlayers.length && <p className="text-center text-[11px] text-muted-foreground">Add a player you want and they'll name a price.</p>}
        </div>
      )}

      <Block save={save} update={update} openPlayer={openPlayer} shopIt={(id) => setShop({ id, list: shopPlayer(save, id) })} />

      {picker === "team" && (
        <Sheet title="Trade with" onClose={() => setPicker(null)}>
          <ul className="nb-list">
            {save.teams
              .map((t, i) => ({ t, i }))
              .filter((x) => x.i !== save.team)
              .sort((a, b) => a.t.n.localeCompare(b.t.n))
              .map(({ t, i }) => (
                <li key={i}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 py-2.5 text-left"
                    onClick={() => {
                      set({ ...d, b: i, get: [] });
                      setPicker(null);
                    }}
                  >
                    <NbBadge team={t} size={30} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{t.n}</span>
                      <span className="block text-[11px] text-muted-foreground">
                        {recordOf(save, i)} · {zoneName(zoneOf(payroll(save, i), levels(save.cap)))}
                      </span>
                    </span>
                    <Flag tone={save.fo[i]!.mode === "contend" ? "gold" : undefined}>{MODE_WORD[save.fo[i]!.mode]}</Flag>
                  </button>
                </li>
              ))}
          </ul>
        </Sheet>
      )}
      {(picker === "give" || picker === "get") && <AssetPicker save={save} t={picker === "give" ? save.team : d.b} chosen={picker === "give" ? d.give : d.get} toggle={(k) => toggle(picker, k)} onClose={() => setPicker(null)} />}
    </div>
  );
}

/** First-round picks you send can carry protection: tap to step through the choices. */
function nextProtection(k: string): string {
  const steps = [0, 4, 10, 14];
  const next = steps[(steps.indexOf(protOf(k)) + 1) % steps.length] ?? 0;
  return next ? `${baseOf(k)}:p${next}` : baseOf(k);
}

function Money({ label, v, bad }: { label: string; v: number; bad?: boolean }) {
  return (
    <div>
      <div className={`nb-num text-xl ${bad ? "text-destructive" : ""}`}>{money(v)}</div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}

/** How the other team weighs the two sides, as bars (their scale, no numbers). */
function Scale({ gets, gives, team }: { gets: number; gives: number; team: string }) {
  const top = Math.max(gets, gives, 0.01);
  const w = (v: number) => `${Math.max(3, Math.round((Math.max(0, v) / top) * 100))}%`;
  return (
    <div className="mt-3 space-y-1.5">
      <div>
        <div className="flex justify-between text-[11px] text-muted-foreground">
          <span>What they'd get</span>
          {gets < 0 && <span>They see it as a cost</span>}
        </div>
        <div className="h-2.5 rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-[var(--tm-ink)]" style={{ width: w(gets) }} />
        </div>
      </div>
      <div>
        <div className="text-[11px] text-muted-foreground">What they'd give up</div>
        <div className="h-2.5 rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-foreground/55" style={{ width: w(gives) }} />
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground">Both bars are how the {team} value things, which isn't always how you do.</p>
    </div>
  );
}

function Side({ save, title, keys, mine, onAdd, onRemove, onProtect, openPlayer }: { save: NbaSave; title: string; keys: string[]; mine?: boolean; onAdd: (() => void) | undefined; onRemove: (k: string) => void; onProtect?: (k: string) => void; openPlayer: (id: string) => void }) {
  const sal = keys.reduce((s, k) => s + (isPickKey(k) ? 0 : salaryIn(byId(save, k)!, save.season)), 0);
  return (
    <div className="mt-4">
      <div className="flex items-baseline justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</span>
        {sal > 0 && <span className="text-[11px] text-muted-foreground">{money(sal)} in salary</span>}
      </div>
      <ul className="nb-list">
        {keys.map((k) => {
          const remove = (
            <button type="button" aria-label="Remove" onClick={(e) => (e.stopPropagation(), onRemove(k))} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-surface-2">
              <X className="h-4 w-4" />
            </button>
          );
          if (isPickKey(k)) {
            const pk = pickOf(save, k);
            if (!pk) return null;
            const set = setSlot(save, pk);
            const slot = projectedPick(save, pk.o, pk.y);
            return (
              <li key={k} className="flex items-center gap-2.5 py-2">
                <span className="nb-pos">{pk.r === 1 ? "1st" : "2nd"}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{assetLabel(save, k)}</span>
                  <span className="block text-[11px] text-muted-foreground">{set ? `${save.season} draft, ${pk.r === 1 ? "first" : "second"} round` : pk.y === save.season ? `Looks like pick ${slot + (pk.r === 2 ? 30 : 0)} right now` : `Too far off to call (around ${slot <= 10 ? "the top 10" : slot <= 20 ? "the middle" : "the 20s"} today)`}</span>
                </span>
                {mine && pk.r === 1 && pk.o === save.team && onProtect && (
                  <button type="button" onClick={() => onProtect(k)} className="h-8 shrink-0 rounded border border-border px-2 text-[11px] font-semibold">
                    {protOf(k) ? (arcadeOn() ? `Kept if top ${protOf(k)}` : `Top-${protOf(k)} protected`) : arcadeOn() ? "Keep if it lands high" : "Add protection"}
                  </button>
                )}
                {mine && pk.r === 1 && pk.o === save.team && onProtect && arcadeOn() && <Hard w="nba.protect" />}
                {remove}
              </li>
            );
          }
          const p = byId(save, k);
          if (!p) return null;
          return (
            <li key={k}>
              <NbRow p={p} team={save.teams[p.t]} size={32} sub={`${p.age} · ${money(salaryIn(p, save.season))} · ${yearsLeft(p, save.season)} yr${yearsLeft(p, save.season) === 1 ? "" : "s"} left`} onClick={() => openPlayer(p.id)} right={remove} />
            </li>
          );
        })}
      </ul>
      {onAdd ? (
        <button type="button" onClick={onAdd} className="mt-1 flex h-10 w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-border text-sm font-semibold text-muted-foreground active:bg-surface-2">
          <Plus className="h-4 w-4" />
          {arcadeOn() ? "Add a player or draft pick" : "Add a player or pick"}
        </button>
      ) : (
        keys.length === 0 && <p className="py-2 text-[12px] text-muted-foreground">{arcadeOn() ? "Choose a team first." : "Pick a team first."}</p>
      )}
    </div>
  );
}

function AssetPicker({ save, t, chosen, toggle, onClose }: { save: NbaSave; t: number; chosen: string[]; toggle: (k: string) => void; onClose: () => void }) {
  const [tab, setTab] = useState<"players" | "picks">("players");
  const team = save.teams[t];
  const mine = t === save.team;
  const players = rosterOf(save, t)
    .filter((p) => p.c)
    .sort((a, b) => b.ovr - a.ovr);
  const picks = save.picks.filter((p) => p.t === t && !p.sw && !setSlot(save, p)?.used && p.y >= save.season && p.y <= save.season + 7).sort((a, b) => a.y - b.y || a.r - b.r);
  const has = (k: string) => chosen.some((x) => baseOf(x) === k);
  const tick = (on: boolean) => <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${on ? "border-[var(--tm-ink)] bg-[var(--tm-ink)] text-[var(--tm-on)]" : "border-border text-transparent"}`}>✓</span>;
  return (
    <Sheet title={mine ? "Your players and picks" : (team?.n ?? "")} onClose={onClose}>
      <NbTabs
        value={tab}
        onChange={setTab}
        options={[
          { v: "players", label: "Players", count: players.length },
          { v: "picks", label: "Picks", count: picks.length },
        ]}
      />
      <ul className="nb-list pt-2">
        {tab === "players" &&
          players.map((p) => {
            const stuck = p.c?.k === "tw" || p.c?.k === "d10";
            return (
              <li key={p.id}>
                <NbRow
                  p={p}
                  team={team}
                  size={32}
                  dim={stuck}
                  sub={`${p.age} · ${money(salaryIn(p, save.season))} · ${yearsLeft(p, save.season)} yr${yearsLeft(p, save.season) === 1 ? "" : "s"}`}
                  note={stuck ? "Two-way and 10-day players can't be traded." : !mine && untouchable(save, p) ? "They're building around him. It would take a huge offer." : p.c?.ntc ? <>{arcadeOn() ? "He can say no to a trade." : "Has a no-trade clause."}<Hard w="nba.ntc" /></> : undefined}
                  onClick={stuck ? undefined : () => toggle(p.id)}
                  right={tick(has(p.id))}
                />
              </li>
            );
          })}
        {tab === "picks" &&
          picks.map((pk) => {
            const k = pickKey(pk);
            return (
              <li key={k}>
                <button type="button" className="flex w-full items-center gap-2.5 py-2.5 text-left" onClick={() => toggle(k)}>
                  <span className="nb-pos">{pk.r === 1 ? "1st" : "2nd"}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{assetLabel(save, k)}</span>
                    {pk.fz && <span className="block text-[11px] text-destructive">{arcadeOn() ? "This pick can't be traded" : "Frozen by the second-apron penalty"}<Hard w="nba.apron2" /></span>}
                  </span>
                  {tick(has(k))}
                </button>
              </li>
            );
          })}
        {tab === "picks" && picks.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No picks to trade.</li>}
      </ul>
      <div className="sticky bottom-0 mt-3 bg-background pt-2">
        <NbCta onClick={onClose}>Done</NbCta>
      </div>
    </Sheet>
  );
}

/** Why a trade can't be made: plainly in the arcade look, with the hard word behind its "?"; otherwise the rule's own line. */
function Why({ line }: { line: string }) {
  if (!arcadeOn()) return <>{line}</>;
  const p = plainWhy(line);
  return <>{p.t}{p.w && <Hard w={p.w} />}</>;
}

function OfferCard({ save, o, focus, update, edit }: { save: NbaSave; o: TradeOffer; focus: boolean; update: NbaUpdate; edit: () => void }) {
  const team = save.teams[o.from]!;
  const d = offerDeal(save, o);
  const chk = checkDeal(save, d);
  const mine = chk.sides[0];
  const left = Math.max(0, o.until - save.day);
  const names = (keys: string[]) => keys.map((k) => assetLabel(save, k)).join(", ");
  const pass = () =>
    update((s) => {
      s.offers = s.offers.filter((x) => x.id !== o.id);
      s.inbox = s.inbox.filter((i) => !(i.k === "offer" && i.ref === String(o.id)));
    }, ["offerNo", o.id]);
  const accept = async () => {
    const ok = await askConfirm({ title: `Accept the ${team.n}'s offer?`, description: `You send ${names(o.want)}. You get ${names(o.give)}. It can't be undone.`, confirmLabel: "Accept", cancelLabel: "Not yet" });
    if (!ok) return;
    let why: string | undefined;
    update((s) => {
      const r = acceptOffer(s, o.id);
      if (!r.ok) why = r.why ?? "The deal no longer works.";
      else s.inbox = s.inbox.filter((i) => !(i.k === "offer" && i.ref === String(o.id)));
      return r.ok;
    }, ["offerYes", o.id]);
    if (why) toast.error(why);
    else toast.success(`Trade made with the ${team.n}`);
  };
  return (
    <div className={`rounded-md border p-3 ${focus ? "border-[var(--tm-ink)]" : "border-border"}`}>
      <div className="flex items-center gap-2.5">
        <NbBadge team={team} size={30} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold leading-snug">{o.why}</span>
          <span className="block text-[11px] text-muted-foreground">{left === 0 ? "Expires today" : `Good for ${left} more day${left === 1 ? "" : "s"}`}</span>
        </span>
      </div>
      <dl className="mt-2.5 grid grid-cols-[4.2rem_1fr] gap-x-2 gap-y-1 text-[13px] leading-snug">
        <dt className="text-muted-foreground">You get</dt>
        <dd>
          {o.give.map((k) => (
            <AssetLine key={k} save={save} k={k} />
          ))}
        </dd>
        <dt className="text-muted-foreground">You send</dt>
        <dd>
          {o.want.map((k) => (
            <AssetLine key={k} save={save} k={k} />
          ))}
        </dd>
        <dt className="text-muted-foreground">{arcadeOn() ? "Salaries" : "Payroll"}</dt>
        <dd>
          {money(mine.before)} → {money(mine.after)}
        </dd>
      </dl>
      {!chk.ok && <p className="mt-2 text-[12px] text-destructive">{chk.blocks[0]}</p>}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <button type="button" disabled={!chk.ok} onClick={() => void accept()} className="h-10 rounded-md bg-[var(--tm-ink)] text-sm font-semibold text-[var(--tm-on)] disabled:opacity-40">
          Accept
        </button>
        <Ghost onClick={edit} className="!min-h-10">
          Change it
        </Ghost>
        <Ghost onClick={pass} className="!min-h-10">
          Pass
        </Ghost>
      </div>
    </div>
  );
}

/** One asset on one line: a player with his rating, age and salary, or a pick. */
function AssetLine({ save, k }: { save: NbaSave; k: string }) {
  const p = isPickKey(k) ? undefined : byId(save, k);
  return (
    <span className="block">
      <b>{assetLabel(save, k)}</b>
      {p && (
        <span className="text-muted-foreground">
          {" "}
          {p.p} · {p.ovr} · age {p.age} · {money(salaryIn(p, save.season))}
        </span>
      )}
    </span>
  );
}

function ShopResults({ save, shop, use }: { save: NbaSave; shop: { id: string; list: ReturnType<typeof shopPlayer> }; use: (d: Deal) => void }) {
  const p = byId(save, shop.id);
  if (!p) return null;
  return (
    <NbSection title={`Who wants ${p.n}`}>
      {shop.list.length === 0 ? (
        <Empty title="No takers right now" hint={p.c?.ntc ? "His no-trade clause keeps teams away." : `No team can make the money and the value work for ${money(salaryIn(p, save.season))} a year. Ask again closer to the deadline, or attach a pick.`} />
      ) : (
        <ul className="space-y-2.5">
          {shop.list.map((x, i) => {
            const team = save.teams[x.deal.a]!;
            return (
              <li key={i} className="rounded-md border border-border p-3">
                <div className="flex items-center gap-2.5">
                  <NbBadge team={team} size={28} />
                  <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">{x.why}</span>
                  {i === 0 && <Flag tone="gold">Best offer</Flag>}
                </div>
                <div className="mt-2 text-[13px] leading-snug">
                  <span className="text-[11px] text-muted-foreground">They'd send</span>
                  {x.deal.give.map((k) => (
                    <AssetLine key={k} save={save} k={k} />
                  ))}
                </div>
                <Ghost className="mt-2.5 w-full !min-h-10" onClick={() => use({ a: save.team, b: x.deal.a, give: x.deal.get, get: x.deal.give })}>
                  Open this deal
                </Ghost>
              </li>
            );
          })}
        </ul>
      )}
    </NbSection>
  );
}

/** The trade block: players you've told the league are available. Teams call more often about them. */
function Block({ save, update, openPlayer, shopIt }: { save: NbaSave; update: NbaUpdate; openPlayer: (id: string) => void; shopIt: (id: string) => void }) {
  const [adding, setAdding] = useState(false);
  const fo = save.fo[save.team]!;
  const ids = fo.block ?? [];
  const players = ids.map((id) => byId(save, id)).filter((p): p is NPlayer => !!p && p.t === save.team);
  const flip = (id: string) =>
    update((s) => {
      const f = s.fo[s.team]!;
      const cur = f.block ?? [];
      f.block = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    }, "desk");
  const team = save.teams[save.team]!;
  return (
    <NbSection title={arcadeOn() ? "Players you are offering" : "Your trade block"} action={<NbLink onClick={() => setAdding(true)}>Edit</NbLink>}>
      {players.length === 0 ? (
        <p className="text-[13px] leading-snug text-muted-foreground">{arcadeOn() ? "Nobody yet. List a player here and teams call about him more often." : "Nobody's on it. Put a player on the block and teams call about him more often."}</p>
      ) : (
        <ul className="nb-list">
          {players.map((p) => (
            <li key={p.id}>
              <NbRow
                p={p}
                team={team}
                size={32}
                sub={`${p.age} · ${money(salaryIn(p, save.season))} · ${yearsLeft(p, save.season)} yr${yearsLeft(p, save.season) === 1 ? "" : "s"}`}
                onClick={() => openPlayer(p.id)}
                right={
                  <button type="button" onClick={(e) => (e.stopPropagation(), shopIt(p.id))} className="h-8 shrink-0 rounded border border-border px-2.5 text-xs font-semibold">
                    Shop him
                  </button>
                }
              />
            </li>
          ))}
        </ul>
      )}
      {adding && (
        <Sheet title={arcadeOn() ? "Players you are offering" : "Trade block"} onClose={() => setAdding(false)}>
          <ul className="nb-list">
            {rosterOf(save, save.team)
              .filter((p) => p.c && p.c.k !== "tw" && p.c.k !== "d10")
              .sort((a, b) => b.ovr - a.ovr)
              .map((p) => (
                <li key={p.id}>
                  <NbRow p={p} team={team} size={32} sub={`${p.age} · ${money(salaryIn(p, save.season))}`} onClick={() => flip(p.id)} right={<Flag tone={ids.includes(p.id) ? "gold" : undefined}>{ids.includes(p.id) ? (arcadeOn() ? "Offered" : "On the block") : arcadeOn() ? "Not offered" : "Not listed"}</Flag>} />
                </li>
              ))}
          </ul>
        </Sheet>
      )}
    </NbSection>
  );
}
