/**
 * Rebuild NBA — free agents and the terms sheet (signing a free agent or extending your own
 * player). Every limit the sheet enforces comes from the cap rules; every "he'd say yes at"
 * number comes from the same scoring the player uses to decide.
 */
import { byName, searching } from "@/lib/rebuild/name-search";
import { useState } from "react";
import { toast } from "sonner";
import { Chips, Sheet, NameSearch } from "../kit";
import { celebrate, Empty, Flag, Ghost } from "../ui";
import { Hard } from "../hard";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { NbCta, NbLink, NbRow, NbSection } from "./nba-ui";
import type { NbaUpdate } from "./use-nba-save";
import { DAY, levels, maxSalary, minSalary, TWO_WAY_SLOTS, ZONE_NAME, zoneOf } from "@/lib/rebuild/nba/cba";
import { askScaleOn, interest, lastSalary, offerExtension, priceFor, roleFor, setOffer, signNow, talkState, type Offer } from "@/lib/rebuild/nba/market";
import { capSheet, payroll, rosterLimit, seasonShare, signOptions, WAY_NAME, type SignWay } from "@/lib/rebuild/nba/office";
import { FA_DAYS } from "@/lib/rebuild/nba/offseason";
import { byId, freeAgents, lastYear, rosterOf, salaryIn, type NbaSave } from "@/lib/rebuild/nba/save";
import { money, type NPlayer, type NPos } from "@/lib/rebuild/nba/types";
import { askOf } from "@/lib/rebuild/nba/value";

const ROLE = ["", "your best player", "your second-best player", "a starter", "a starter", "a starter", "your sixth man", "in the rotation", "in the rotation", "at the end of the rotation", "deep on the bench"];
export const roleText = (rank: number) => ROLE[rank] ?? "out of the rotation";

/** Are free agents hearing bids day by day right now (the summer signing period)? */
const bidding = (save: NbaSave) => save.phase === "off" && save.off?.step === "fa" && (save.off.faDay ?? 0) <= FA_DAYS;

