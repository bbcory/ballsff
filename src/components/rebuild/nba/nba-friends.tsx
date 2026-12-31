/**
 * Rebuild NBA — leagues with friends on screen: your leagues and starting one (front door),
 * joining with a code, the league's desk on Home (who's in, who's ready, the calendar, offers
 * between people) and its settings.
 */
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, ChevronRight, FastForward, Play, Plus, Settings2, Share2, Users } from "lucide-react";
import { toast } from "sonner";
import { askConfirm } from "@/components/confirm-host";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { RebuildShell, Sheet } from "../kit";
import { Empty, Flag, Ghost } from "../ui";
import { NbBadge, NbCta, NbLink, NbSection, nbVars } from "./nba-ui";
import { NbaShell, type NbaSearch } from "./nba-franchise";
import { FriendsProvider, useFriends, useNbaFriends } from "./use-nba-friends";
import { useAuth } from "@/lib/auth";
import { rememberHere } from "@/lib/growth";
import { friendsDelete, friendsJoin, friendsLeave, friendsList, friendsMake, type FriendsLeague } from "@/lib/rebuild-friends.functions";
import type { FriendsView } from "@/lib/rebuild-friends.server";
import { ordinal } from "@/lib/rebuild/nba/brief";
import { dateText, seasonText } from "@/lib/rebuild/nba/cba";
import type { LeagueInfo } from "@/lib/rebuild/nba/friends";
import { FA_DAYS, OFF_STEPS, STEP_NAME } from "@/lib/rebuild/nba/offseason";
import type { NbaPack } from "@/lib/rebuild/nba/pack";
import type { NbaSave } from "@/lib/rebuild/nba/save";
import { assetLabel, checkDeal } from "@/lib/rebuild/nba/trade";
import type { NTeam } from "@/lib/rebuild/nba/types";

export const friendsSlot = (code: string) => `f-${code}`;
export const parseFriendsSlot = (slot: string): string | null => /^f-([A-Za-z0-9]{4,8})$/.exec(slot)?.[1]?.toUpperCase() ?? null;
const words = (e: unknown) => (e instanceof Error && e.message ? e.message : "Couldn't reach the league. Check your connection.");
const teamOf = (info: LeagueInfo, t: number) => info.teams[t] as unknown as NTeam | undefined;

/** Where the league is on the calendar. */
export function whenText(info: LeagueInfo): string {
  if (info.phase === "off") return `${seasonText(info.season)} · ${STEP_NAME[info.step as keyof typeof STEP_NAME] ?? "Offseason"}${info.step === "fa" && info.fa ? `, day ${Math.min(info.fa, FA_DAYS)}` : ""}`;
  return `${dateText(info.season, info.day)} · ${info.phase === "reg" ? "Regular season" : info.phase === "playin" ? "Play-in" : "Playoffs"}`;
}

// ---------------------------------------------------------------- the front door

