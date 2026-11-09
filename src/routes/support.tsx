import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { submitLockedOut } from "@/lib/feedback.functions";

import { APP_NAME, DELETE_ACCOUNT_MAILTO, SUPPORT_EMAIL } from "@/lib/app-config";
import { LegalShell } from "./privacy";
import { useBallerOn } from "@/components/baller/use-baller-on";

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: `Support | ${APP_NAME}` },
      {
        name: "description",
        content: `Help, contact details and account deletion for the ${APP_NAME} fantasy football app.`,
      },
      { property: "og:title", content: `Support | ${APP_NAME}` },
      {
        property: "og:description",
        content: `Get help with ${APP_NAME}, or delete your account.`,
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SupportPage,
});

function SupportPage() {
  const ballerOn = useBallerOn();
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash === "#locked-out") {
      document.getElementById("locked-out")?.scrollIntoView({ behavior: "smooth" });
    }
    if (window.location.hash === "#delete-account") {
      document.getElementById("delete-account")?.scrollIntoView({ behavior: "smooth" });
    }
  }, []);

  return (
    <LegalShell title="Support">
      <p>
        {APP_NAME} is a fantasy football platform for private leagues — rosters, lineups, waivers,
        trades, live matchups, standings and league chat, all in one place. It is not affiliated
        with the NFL, ESPN, Yahoo or Sleeper.
      </p>

      <h2>Contact us</h2>
      <p>
        Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. We reply within 1–2 business
        days.
      </p>

      <h2 id="locked-out">Can't get in?</h2>
      <p>Forgot your password and don't have a recovery code? Send this and we'll set a temporary password for you.</p>
      <LockedOutForm />

      <h2>Common questions</h2>
      <ul>
        <li>
          <strong>How do I join a league?</strong> Open Leagues, enter the invite code your
          commissioner sent you, then claim an open team.
        </li>
        <li>
          <strong>How do I add, drop, claim or trade?</strong> Open Players to add a free agent (or
          file a waiver claim while waivers are running), My Team to drop someone, and Trades to
          propose a deal to another owner.
        </li>
        <li>
          <strong>I forgot my password.</strong> Accounts use a username instead of an email, so
          your commissioner can set a new password for you from the commissioner tools.
        </li>
        <li>
          <strong>Login trouble on iPhone.</strong> Sign in inside the app itself rather than a link
          opened in a mail or social in-app browser — those windows discard the session when they
          close.
        </li>
        <li>
          <strong>Scores look stale.</strong> Pull down to refresh or reopen the app. Live stats
          come from a third-party feed and can lag a minute behind the broadcast.
        </li>
        {ballerOn ? <li>
          <strong>What is Ask the Big Baller?</strong> An AI helper that knows your roster, your
          league's scoring and your matchup. Tap the gold orb at the top of the app or the ask bar on
          Home. You get 10 quick questions and 2 deep breakdowns a day, reset at midnight Eastern.
          It only changes your lineup when you tap to confirm.
        </li> : null}
        <li>
          <strong>How do Player Cards and packs work?</strong> Your first Player Card is free and
          you get a free pack every day in Cards. Every pack shows its odds before you open it, and
          duplicates turn into Set Points. Cards level up from the player's real games. Tap "Hide my
          pulls" if you don't want your big pulls shown.
        </li>
        <li>
          <strong>How do I earn BB Points?</strong> Play in your leagues, follow live games, clear
          the 3 daily challenges, make free Live Picks and log games in Stubs. The Points page shows
          every way to earn and the 30-level ladder. Points can't be bought and have no cash value.
        </li>
        <li>
          <strong>How do I log a game I went to?</strong> Open Stubs and tap Log a game, or tap the
          ticket on any game's page ("I'm here" during the game). Games, races and tournaments all
          count, and each one goes in your passport.
        </li>
        <li>
          <strong>Can I get advice for my Sleeper or ESPN team?</strong> Yes. In the Lab, open
          Leagues and connect your team — trade checks, start/sit and pickups then use that
          league's scoring.
        </li>
        <li>
          <strong>Can the app open straight to Fantasy or Live?</strong> Yes. Go to Settings → When
          the app opens, or press and hold the Fantasy or Live tile on Home.
        </li>
        <li>
          <strong>Is this an official NFL or ESPN app?</strong> No. Player names and statistics are
          public sports data from a third-party feed.
        </li>
      </ul>

      <h2>Commissioners</h2>
      <p>
        Commissioners can edit rosters, fix scores, force transactions, reassign teams, veto trades
        and change league settings from the commissioner tools. If you need something undone that
        the tools can't reach, email us with your league name and what happened.
      </p>

      <h2>Reporting a bug</h2>
      <p>
        The fastest way is <Link to="/feedback" search={{ from: "/support" }}>Send feedback</Link> —
        it attaches your device automatically and lets you add a screenshot. You can also email us
        with your device, the screen you were on, what you tapped, and what happened instead.
      </p>

      <h2 id="delete-account">Delete your account</h2>
      <p>
        In the app: <strong>Profile → Delete account</strong>, then type DELETE to confirm. Your
        login, profile and personal details are removed immediately, your team is released so the
        commissioner can reassign it, and your chat messages show as "Deleted user". Your league,
        its history and its scores keep going for everyone else.
      </p>
      <p>
        Can't reach the app? <a href={DELETE_ACCOUNT_MAILTO}>Email a deletion request</a> and we
        will complete it within 30 days.
      </p>
    </LegalShell>
  );
}

function LockedOutForm() {
  const [username, setUsername] = useState("");
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | string>("idle");
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    try {
      await submitLockedOut({ data: { username, contact, message } });
      setState("sent");
    } catch (err) {
      setState(err instanceof Error ? err.message : "Couldn't send that.");
    }
  }
  if (state === "sent") return <p className="rounded-lg border border-border p-3 text-sm">Got it. We'll reach out at <b>{contact}</b> with a temporary password.</p>;
  return (
    <form onSubmit={(e) => void send(e)} className="not-prose space-y-2 rounded-lg border border-border p-3">
      <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Your username" autoCapitalize="none" className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm" />
      <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="How to reach you (email, phone, Discord or X)" className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm" />
      <textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Anything else (optional)" rows={2} className="w-full rounded-md border border-border bg-background p-3 text-sm" />
      {state !== "idle" && state !== "busy" && <p className="text-sm text-destructive">{state}</p>}
      <button type="submit" disabled={state === "busy"} className="h-10 w-full rounded-md bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">{state === "busy" ? "Sending…" : "Send request"}</button>
    </form>
  );
}
