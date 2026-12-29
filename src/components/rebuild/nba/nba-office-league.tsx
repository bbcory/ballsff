/** Rebuild NBA — the league office: the owners' vote, the rules in force, and expansion (protect your eight, stock a new team, or go run one). */
import { askConfirm } from "@/components/confirm-host";
import { celebrate, Empty, Flag, Ghost } from "../ui";
import { NbBadge, NbCta, NbLink, NbRow, NbSection, ps } from "./nba-ui";
import type { NbaUpdate } from "./use-nba-save";
import type { HomeProps } from "./nba-home";
import { levels, seasonText } from "@/lib/rebuild/nba/cba";
import { payroll } from "@/lib/rebuild/nba/office";
import { byId, rosterOf, salaryIn, yearsLeft, type NbaSave } from "@/lib/rebuild/nba/save";
import { money, type NPlayer } from "@/lib/rebuild/nba/types";
import { bestEight, castVote, EXP_PICKS, expScore, expToMe, expTurn, exposable, finishExpansion, NEW_NAMES, openExpansion, PROTECT, protectedNow, takeExp } from "@/lib/rebuild/nba/votes";

export function VoteCard({ save, update }: { save: NbaSave; update: NbaUpdate }) {
  const p = save.lg.pending;
  const last = save.lg.last;
  if (!p) {
    if (!last) return null;
    const total = Math.max(1, last.yes + last.no);
    const line = (Math.ceil((save.teams.length * 2) / 3) / total) * 100;
    return (
      <div className={`mb-5 rounded-md border border-border p-3${ps("ps-paper")}`}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold">{last.t}</span>
          <Flag tone={last.pass ? "good" : "bad"}>{last.pass ? "Passed" : "Failed"}</Flag>
        </div>
        <div className="relative mt-2 flex h-3 overflow-hidden rounded-full bg-surface-2">
          <span className="bg-success" style={{ width: `${(last.yes / total) * 100}%` }} />
          <span className="flex-1 bg-destructive/70" />
          <span className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `${line}%` }} />
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
          <span>{last.yes} for</span>
          <span>{last.no} against</span>
        </div>
      </div>
    );
  }
  return (
    <div className={`mb-5 rounded-md border-2 border-[var(--tm-ink)] p-3${ps("ps-paper")}`}>
      <div className="text-[12px] text-muted-foreground">The owners are voting</div>
      <div className="font-display text-2xl leading-tight">{p.t}</div>
      <p className="mt-1 text-[13px] leading-snug">{p.x}</p>
      <dl className="mt-2 space-y-1 text-[13px] leading-snug">
        <div>
          <dt className="inline font-semibold text-success">For: </dt>
          <dd className="inline text-muted-foreground">{p.pro}</dd>
        </div>
        <div>
          <dt className="inline font-semibold text-destructive">Against: </dt>
          <dd className="inline text-muted-foreground">{p.con}</dd>
        </div>
      </dl>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => update((s) => castVote(s, true))} className="h-11 rounded-md bg-foreground text-sm font-semibold text-background">
          Vote yes
        </button>
        <button type="button" onClick={() => update((s) => castVote(s, false))} className="h-11 rounded-md border border-border text-sm font-semibold">
          Vote no
        </button>
      </div>
      <p className="mt-1.5 text-center text-[11px] text-muted-foreground">It takes {Math.ceil((save.teams.length * 2) / 3)} of {save.teams.length} to pass.</p>
    </div>
  );
}

const LOTTERY = { "321": "3-2-1: sixteen teams, more balls for missing the play-in than for the worst records", flat: "Flat: every lottery team has the same chance", classic: "Classic: the worst records get the best odds" } as const;