export function FriendsDoor({ pack }: { pack: NbaPack | null }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const list = useServerFn(friendsList);
  const [data, setData] = useState<{ ready: boolean; canMake: boolean; leagues: FriendsLeague[] } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"make" | "join" | null>(null);
  const id = user?.id;
  useEffect(() => {
    if (!id) return;
    let live = true;
    list()
      .then((d) => live && setData(d))
      .catch((e) => live && setFailed(words(e)));
    return () => {
      live = false;
    };
  }, [id, list]);
  const open = (code: string) => void navigate({ to: "/rebuild/$slot", params: { slot: friendsSlot(code) }, search: { tab: "hub" } });
  return (
    <NbSection title="Leagues with friends">
      {!user ? (
        <p className="text-sm text-muted-foreground">Sign in to run a league with other people: everyone takes a team, and one person moves the calendar.</p>
      ) : failed ? (
        <p className="text-sm text-muted-foreground">{failed}</p>
      ) : !data ? (
        <div className="h-16 animate-pulse bg-surface" />
      ) : !data.ready ? (
        <p className="text-sm leading-snug text-muted-foreground">Not set up on the server yet. Publish in Lovable once so the new tables get added, then come back.</p>
      ) : (
        <>
          {data.leagues.length > 0 && (
            <div className="mb-2 space-y-2">
              {data.leagues.map((l) => {
                const t = teamOf(l.info, l.team);
                return (
                  <button key={l.code} type="button" onClick={() => open(l.code)} style={nbVars(t)} className="flex w-full items-center gap-3 rounded-lg border border-l-4 border-border border-l-[var(--tm)] bg-surface p-3 text-left">
                    <NbBadge team={t} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{l.name}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {t?.n} {l.info.teams[l.team]?.r} · {whenText(l.info)}
                      </span>
                    </span>
                    {l.info.clock === l.team && <Flag tone="gold">Your pick</Flag>}
                    <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                  </button>
                );
              })}
            </div>
          )}
          <div className={`grid gap-2 ${data.canMake ? "grid-cols-2" : ""}`}>
            {data.canMake && (
              <Ghost icon={Plus} onClick={() => setSheet("make")}>
                Start a league
              </Ghost>
            )}
            <Ghost icon={Users} onClick={() => setSheet("join")}>
              Join with a code
            </Ghost>
          </div>
          {!data.leagues.length && <p className="mt-2 text-[11px] leading-snug text-muted-foreground">Up to ten people, a team each, in one league. The commissioner moves the calendar and everyone trades, signs and drafts in between.</p>}
        </>
      )}
      {sheet === "make" && pack && <MakeSheet pack={pack} onClose={() => setSheet(null)} onMade={open} />}
      {sheet === "join" && <CodeSheet onClose={() => setSheet(null)} onCode={open} />}
    </NbSection>
  );
}

function CodeSheet({ onClose, onCode }: { onClose: () => void; onCode: (code: string) => void }) {
  const [code, setCode] = useState("");
  const ok = parseFriendsSlot(`f-${code}`);
  return (
    <div className="nb">
      <Sheet title="Join a league" onClose={onClose}>
        <label className="block text-sm">
          The code from your friend
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8))} autoCapitalize="characters" autoComplete="off" autoCorrect="off" className="nb-num mt-2 h-14 w-full rounded-md border border-border bg-transparent px-3 text-3xl tracking-widest outline-none focus:border-foreground" />
        </label>
        <NbCta className="mt-4" disabled={!ok} onClick={() => ok && onCode(ok)}>
          Find the league
        </NbCta>
      </Sheet>
    </div>
  );
}

