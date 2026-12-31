/** Career — after a game: the score, his night, what it taught him. */
import { useState } from "react";
import { ArrowUp, Mail, Sparkles, Star } from "lucide-react";
import type { CareerSport, GameAsk, GameResult } from "@/lib/career/contract";
import { RARITIES } from "@/lib/career/contract";
import type { Kit, Out } from "@/lib/career/core";
import { followers, gameLine, oneStat } from "@/lib/career/stats";
import { towardLine } from "@/lib/career/practice";
import { isOffer, newsOf } from "@/lib/career/week";
import { useArcade } from "./arcade-place";
import { clean, letter } from "./bits";
import { afterGame } from "./after-game";
import { headerRoom } from "./home-colors";
import { HisFigure } from "./his-figure";
import { BoxPage } from "./box-score";
import { Page } from "@/components/rebuild/app/frame";

export function AfterGame({ kit, sport, ask, result, out, fansWas, attrName, colors, onDone, onCity, fromCity, onNextGame }: { kit: Kit; sport: CareerSport; ask: GameAsk; result: GameResult; out: Out; /** His followers before the game. */ fansWas?: number | undefined; attrName: Record<string, string>; colors: { c: string; c2: string; word: string }; onDone: () => void; /** There is a City (arcade): the way there, small beside Done. */ onCity?: () => void; /** He came from it, so it is the way back. */ fromCity?: boolean; /** A game is already waiting (arcade): straight to it. */ onNextGame?: () => void }) {
  const line = gameLine(sport, ask.player.pos, result.stats);
  const fired = Object.entries(result.fired).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
  // What moved the furthest toward its next point tonight.
  const close = Object.entries(out.save.player.part).filter(([k, v]) => v > 0.25 && attrName[k] && !out.gains?.some((g) => g.k === k)).sort((a, b) => b[1] - a[1]).slice(0, 4);
  // (An ability of his shows up beside the badges, under its own name.)
  const pies = kit.engine.tables[ask.player.pos]?.pies;
  const ability = (id: string) => [...(pies?.skill ?? []), ...(pies?.body ?? [])].flatMap((s) => [s.main, s.second, s.alt?.main, s.alt?.second, s.alt?.pure]).find((a) => a?.id === id)?.name;
  const badge = (id: string) => kit.engine.badges.find((b) => b.id === id)?.name ?? ability(id) ?? id;
  // "Won" is already on the scoreboard.
  const moment = result.moments.find((m) => m.text.length > 14)?.text;
  const [box, setBox] = useState(false);
  // (After a beating a school's offer comes last and quietly: story/chapter-nba.ts and nfl/world/scenes-hs.ts have somebody speak first.)
  const pay = out.goalPay;
  const badly = result.score[1] - result.score[0] >= (ask.sport === "nba" ? 25 : 30);
  const offer = isOffer;
  // A new star and the schools that called are what a senior year is about: first, not last (arcade).
  const arcade = useArcade();
  const { news, rest } = arcade ? newsOf(out.notes, badly) : { news: [], rest: out.notes };
  // (Arcade: the one line under his grade. The rest of the night sits smaller, further down.)
  const headline = line.slice(0, 2).map((x) => `${x.v} ${((n) => n.charAt(0).toLowerCase() + n.slice(1))(String(x.v) === "1" ? oneStat(x.name) : x.name)}`).join(", ");
  const level = result.score[0] === result.score[1];
  const score = (
    <div className={arcade ? "ar-score" : "cr-score"} style={{ "--cr-a": clean(ask.us.c), "--cr-b": clean(ask.them.c) } as React.CSSProperties}>
      <span data-won={result.won ? "1" : undefined}>
        <small>{ask.us.ab}</small>
        <b>{result.score[0]}</b>
      </span>
      <span data-won={result.won || level ? undefined : "1"}>
        <small>{ask.them.ab}</small>
        <b>{result.score[1]}</b>
      </span>
    </div>
  );
  // The gold button is the next step: the game that waits, else back where he came from. The other ways out sit small under it.
  const out_ = [
    onCity && { label: fromCity ? "Back to the City" : "City", go: onCity, main: !!fromCity && !onNextGame },
    { label: "Done", go: onDone, main: !onNextGame && !(onCity && fromCity) },
  ].filter((x): x is { label: string; go: () => void; main: boolean } => !!x);
  const main = onNextGame ? { label: "Next game", go: onNextGame } : out_.find((x) => x.main)!;
  const small = out_.filter((x) => onNextGame || !x.main);
  return (
    <Page title={result.won ? "Win" : level ? "Tie" : "Loss"} onBack={onDone} style={arcade ? ({ "--hm-room": headerRoom(ask.us.c, ask.us.c2 ?? "").room } as React.CSSProperties) : undefined} foot={small.length ? (
      <div className="ar-foot grid w-full gap-1">
        <button type="button" onClick={main.go} className="rx-cta">{main.label}</button>
        <div className="ar-small flex justify-center gap-2">
          {small.map((x) => (
            <button key={x.label} type="button" onClick={x.go} className="h-11 flex-1 text-[15px] font-semibold text-muted-foreground">{x.label}</button>
          ))}
        </div>
      </div>
    ) : (
      <button type="button" onClick={main.go} className="rx-cta">{main.label}</button>
    )}>
      {arcade ? (
        <div className="ar-top" data-loss={result.won || level ? undefined : "1"}>
          <div className="ar-stage">
            <HisFigure kit={kit} save={out.save} colors={colors} mood={afterGame({ us: result.score[0], them: result.score[1], sport: ask.sport, greatGame: result.grade >= 80, hurt: !!result.injury })} className="ar-fig" />
          </div>
          {score}
          <div className="rx-panel ar-line">
            <span className="ar-grade" aria-label={`Grade ${letter(result.grade)}`}>{letter(result.grade)}</span>
            <b>{headline || "No stats this game"}</b>
          </div>
        </div>
      ) : (
        score
      )}
      {news.map((x, i) => (
        <div key={x.title} className={`rx-panel flex items-center gap-3 p-4 ${i ? "mt-3" : "mt-4"} ${i === news.length - 1 ? "mb-5" : ""}`}>
          {x.k === "offer" && <Mail className="h-7 w-7 shrink-0 text-primary" aria-hidden />}
          <span className="min-w-0 flex-1">
            {x.k !== "offer" && (
              <span className="mb-1.5 flex gap-1" aria-hidden>
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star key={i} className={i <= (x.stars ?? 0) ? "h-7 w-7 fill-primary text-primary" : "h-7 w-7 text-muted-foreground/40"} />
                ))}
              </span>
            )}
            <b className="block font-display text-[1.7rem] leading-none">{x.title}</b>
            {x.text && <span className="mt-1.5 block text-[16px] leading-snug">{x.text}</span>}
          </span>
        </div>
      ))}
      {arcade ? (
        line.length > 2 && (
          <dl className="rx-panel ar-stats mt-4">
            {line.slice(2, 6).map((x) => (
              <div key={x.k}>
                <dd>{x.v}</dd>
                <dt>{String(x.v) === "1" ? oneStat(x.name) : x.name}</dt>
              </div>
            ))}
          </dl>
        )
      ) : (
        <div className="cr-grade">
          <span className="cr-grade-l">{letter(result.grade)}</span>
          <dl>
            {line.slice(0, 6).map((x) => (
              <div key={x.k}>
                <dd>{x.v}</dd>
                <dt>{x.name}</dt>
              </div>
            ))}
          </dl>
        </div>
      )}
      {out.overall && (
        <div className="rx-panel mt-4 p-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[15px] font-semibold">Overall</span>
            <b className="font-display text-[1.9rem] leading-none tabular-nums">
              {out.overall.to > out.overall.from ? (
                <>
                  <span className="text-muted-foreground">{out.overall.from}</span> <ArrowUp className="inline h-5 w-5 text-success" aria-label="up to" /> {out.overall.to}
                </>
              ) : (
                out.overall.to
              )}
            </b>
          </div>
          <span className="mt-3 block h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${Math.round(out.overall.toward * 100)}% of the way to ${out.overall.to + 1}`}>
            <span className="block h-full bg-primary" style={{ width: `${out.overall.toward * 100}%` }} />
          </span>
        </div>
      )}
      {moment && <p className="mt-4 text-[15px] font-semibold leading-snug">{moment}</p>}
      {result.box && (
        <button type="button" onClick={() => setBox(true)} className="rx-alt mt-4">
          Box score
        </button>
      )}
      {box && result.box && <BoxPage sport={sport} box={result.box} us={ask.us.name} them={ask.them.name} head={`${result.won ? "Won" : level ? "Tied" : "Lost"} ${result.score[0]}-${result.score[1]}`} onBack={() => setBox(false)} />}
      {(ask.goals?.length ?? 0) > 0 && (
        <ul className="rx-panel rx-rows mt-4">
          {ask.goals!.map((g, i) => (
            <li key={g.k} className="flex min-h-12 items-center justify-between px-4 text-[15px]">
              <span>{g.t}</span>
              <b className={result.goals?.[i] ? "text-primary" : "text-muted-foreground"}>{result.goals?.[i] ? (pay ? `Done, +${Math.round(pay.each * 100)}%` : "Done") : "Missed"}</b>
            </li>
          ))}
        </ul>
      )}
      {pay && pay.met > 0 && (
        <>
          <span className="relative mt-3 block h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            <span className="absolute inset-y-0 left-0 bg-primary/40" style={{ width: `${(pay.toward.earned ? 1 : pay.toward.to) * 100}%` }} />
            <span className="absolute inset-y-0 left-0 bg-primary" style={{ width: `${pay.toward.from * 100}%` }} />
          </span>
          <p className="mt-2 text-[15px] leading-snug">{towardLine(pay.toward)}</p>
        </>
      )}
      {((out.moves?.length ?? 0) > 0 || (out.gains?.length ?? 0) > 0 || (out.badges?.length ?? 0) > 0 || (out.points?.length ?? 0) > 0) && (
        <>
          <h2 className="rx-h !mb-2">You got better</h2>
          <ul className="rx-panel rx-rows">
            {out.moves?.map((m) => (
              <li key={m.name} className="flex min-h-12 items-center gap-3 px-4 text-[15px]">
                <Sparkles className="h-4 w-4 text-primary" aria-hidden />
                <span className="flex-1 font-semibold">{m.name}</span>
                <span className="text-muted-foreground">{m.mine ? "He has it now" : "New move open"}</span>
              </li>
            ))}
            {out.points?.map((x) => (
              <li key={x.name} className="flex min-h-12 items-center gap-3 px-4 text-[15px]">
                <i className="cr-gem" data-tier={3} aria-hidden />
                <span className="flex-1 font-semibold">{x.name} badges</span>
                <b className="tabular-nums">
                  +{x.n} {x.n === 1 ? "point" : "points"}
                </b>
              </li>
            ))}
            {out.badges!.filter((b) => b.to > b.from).map((b) => (
              <li key={b.id} className="flex min-h-12 items-center gap-3 px-4 text-[15px]">
                <i className="cr-gem" data-tier={b.to} aria-hidden />
                <span className="flex-1 font-semibold">{badge(b.id)}</span>
                <span className="text-muted-foreground">{out.save.player.pie ? `Can go ${RARITIES[b.to - 1]}` : RARITIES[b.to - 1]}</span>
              </li>
            ))}
            {out.gains!.map((g) => (
              <li key={g.k} className="flex min-h-12 items-center gap-3 px-4 text-[15px]">
                <ArrowUp className="h-4 w-4 text-success" aria-hidden />
                <span className="flex-1">{attrName[g.k] ?? "Feel for the game"}</span>
                <b className="tabular-nums">
                  {g.from} to {g.to}
                </b>
              </li>
            ))}
          </ul>
        </>
      )}
      {close.length > 0 && (
        <>
          <h2 className="rx-h !mb-2">Next to go up</h2>
          <p className="-mt-1 mb-2 text-[14px] leading-snug text-muted-foreground">How near each rating is to its next point, and what it becomes.</p>
          <ul className="rx-panel rx-rows">
            {close.map(([k, v]) => (
              <li key={k} className="flex min-h-12 items-center gap-4 px-4 text-[15px]">
                <span className="min-w-0 flex-1 truncate">{attrName[k] ?? "Feel for the game"}</span>
                <span className="cr-mini !m-0 !h-2 !w-[4.5rem]">
                  <i style={{ width: `${v * 100}%` }} />
                </span>
                <b className="w-7 text-right tabular-nums">{(out.save.player.now[k] ?? 0) + 1}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      {fansWas !== undefined && followers(out.save.story.followers) !== followers(fansWas) && (
        <p className="mt-4 text-[14px] text-muted-foreground">
          Followers: {followers(fansWas)} to {followers(out.save.story.followers)}. {out.save.story.followers > fansWas ? "People saw you play. A better night brings more." : "A night like that loses a few."}
        </p>
      )}
      {fired.length > 0 && <p className="mt-4 text-[14px] text-muted-foreground">Badges that showed up: {fired.map(([id, n]) => `${badge(id)}${n > 1 ? ` (${n})` : ""}`).join(", ")}.</p>}
      {[...rest].sort((a, b) => Number(offer(a)) - Number(offer(b))).map((n) => (
        <p key={n} className={badly && offer(n) ? "mt-8 border-t border-border pt-4 text-[14px] leading-snug text-muted-foreground" : "mt-3 text-[15px] leading-snug"}>
          {badly && offer(n) ? `Meanwhile. ${n}` : n}
        </p>
      ))}
    </Page>
  );
}