export function LeagueOffice({ save, update }: { save: NbaSave; update: NbaUpdate }) {
  const lg = save.lg;
  const e = lg.exp;
  return (
    <div>
      <VoteCard save={save} update={update} />
      {e && e.step === 1 && (
        <NbSection title="Expansion is coming">
          <p className="text-[13px] leading-snug">
            Seattle and Las Vegas join after the {seasonText(e.y)} season. Next summer you'll protect {PROTECT} players, and you can lose one at most.
          </p>
          {save.phase !== "off" || save.season < e.y ? <Names save={save} update={update} /> : null}
        </NbSection>
      )}
      <NbSection title="The rules right now">
        <ul className="nb-list text-[13px]">
          {[
            ["Teams", String(save.teams.length)],
            ["Draft lottery", LOTTERY[lg.lottery]],
            ["Play-in", lg.playIn ? "On: seeds seven through ten" : "Off: top eight go straight in"],
            ["The Cup", lg.cupOn ? "On: group play in November, knockouts in December" : "Off"],
          ].map(([k, v]) => (
            <li key={k} className="flex gap-3 py-2">
              <span className="w-28 shrink-0 font-semibold">{k}</span>
              <span className="text-muted-foreground">{v}</span>
            </li>
          ))}
        </ul>
      </NbSection>
      <NbSection title="Past votes">
        {lg.votes.length === 0 ? (
          <Empty title="None yet" hint="The owners vote on one change every summer, right after the Finals." />
        ) : (
          <ul className="nb-list">
            {[...lg.votes].reverse().map((v, i) => (
              <li key={i} className="flex items-center gap-2 py-2">
                <span className="nb-num w-12 text-muted-foreground">{v.s}</span>
                <span className="min-w-0 flex-1 text-sm">{v.t}</span>
                <Flag tone={v.yes ? "good" : "bad"}>{v.yes ? "Passed" : "Failed"}</Flag>
              </li>
            ))}
          </ul>
        )}
      </NbSection>
    </div>
  );
}