export function AgentsView({ save, update, openPlayer, deal, setDeal }: { save: NbaSave; update: NbaUpdate; openPlayer: (id: string) => void; deal: string | undefined; setDeal: (d: string | undefined) => void }) {
  const [pos, setPos] = useState<"all" | NPos>("all");
  const [sort, setSort] = useState<"ovr" | "ask" | "age" | "pot">("ovr");
  const [more, setMore] = useState(30);
  const [q, setQ] = useState("");
  const sheet = capSheet(save, save.team);
  const lv = sheet.lv;
  // (A name typed looks through everybody, whatever position is picked.)
  const pool = searching(q) ? byName(freeAgents(save), q) : freeAgents(save).filter((p) => pos === "all" || p.p === pos || p.p2 === pos);
  const key = (p: NPlayer) => (sort === "ovr" ? -p.ovr : sort === "ask" ? -askOf(save, p).sal : sort === "age" ? p.age : -p.pot);
  const list = [...pool].sort((a, b) => key(a) - key(b) || b.ovr - a.ovr);
  const target = deal?.startsWith("fa:") ? byId(save, deal.slice(3)) : undefined;
  const standing = save.off?.offers ?? [];
  // The mid-level money you could actually put in front of someone today (same numbers the terms sheet uses).
  const sample = freeAgents(save)[0];
  const ways = sample ? signOptions(save, save.team, sample).filter((o) => !o.why && (o.way === "mle" || o.way === "taxmle" || o.way === "roommle")) : [];
  const mid = ways.sort((a, b) => b.max - a.max)[0];
  const std = sheet.std;
  return (
    <div>
      <NbSection title="What you have to spend">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <div className={`nb-num text-2xl ${sheet.room > 0 ? "" : "text-muted-foreground"}`}>{sheet.room > 0 ? money(sheet.room) : "None"}</div>
            <div className="text-[10px] text-muted-foreground">Cap room</div>
          </div>
          <div>
            <div className={`nb-num text-2xl ${mid ? "" : "text-muted-foreground"}`}>{mid ? money(mid.max) : "None"}</div>
            <div className="text-[10px] text-muted-foreground">{mid ? WAY_NAME[mid.way] : "Mid-level"}</div>
          </div>
          <div>
            <div className={`nb-num text-2xl ${std >= rosterLimit(save) ? "text-destructive" : ""}`}>
              {std}
              <span className="text-base text-muted-foreground">/{rosterLimit(save)}</span>
            </div>
            <div className="text-[10px] text-muted-foreground">Roster spots used</div>
          </div>
        </div>
        <p className="mt-2 text-[12px] leading-snug text-muted-foreground">
          {ZONE_NAME[sheet.zone]}. {sheet.room > 0 ? "You can sign anyone whose first-year salary fits in your room." : arcadeOn() ? "Over the cap you can still sign: a set amount once a season, minimum deals, and your own players." : "Over the cap you sign players with exceptions (the mid-level, the bi-annual), minimum deals, or your own free agents' rights."}{sheet.room <= 0 && <Hard w="nba.exception" />} Two-way slots<Hard w="nba.twoway" />: {sheet.tw} of {TWO_WAY_SLOTS} used.
        </p>
      </NbSection>

      {bidding(save) && (
        <NbSection title={(save.off?.faDay ?? 0) === 0 ? "Before the market opens" : `Signing period, day ${save.off?.faDay} of ${FA_DAYS}`}>
          <p className="text-[13px] leading-snug">
            {(save.off?.faDay ?? 0) === 0 ? "Teams can talk but nobody signs yet. Put your offers in now and players answer when the market opens." : "Players hear every team's offer each day and the best ones sign first. Asking prices come down as the days pass."} Move the days along from Home.
          </p>
          {standing.length > 0 && (
            <ul className="nb-list mt-2">
              {standing.map((o) => {
                const p = byId(save, o.id);
                if (!p) return null;
                return (
                  <li key={o.id}>
                    <NbRow
                      p={p}
                      size={32}
                      sub={`Your offer: ${o.y.length} year${o.y.length === 1 ? "" : "s"}, ${money(o.y[0]!)} to start`}
                      onClick={() => setDeal(`fa:${p.id}`)}
                      right={
                        <button type="button" className="h-8 shrink-0 rounded border border-border px-2.5 text-xs font-semibold" onClick={(e) => (e.stopPropagation(), update((s) => setOffer(s, p.id, null), ["bid", p.id, null]))}>
                          Pull it
                        </button>
                      }
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </NbSection>
      )}

      <NbSection title="Free agents" action={<span className="text-[11px] text-muted-foreground">{pool.length} available</span>}>
        <NameSearch className="mb-1.5" value={q} onChange={(v) => (setQ(v), setMore(30))} />
        <Chips
          value={pos}
          onChange={setPos}
          options={[
            { v: "all", label: "All" },
            { v: "PG", label: "PG" },
            { v: "SG", label: "SG" },
            { v: "SF", label: "SF" },
            { v: "PF", label: "PF" },
            { v: "C", label: "C" },
          ]}
        />
        <Chips
          className="mt-1.5"
          value={sort}
          onChange={setSort}
          options={[
            { v: "ovr", label: "Best now" },
            { v: "pot", label: "Most upside" },
            { v: "ask", label: "Asking most" },
            { v: "age", label: "Youngest" },
          ]}
        />
        {list.length === 0 ? (
          <div className="mt-3">
            <Empty title={searching(q) ? "Nobody unsigned by that name" : "Nobody at that position"} />
          </div>
        ) : (
          <ul className="nb-list mt-1">
            {list.slice(0, more).map((p) => {
              const ask = askOf(save, p);
              const role = roleFor(save, save.team, p);
              const mine = p.own === save.team || p.rfa === save.team;
              const theirs = p.rfa !== undefined && p.rfa !== save.team ? save.teams[p.rfa] : undefined;
              const cheap = ask.sal <= minSalary(save.cap, p.exp) * 1.15;
              return (
                <li key={p.id}>
                  <NbRow
                    p={p}
                    size={34}
                    tag={mine ? <Flag tone="gold">{p.rfa === save.team ? "Yours to match" : "Your rights"}</Flag> : theirs ? <Flag>Restricted</Flag> : undefined}
                    sub={`${p.age} · ${cheap ? "minimum deal" : `asks ${money(ask.sal)}, ${ask.years} yr${ask.years === 1 ? "" : "s"}`}`}
                    note={`He'd be ${roleText(role.rank)} here.${theirs ? ` The ${theirs.n} can match any offer.` : ""}`}
                    onClick={() => openPlayer(p.id)}
                    right={
                      <button type="button" onClick={(e) => (e.stopPropagation(), setDeal(`fa:${p.id}`))} className="h-8 shrink-0 rounded bg-foreground px-3 text-xs font-semibold text-background">
                        Offer
                      </button>
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
        {list.length > more && (
          <div className="mt-2 text-center">
            <NbLink onClick={() => setMore(more + 40)}>Show more</NbLink>
          </div>
        )}
      </NbSection>
      {target && target.t === -1 && <TermsSheet save={save} p={target} mode="sign" update={update} onClose={() => setDeal(undefined)} />}
    </div>
  );
}

// ---------------------------------------------------------------- the terms sheet

const step = (v: number) => Math.round(v / 50) * 50;

export function TermsSheet({ save, p, mode, update, onClose }: { save: NbaSave; p: NPlayer; mode: "sign" | "extend"; update: NbaUpdate; onClose: () => void }) {
  const own = p.own === save.team || p.rfa === save.team;
  const share = seasonShare(save);
  const ask = askOf(save, p);
  const talk = mode === "extend" ? talkState(save, p) : null;
  const options = mode === "sign" ? signOptions(save, save.team, p, { own, prev: lastSalary(p) }) : [];
  const extras: { way: SignWay; why?: string }[] =
    mode === "sign" && save.phase !== "off"
      ? [
          { way: "tw", ...(p.exp > 3 ? { why: "Two-way deals are for players with three seasons or fewer." } : rosterOf(save, save.team).filter((x) => x.r === "tw").length >= TWO_WAY_SLOTS ? { why: "All three two-way slots are full." } : {}) },
          { way: "d10", ...(save.phase !== "reg" || save.day < DAY.tenDay ? { why: "10-day deals open on January 5." } : {}) },
        ]
      : [];
  const usable = options.filter((o) => !o.why && o.max >= minSalary(save.cap, p.exp) * share - 5);
  const best = usable.find((o) => o.way !== "min" && Math.min(maxSalary(save.cap, p.exp), o.max / share) >= ask.sal * 0.8) ?? usable.find((o) => o.way !== "min") ?? usable[0];
  const [way, setWay] = useState<SignWay>(mode === "extend" ? "bird" : ask.sal <= minSalary(save.cap, p.exp) * 1.15 ? "min" : (best?.way ?? "min"));
  const opt = options.find((o) => o.way === way);
  const flat = way === "min" || way === "tw" || way === "d10";
  const floor = minSalary(save.cap, p.exp);
  const top = mode === "extend" ? talk!.max : flat ? floor : Math.max(floor, Math.min(maxSalary(save.cap, p.exp), Math.floor((opt?.max ?? floor) / share)));
  const maxYears = mode === "extend" ? talk!.years : way === "tw" || way === "d10" ? 1 : way === "min" ? 2 : (opt?.years ?? 1);
  const [years, setYears] = useState(Math.min(ask.years, maxYears));
  const [first, setFirst] = useState(step(Math.min(top, Math.max(floor, ask.sal))));
  const [option, setOption] = useState<"none" | "P" | "T">("none");
  const [reply, setReply] = useState<{ why: string; counter?: number | undefined } | null>(null);
  const y = Math.min(years, maxYears);
  const f = flat ? floor : Math.min(top, Math.max(floor, first));
  const scale = mode === "extend" ? (p.mo >= 55 ? 0.95 : p.mo >= 40 ? 1.02 : 1.15) : save.phase === "off" ? askScaleOn(save.off?.faDay ?? 1) : 0.8;
  const price = flat ? floor : priceFor(save, save.team, p, y, way, scale);
  const reachable = price <= top + 5;
  const feel = interest(save, save.team, p);
  const role = roleFor(save, save.team, p);
  const lv = levels(save.cap);
  const hit = mode === "extend" ? 0 : Math.round(f * (way === "d10" ? 10 / 174 : way === "tw" ? 0 : share));
  const payNow = payroll(save, save.team);
  const startSeason = mode === "extend" ? lastYear(p) + 1 : save.season;
  const nextPay = mode === "extend" ? payroll(save, save.team, startSeason) - salaryIn(p, startSeason) + f : payNow + hit;
  const nextLv = mode === "extend" ? levels(Math.round(save.cap * 1.07 ** (startSeason - save.season))) : lv;
  const total = flat ? f : Array.from({ length: y }, (_, i) => f * (1 + (way === "bird" && p.bird >= 2 ? 0.08 : 0.05) * i)).reduce((s, v) => s + v, 0);
  const wait = mode === "sign" && bidding(save) && !flat;

  const pickWay = (w: SignWay) => {
    setWay(w);
    setReply(null);
  };
  const send = () => {
    const o: Offer = { first: f, years: y, way, ...(option !== "none" && y >= 2 && !flat ? { opt: option } : {}) };
    if (wait) {
      update((s) => setOffer(s, p.id, o), ["bid", p.id, o]);
      toast.success(`Offer in to ${p.n}. He answers when the day moves on.`);
      onClose();
      return;
    }
    let r: { ok: boolean; why?: string; counter?: number | undefined } = { ok: false };
    const ext = { first: f, years: y, ...(o.opt ? { opt: o.opt } : {}) };
    update(
      (s) => {
        r = mode === "extend" ? offerExtension(s, p.id, ext) : signNow(s, p.id, o);
        return r.ok;
      },
      mode === "extend" ? ["extend", p.id, ext] : ["sign", p.id, o],
    );
    if (r.ok) {
      celebrate({ tag: mode === "extend" ? "Extended" : "Signed", title: p.n, sub: flat ? WAY_NAME[way] : `${y} year${y === 1 ? "" : "s"}, ${money(total)}`, tone: "team" });
      onClose();
    } else setReply({ why: r.why ?? "He said no.", counter: r.counter });
  };

  return (
    <Sheet title={mode === "extend" ? `Extend ${p.n}` : `Offer ${p.n}`} onClose={onClose}>
      <NbRow p={p} team={p.t >= 0 ? save.teams[p.t] : undefined} size={40} sub={`${p.age} · ${p.exp === 0 ? "rookie" : `${p.exp} season${p.exp === 1 ? "" : "s"}`}`} note={mode === "extend" ? `Signed through ${lastYear(p) - 1}-${String(lastYear(p)).slice(2)}. New years start after that.` : `He'd be ${roleText(role.rank)} here, around ${role.minutes} minutes a night.`} />

      {mode === "extend" && talk && !talk.can ? (
        <p className="mt-3 border-l-2 border-warning py-0.5 pl-3 text-sm leading-snug">{talk.why}</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-3 border-y border-border py-3">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">He's asking</div>
              <div className="nb-num text-2xl">{money(ask.sal)}</div>
              <div className="text-[11px] text-muted-foreground">
                a year, {ask.years} year{ask.years === 1 ? "" : "s"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">How he feels about you</div>
              <div className="nb-num text-2xl">{feel.score >= 68 ? "Wants in" : feel.score >= 52 ? "Open" : feel.score >= 38 ? "Lukewarm" : "Cold"}</div>
              <div className="text-[11px] leading-snug text-muted-foreground">{feel.why[0] ?? "Money will decide it."}</div>
            </div>
          </div>
          {feel.why.length > 1 && (
            <ul className="mt-2 space-y-0.5 text-[12px] leading-snug text-muted-foreground">
              {feel.why.slice(1).map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}

          {mode === "sign" && (
            <div className="mt-4">
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">How you sign him</div>
              <ul className="space-y-1.5">
                {[...options.map((o) => ({ way: o.way, why: o.why, max: o.max, cost: o.cost })), ...extras.map((e) => ({ way: e.way, why: e.why, max: 0, cost: undefined }))].map((o) => {
                  const on = way === o.way;
                  return (
                    <li key={o.way}>
                      <button type="button" disabled={!!o.why} onClick={() => pickWay(o.way)} className={`flex w-full items-start gap-2.5 rounded-md border px-3 py-2 text-left ${on ? "border-[var(--tm-ink)]" : "border-border"} ${o.why ? "opacity-50" : ""}`}>
                        <span className={`mt-1 h-3.5 w-3.5 shrink-0 rounded-full border-2 ${on ? "border-[var(--tm-ink)] bg-[var(--tm-ink)]" : "border-muted-foreground"}`} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-semibold">{WAY_NAME[o.way]}</span>
                            {o.max > 0 && !o.why && <span className="shrink-0 text-[11px] text-muted-foreground">{o.way === "min" ? money(o.max) : share < 0.97 ? `${money(o.max)} left this season` : `up to ${money(Math.min(maxSalary(save.cap, p.exp), o.max))}`}</span>}
                          </span>
                          {(o.why ?? o.cost) && <span className="block text-[11px] leading-snug text-muted-foreground">{o.why ?? o.cost}</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {!flat && (
            <div className="mt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">First-year salary</span>
                <span className="nb-num text-3xl">{money(f)}</span>
              </div>
              <input type="range" aria-label="First-year salary" min={floor} max={Math.max(floor + 50, top)} step={50} value={f} onChange={(e) => (setFirst(Number(e.target.value)), setReply(null))} className="mt-1 w-full accent-[var(--tm-ink)]" />
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>{money(floor)} minimum</span>
                <span>{money(top)} is the most this way</span>
              </div>
              <div className="mt-1 text-[11px] leading-snug text-muted-foreground">
                {mode === "sign" && share < 0.97 ? `That's the full-season rate. He's paid for the ${Math.round(share * 100)}% of the season that's left, so ${money(hit)} counts now.` : ""}
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Years</span>
                <div className="flex gap-1">
                  {Array.from({ length: maxYears }, (_, i) => i + 1).map((n) => (
                    <button key={n} type="button" onClick={() => (setYears(n), setReply(null))} className={`h-9 w-9 rounded-md border text-sm font-semibold ${y === n ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              {y >= 2 && (
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Last year</span>
                  <div className="flex gap-1">
                    {(
                      [
                        ["none", "Guaranteed"],
                        ["P", "His option"],
                        ["T", "Your option"],
                      ] as const
                    ).map(([k, label]) => (
                      <button key={k} type="button" onClick={() => (setOption(k), setReply(null))} className={`h-9 rounded-md border px-2.5 text-xs font-semibold ${option === k ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <p className="mt-3 text-[13px] leading-snug">
                {reachable ? (
                  <>
                    At {y} year{y === 1 ? "" : "s"} he'd say yes at about <b>{money(price)}</b>.{" "}
                    {f >= price ? "This offer clears that." : `You're ${money(price - f)} short.`}
                    {wait ? " Another team can still beat it." : ""}
                  </>
                ) : (
                  <>
                    He wants more than you can pay him this way ({money(top)}). {mode === "extend" ? "He'll wait for free agency, where his rights let you go higher." : "Try another way to sign him, more years, or free up cap room."}
                  </>
                )}
              </p>
              {reachable && f < price && (
                <div className="mt-1.5">
                  <NbLink onClick={() => (setFirst(step(price) < price ? step(price) + 50 : step(price)), setReply(null))}>Move the offer to {money(price)}</NbLink>
                </div>
              )}
            </div>
          )}
          {flat && <p className="mt-4 text-[13px] leading-snug">{way === "min" ? `A minimum deal: ${money(floor)} for a full season, paid for the part of the season that's left. No negotiating.` : way === "tw" ? "A two-way deal: he plays for your G League team and can be active for 50 NBA games. It doesn't count against the cap." : "Ten days at the minimum. A cheap look before you commit a roster spot."}</p>}

          <dl className="mt-4 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t border-border pt-3 text-[13px]">
            {!flat && (
              <>
                <dt className="text-muted-foreground">Total</dt>
                <dd className="text-right font-semibold">
                  {y} yr{y === 1 ? "" : "s"}, {money(total)}
                </dd>
              </>
            )}
            {mode === "sign" && way !== "tw" && (
              <>
                <dt className="text-muted-foreground">Counts this season</dt>
                <dd className="text-right font-semibold">{money(hit)}</dd>
              </>
            )}
            <dt className="text-muted-foreground">{mode === "extend" ? `Payroll in ${startSeason - 1}-${String(startSeason).slice(2)}` : "Your payroll after"}</dt>
            <dd className="text-right font-semibold">{money(nextPay)}</dd>
            <dt className="text-muted-foreground">Where that leaves you</dt>
            <dd className={`text-right font-semibold ${zoneOf(nextPay, nextLv) === "apron2" || zoneOf(nextPay, nextLv) === "apron1" ? "text-destructive" : ""}`}>{ZONE_NAME[zoneOf(nextPay, nextLv)]}</dd>
          </dl>

          {reply && (
            <div className="mt-3 border-l-2 border-destructive py-0.5 pl-3 text-[13px] leading-snug">
              {reply.why}
              {reply.counter !== undefined && reply.counter <= top + 5 && (
                <div className="mt-1">
                  <NbLink onClick={() => (setFirst(Math.min(top, step(reply.counter!) + 50)), setReply(null))}>Meet his number</NbLink>
                </div>
              )}
            </div>
          )}

          <div className="sticky bottom-0 mt-4 space-y-2 bg-background pt-2">
            <NbCta onClick={send} disabled={!flat && !opt && mode === "sign"}>
              {mode === "extend" ? "Offer the extension" : wait ? "Put the offer in" : "Sign him"}
            </NbCta>
            <Ghost className="w-full" onClick={onClose}>
              Not now
            </Ghost>
          </div>
        </>
      )}
    </Sheet>
  );
}