function TeamList({ teams, taken, pick, onPick }: { teams: { t: number; team: NTeam; note: string }[]; taken?: Map<number, string>; pick: number | null; onPick: (t: number) => void }) {
  return (
    <ul className="nb-list">
      {teams.map(({ t, team, note }) => {
        const who = taken?.get(t);
        return (
          <li key={t} className={pick === t ? "-mx-2 rounded-md bg-surface-2 px-2" : ""}>
            <button type="button" disabled={!!who} onClick={() => onPick(t)} className="flex w-full items-center gap-2.5 py-2 text-left disabled:opacity-50">
              <NbBadge team={team} size={34} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {team.city} {team.n}
                </span>
                <span className="block truncate text-[11px] text-muted-foreground">{who ? `Run by ${who}` : note}</span>
              </span>
              {pick === t && <Check className="h-5 w-5 shrink-0" />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function MakeSheet({ pack, onClose, onMade }: { pack: NbaPack; onClose: () => void; onMade: (code: string) => void }) {
  const make = useServerFn(friendsMake);
  const [name, setName] = useState("");
  const [start, setStart] = useState<"today" | "opening">("opening");
  const [team, setTeam] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const teams = useMemo(() => {
    const list = pack.teams.map((x, t) => {
      const top = pack.players.filter((p) => p.t === t).sort((a, b) => b.ovr - a.ovr);
      return { t, team: x as NTeam, v: top.slice(0, 8).reduce((s, p) => s + p.ovr, 0), top };
    });
    return list.sort((a, b) => b.v - a.v).map((x, i) => ({ t: x.t, team: x.team, note: `${ordinal(i + 1)}-best roster · ${x.top.slice(0, 2).map((p) => p.n.split(" ").slice(1).join(" ") || p.n).join(", ")}` }));
  }, [pack]);
  return (
    <div className="nb" style={team !== null ? nbVars(pack.teams[team]) : undefined}>
      <Sheet title="Start a league" onClose={onClose}>
        <label className="block text-sm font-semibold">
          League name
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder="Name it" className="mt-1.5 h-11 w-full rounded-md border border-border bg-transparent px-3 text-base font-normal outline-none focus:border-foreground" />
        </label>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {(
            [
              ["opening", "Opening night", "Everyone starts 0-0"],
              ["today", "Today", "Real records so far"],
            ] as const
          ).map(([k, t, x]) => (
            <button key={k} type="button" onClick={() => setStart(k)} className={`rounded-md border p-2.5 text-left ${start === k ? "border-foreground bg-surface-2" : "border-border"}`}>
              <span className="block text-sm font-semibold">{t}</span>
              <span className="block text-[11px] text-muted-foreground">{x}</span>
            </button>
          ))}
        </div>
        <NbSection title="Your team">
          <TeamList teams={teams} pick={team} onPick={setTeam} />
        </NbSection>
        <div className="sticky -bottom-4 -mx-4 bg-background px-4 pb-4 pt-2">
          <NbCta
            disabled={busy || team === null || !name.trim()}
            sub={!name.trim() ? "Name the league first" : team === null ? "Pick your team" : undefined}
            onClick={() => {
              setBusy(true);
              make({ data: { name: name.trim(), team: team!, start } })
                .then((r) => onMade(r.code))
                .catch((e) => {
                  setBusy(false);
                  toast.error(words(e));
                });
            }}
          >
            {busy ? "Setting up the league…" : "Start the league"}
          </NbCta>
        </div>
      </Sheet>
    </div>
  );
}

// ---------------------------------------------------------------- opening a league

export function NbaFriendsFranchise({ code, search, go }: { code: string; search: NbaSearch; go: (next: Partial<NbaSearch>, replace?: boolean) => void }) {
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  if (!ready) return <Wait text="Loading…" />;
  if (!user)
    return (
      <RebuildShell title="League invite" invited>
        <Empty title="You're invited to a league" hint="Sign in and pick a team. You'll come straight back here." action={
            <NbCta
              onClick={() => {
                rememberHere();
                void navigate({ to: "/login" });
              }}
            >
              Sign in
            </NbCta>
          } />
      </RebuildShell>
    );
  return <Inside code={code} search={search} go={go} />;
}
const Wait = ({ text }: { text: string }) => (
  <RebuildShell title="Rebuild" invited>
    <div className="py-20 text-center text-sm text-muted-foreground">{text}</div>
  </RebuildShell>
);

function Inside({ code, search, go }: { code: string; search: NbaSearch; go: (next: Partial<NbaSearch>, replace?: boolean) => void }) {
  const s = useNbaFriends(code);
  if (s.error)
    return (
      <RebuildShell title="League" invited>
        <Empty title="The league didn't open" hint={s.error} action={<Ghost onClick={() => void s.reload().catch((e) => toast.error(words(e)))}>Try again</Ghost>} />
      </RebuildShell>
    );
  if (!s.view || s.save === undefined) return <Wait text="Opening the league…" />;
  if (s.view.team === null) return <JoinScreen view={s.view} onJoined={() => s.reload()} />;
  if (!s.save) return <Wait text="Opening the league…" />;
  return (
    <FriendsProvider value={s.friends}>
      <NbaShell store={{ save: s.save, version: s.version, update: s.update, work: s.work, busy: s.busy, broke: false, again: () => s.reload() }} search={search} go={go} invited />
    </FriendsProvider>
  );
}

function JoinScreen({ view, onJoined }: { view: FriendsView; onJoined: () => Promise<void> }) {
  const join = useServerFn(friendsJoin);
  const [team, setTeam] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const taken = new Map(view.gms.map((g) => [g.team, g.name]));
  const host = view.gms.find((g) => g.host);
  const teams = view.info.teams.map((x, t) => ({ t, team: x as unknown as NTeam, note: x.r })).sort((a, b) => a.team.city.localeCompare(b.team.city) || a.team.n.localeCompare(b.team.n));
  const chosen = team === null ? undefined : (view.info.teams[team] as unknown as NTeam);
  return (
    <RebuildShell title={view.name} subtitle={whenText(view.info)} invited>
      <div className="nb" style={chosen ? nbVars(chosen) : undefined}>
        <p className="text-sm leading-snug">
          {host ? `${host.name} runs this league.` : ""} {view.gms.length} {view.gms.length === 1 ? "person is" : "people are"} in it. Pick a team to take over: you'll run its rotation, trades, signings and draft.
        </p>
        <NbSection title="Open teams">
          <TeamList teams={teams} taken={taken} pick={team} onPick={setTeam} />
        </NbSection>
        <div className="sticky bottom-0 bg-background pb-3 pt-2">
          <NbCta
            disabled={busy || team === null}
            onClick={() => {
              setBusy(true);
              join({ data: { code: view.code, team: team! } })
                .then(onJoined)
                .catch((e) => toast.error(words(e)))
                .finally(() => setBusy(false));
            }}
          >
            {busy ? "Joining…" : team === null ? "Pick a team" : `Take the ${chosen!.n}`}
          </NbCta>
        </div>
      </div>
    </RebuildShell>
  );
}

// ---------------------------------------------------------------- the desk

async function share(view: FriendsView) {
  const link = `${window.location.origin}/rebuild/${friendsSlot(view.code)}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: view.name, text: `Run a team in my basketball league, ${view.name}. Code: ${view.code}`, url: link });
      return;
    }
  } catch {
    return;
  }
  try {
    await navigator.clipboard.writeText(link);
    toast.success("Invite link copied");
  } catch {
    toast(`The code is ${view.code}`);
  }
}

/** Home in a friends league: the calendar and who it's waiting on. */
export function LeagueDesk({ save, goTrade }: { save: NbaSave; goTrade: (deal?: string) => void }) {
  const f = useFriends();
  const [open, setOpen] = useState(false);
  if (!f) return null;
  const { view, busy } = f;
  const { info } = view;
  const me = view.gms.find((g) => g.team === view.team)!;
  const ready = view.gms.filter((g) => g.ready).length;
  const step = OFF_STEPS.indexOf(info.step as (typeof OFF_STEPS)[number]);
  const next = OFF_STEPS[step + 1];
  const clock = info.clock === undefined ? undefined : view.gms.find((g) => g.team === info.clock);
  const host = view.gms.find((g) => g.host);
  const drafting = info.step === "draft" && !!clock;
  const run = async (kind: Parameters<typeof f.advance>[0], label: string, ask?: { title: string; description: string; confirmLabel: string }) => {
    if (ask && !(await askConfirm({ ...ask, cancelLabel: "Not yet" }))) return;
    if (await f.advance(kind, label)) window.scrollTo({ top: 0 });
  };
  const waiting = view.gms.filter((g) => !g.ready && !g.host);
  const sure = (t: string, yes: string) => (waiting.length ? { title: t, description: `${waiting.map((g) => g.name).join(", ")} ${waiting.length === 1 ? "hasn't" : "haven't"} marked ready. Anything they haven't decided is done for them.`, confirmLabel: arcadeOn() ? yes : "Go ahead" } : undefined);
  return (
    <>
      <NbSection
        title={view.name}
        action={
          <button type="button" aria-label="League settings" onClick={() => setOpen(true)} className="-my-2 flex h-9 w-9 items-center justify-center text-muted-foreground">
            <Settings2 className="h-4 w-4" />
          </button>
        }
      >
        <p className="text-[13px] leading-snug text-muted-foreground">
          {whenText(info)}. {drafting ? (clock!.team === view.team ? "It's your pick." : `${clock!.name} is on the clock.`) : view.gms.length > 1 ? `${ready} of ${view.gms.length} ready.` : "Nobody else has joined yet."}
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {view.gms.map((g) => (
            <li key={g.team} className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 ${g.ready ? "border-success" : "border-border"}`}>
              <NbBadge team={teamOf(info, g.team)} size={26} />
              <span className="max-w-[7.5rem] truncate text-[12px] font-semibold">{g.team === view.team ? "You" : g.name}</span>
              {g.ready ? <Check className="h-3.5 w-3.5 text-success" aria-label="Ready" /> : <span className="text-[11px] text-muted-foreground">{info.teams[g.team]?.r}</span>}
            </li>
          ))}
        </ul>
        {view.host ? (
          <div className="mt-4">
            {info.phase !== "off" ? (
              <>
                <NbCta icon={FastForward} disabled={!!busy} onClick={() => void run("week", "Playing the week…")}>
                  {busy ?? "Play a week"}
                </NbCta>
                <Ghost icon={Play} className="mt-2 w-full" disabled={!!busy} onClick={() => void run("day", "Playing today…")}>
                  Play one day
                </Ghost>
              </>
            ) : drafting ? (
              clock!.team !== view.team && (
                <Ghost className="w-full" disabled={!!busy} onClick={() => void run("skip", "Making the pick…", { title: `Pick for ${clock!.name}?`, description: "His scouts take the best player on his board. He can't take it back.", confirmLabel: "Make the pick" })}>
                  {busy ?? `Pick for ${clock!.name}`}
                </Ghost>
              )
            ) : info.step === "fa" && (info.fa ?? 0) <= FA_DAYS ? (
              <>
                <NbCta icon={FastForward} disabled={!!busy} onClick={() => void run("next", "Phones are ringing…", sure("Move to the next day?", "Next day"))}>
                  {busy ?? (info.fa ? "Next day" : "Open the market")}
                </NbCta>
                <Ghost className="mt-2 w-full" disabled={!!busy} onClick={() => void run("finish", "Finishing free agency…", { title: "Finish free agency?", description: "The rest of the signing days run at once. Standing offers still count.", confirmLabel: "Finish it" })}>
                  Finish free agency
                </Ghost>
              </>
            ) : (
              <NbCta icon={info.step === "camp" ? Play : FastForward} disabled={!!busy} onClick={() => void run("next", info.step === "camp" ? "Building the schedule…" : "Moving on…", sure(next ? `On to ${arcadeOn() ? STEP_NAME[next].toLowerCase().replace("summer league", "Summer League") : STEP_NAME[next].toLowerCase()}?` : "Start the season?", next ? "Move on" : "Start the season"))}>
                {busy ?? (next ? `On to ${STEP_NAME[next].toLowerCase().replace("summer league", "Summer League")}` : "Start the season")}
              </NbCta>
            )}
          </div>
        ) : (
          <div className="mt-4">
            {!drafting && (
              <button type="button" disabled={!!busy} onClick={() => f.ready(!me.ready)} className={`flex h-12 w-full items-center justify-center gap-2 rounded-md text-sm font-semibold ${me.ready ? "border border-success text-success" : "bg-foreground text-background"}`}>
                {me.ready && <Check className="h-4 w-4" />}
                {busy ?? (me.ready ? "You're ready. Tap to take it back" : "I'm ready")}
              </button>
            )}
            <p className="mt-2 text-center text-[11px] text-muted-foreground">{host?.name ?? "The commissioner"} moves the calendar.</p>
          </div>
        )}
        {view.host && view.gms.length === 1 && (
          <Ghost icon={Share2} className="mt-2 w-full" onClick={() => void share(view)}>
            Invite someone (code {view.code})
          </Ghost>
        )}
      </NbSection>
      <PeopleOffers save={save} goTrade={goTrade} />
      {open && <LeagueSettings onClose={() => setOpen(false)} />}
    </>
  );
}

/** Trade offers between two people. */
export function PeopleOffers({ save, goTrade }: { save: NbaSave; goTrade: (deal?: string) => void }) {
  const f = useFriends();
  if (!f?.view.trades.length) return null;
  const { view, busy } = f;
  const name = (t: number) => view.gms.find((g) => g.team === t)?.name ?? "Their GM";
  return (
    <NbSection title="Offers between you" action={<NbLink onClick={() => goTrade()}>Trade desk</NbLink>}>
      <div className="space-y-2">
        {view.trades.map((t) => {
          const mine = t.from === view.team;
          const other = mine ? t.to : t.from;
          const get = mine ? t.deal.get : t.deal.give;
          const send = mine ? t.deal.give : t.deal.get;
          const chk = checkDeal(save, { a: save.team, b: other, give: send, get });
          return (
            <div key={t.id} className="rounded-md border border-border p-3">
              <div className="flex items-center gap-2.5">
                <NbBadge team={save.teams[other]} size={28} />
                <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">{mine ? `Your offer to ${name(other)}` : `${name(other)} wants to deal`}</span>
              </div>
              <dl className="mt-2 grid grid-cols-[4.2rem_1fr] gap-x-2 gap-y-1 text-[13px] leading-snug">
                <dt className="text-muted-foreground">You get</dt>
                <dd>{get.map((k) => assetLabel(save, k)).join(", ")}</dd>
                <dt className="text-muted-foreground">You send</dt>
                <dd>{send.map((k) => assetLabel(save, k)).join(", ")}</dd>
              </dl>
              {!chk.ok && <p className="mt-2 text-[12px] leading-snug text-destructive">{chk.blocks[0]}</p>}
              <div className={`mt-3 grid gap-2 ${mine ? "" : "grid-cols-2"}`}>
                {!mine && (
                  <button
                    type="button"
                    disabled={!!busy || !chk.ok}
                    className="h-10 rounded-md bg-foreground text-sm font-semibold text-background disabled:opacity-50"
                    onClick={async () => {
                      const ok = await askConfirm({ title: `Accept ${name(other)}'s offer?`, description: `You get ${get.map((k) => assetLabel(save, k)).join(", ")} for ${send.map((k) => assetLabel(save, k)).join(", ")}. It can't be undone.`, confirmLabel: "Accept", cancelLabel: "Not yet" });
                      if (ok && (await f.answer(t.id, true))) toast.success("The trade is done");
                    }}
                  >
                    Accept
                  </button>
                )}
                <Ghost className="!min-h-10" disabled={!!busy} onClick={() => void f.answer(t.id, false)}>
                  {mine ? "Take it back" : "Turn it down"}
                </Ghost>
              </div>
            </div>
          );
        })}
      </div>
    </NbSection>
  );
}

function LeagueSettings({ onClose }: { onClose: () => void }) {
  const f = useFriends()!;
  const navigate = useNavigate();
  const leave = useServerFn(friendsLeave);
  const del = useServerFn(friendsDelete);
  const { view } = f;
  const home = () => void navigate({ to: "/rebuild" });
  const tried = (p: Promise<unknown>, then: () => void) => void p.then(then).catch((e) => toast.error(words(e)));
  return (
    <Sheet title={view.name} onClose={onClose}>
      <p className="text-sm text-muted-foreground">
        Code <b className="text-foreground">{view.code}</b>. Up to ten people.
      </p>
      <Ghost icon={Share2} className="mt-2 w-full" onClick={() => void share(view)}>
        Send an invite
      </Ghost>
      <ul className="nb-list mt-2">
        {view.gms.map((g) => (
          <li key={g.team} className="flex items-center gap-2.5 py-2">
            <NbBadge team={teamOf(view.info, g.team)} size={32} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{g.name}</span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {view.info.teams[g.team]?.n} {view.info.teams[g.team]?.r}
                {g.host ? " · Commissioner" : ""}
              </span>
            </span>
            {view.host && !g.host && (
              <Ghost
                className="!min-h-9"
                onClick={async () => {
                  const ok = await askConfirm({ title: `Remove ${g.name}?`, description: `The computer takes over the ${view.info.teams[g.team]?.n}. Someone else can join and pick them.`, confirmLabel: "Remove", destructive: true });
                  if (ok) tried(leave({ data: { code: view.code, team: g.team } }), () => void f.refresh());
                }}
              >
                Remove
              </Ghost>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[12px] leading-snug text-muted-foreground">Games here are simmed on the server, so nobody can coach one live. Set your rotation and game plan before the calendar moves. Nobody gets fired, and the league doesn't vote or expand.</p>
      <Ghost
        className="mt-4 w-full"
        onClick={async () => {
          const ok = await askConfirm(view.host ? { title: `Delete ${view.name}?`, description: "It's gone for everyone in it. This can't be undone.", confirmLabel: "Delete the league", destructive: true } : { title: `Leave ${view.name}?`, description: "The computer takes over your team.", confirmLabel: "Leave", destructive: true });
          if (ok) tried(view.host ? del({ data: { code: view.code } }) : leave({ data: { code: view.code } }), home);
        }}
      >
        {view.host ? "Delete the league" : "Leave the league"}
      </Ghost>
    </Sheet>
  );
}