function Names({ save, update }: { save: NbaSave; update: NbaUpdate }) {
  const e = save.lg.exp!;
  return (
    <div className="mt-3 space-y-2">
      {(["Seattle", "Las Vegas"] as const).map((city, i) => (
        <div key={city}>
          <div className="mb-1 text-[12px] font-semibold">{city}</div>
          <div className="flex gap-1.5">
            {NEW_NAMES[i as 0 | 1].map((n) => (
              <button key={n} type="button" onClick={() => update((s) => void (s.lg.exp!.names[i] = n))} className={`h-9 flex-1 rounded-md border text-[13px] font-semibold ${e.names[i] === n ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
                {n}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The expansion draft, in the offseason's options step. */
export function ExpansionDesk({ save, update, work, openPlayer }: HomeProps) {
  const e = save.lg.exp!;
  const deal = (p: NPlayer) => `${p.age} · ${money(salaryIn(p, save.season + 1))} · ${Math.max(1, yearsLeft(p, save.season) - 1)} yr${yearsLeft(p, save.season) - 1 > 1 ? "s" : ""}`;
  if (e.step === 1) {
    const keep = new Set(protectedNow(save));
    const list = exposable(save, save.team).sort((a, b) => b.ovr - a.ovr);
    const flip = (id: string) =>
      update((s) => {
        const cur = protectedNow(s);
        s.lg.exp!.prot = cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < PROTECT ? [...cur, id] : cur;
      });
    const start = async (run?: 0 | 1) => {
      const ok = await askConfirm(
        run === undefined
          ? { title: "Send in your list?", description: `Seattle and Las Vegas pick tonight. You can lose one unprotected player.`, confirmLabel: "Send it", cancelLabel: "Not yet" }
          : { title: `Leave to run ${run === 0 ? "Seattle" : "Las Vegas"}?`, description: `You start from nothing: ${EXP_PICKS} players from the expansion draft, a patient owner and all your own picks. You can't come back.`, confirmLabel: "Take the job", cancelLabel: "Stay" },
      );
      if (!ok) return;
      work("Two new teams are picking…", (s) => {
        const x = s.lg.exp!;
        if (run === undefined) delete x.run;
        else x.run = run;
        openExpansion(s);
        if (run !== undefined) expToMe(s);
      });
    };
    return (
      <div>
        <p className="text-sm leading-snug">
          The {e.names[0]} and {e.names[1]} stock their rosters tonight. Protect up to {PROTECT} players. Each team loses one at most.
        </p>
        <Names save={save} update={update} />
        <NbSection title={`Protected: ${keep.size} of ${PROTECT}`} action={<NbLink onClick={() => update((s) => void (s.lg.exp!.prot = bestEight(s, s.team)))}>Suggest</NbLink>}>
          <ul className="nb-list">
            {list.map((p) => (
              <li key={p.id}>
                <NbRow
                  p={p}
                  team={save.teams[save.team]}
                  size={32}
                  sub={deal(p)}
                  onClick={() => openPlayer(p.id)}
                  right={
                    <button type="button" disabled={!keep.has(p.id) && keep.size >= PROTECT} onClick={() => flip(p.id)} className={`h-8 w-[5.4rem] shrink-0 rounded border text-xs font-semibold disabled:opacity-40 ${keep.has(p.id) ? "border-foreground bg-foreground text-background" : "border-border"}`}>
                      {keep.has(p.id) ? "Protected" : "Protect"}
                    </button>
                  }
                />
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">Only players signed past this season can be taken, so your free agents and two-way players aren't here.</p>
        </NbSection>
        <NbCta className="mt-4" onClick={() => void start()}>
          Send in your list
        </NbCta>
        <NbSection title="Or go run one of them" className="mt-6">
          <div className="grid grid-cols-2 gap-2">
            <Ghost onClick={() => void start(0)}>Run Seattle</Ghost>
            <Ghost onClick={() => void start(1)}>Run Las Vegas</Ghost>
          </div>
        </NbSection>
      </div>
    );
  }
  // You're running one of the new teams: make its picks.
  const turn = expTurn(save);
  const mine = rosterOf(save, save.team);
  const pool = e.pool
    .map((id) => byId(save, id))
    .filter((p): p is NPlayer => !!p)
    .sort((a, b) => expScore(save, save.team, b) - expScore(save, save.team, a));
  const pay = payroll(save, save.team, save.season + 1);
  const cap = levels(Math.round(save.cap * 1.07)).cap;
  const count = (k: string) => mine.filter((p) => p.p === k).length;
  return (
    <div>
      <div className="flex items-center gap-3">
        <NbBadge team={save.teams[save.team]} size={48} />
        <div className="min-w-0 flex-1">
          <div className="font-display text-2xl leading-none">
            {save.teams[save.team]!.city} {save.teams[save.team]!.n}
          </div>
          <div className="mt-1 text-[12px] text-muted-foreground">
            {mine.length} of {EXP_PICKS} picked · {money(pay)} of {money(cap)} for next season
          </div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-5 text-center">
        {["PG", "SG", "SF", "PF", "C"].map((k) => (
          <div key={k}>
            <div className={`nb-num text-2xl ${count(k) < 2 ? "text-destructive" : ""}`}>{count(k)}</div>
            <div className="text-[11px] text-muted-foreground">{k}</div>
          </div>
        ))}
      </div>
      <NbSection title={turn === save.team ? "Your pick" : "The other team is picking"} action={<NbLink onClick={() => update((s) => finishExpansion(s))}>Finish it for me</NbLink>}>
        <ul className="nb-list">
          {pool.slice(0, 40).map((p, i) => (
            <li key={p.id}>
              <NbRow
                p={p}
                team={save.teams[p.t]}
                size={32}
                tag={i === 0 ? <Flag tone="gold">Best for you</Flag> : undefined}
                sub={`${save.teams[p.t]!.ab} · ${deal(p)}`}
                onClick={() => openPlayer(p.id)}
                right={
                  <button
                    type="button"
                    disabled={turn !== save.team}
                    onClick={() => {
                      update((s) => {
                        takeExp(s, p.id);
                        expToMe(s);
                      });
                      celebrate({ tag: "Expansion draft", title: p.n, sub: save.teams[p.t]!.n, tone: "team" });
                    }}
                    className="h-8 shrink-0 rounded bg-foreground px-3 text-xs font-semibold text-background disabled:opacity-40"
                  >
                    Take him
                  </button>
                }
              />
            </li>
          ))}
        </ul>
      </NbSection>
    </div>
  );
}
