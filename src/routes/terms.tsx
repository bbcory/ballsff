import { createFileRoute } from "@tanstack/react-router";

import { APP_CONFIG, APP_NAME, JURISDICTION, LEGAL_NAME, SUPPORT_EMAIL } from "@/lib/app-config";
import { LegalShell } from "./privacy";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: `Terms of Use | ${APP_NAME}` },
      {
        name: "description",
        content: `The rules for using ${APP_NAME}, a fantasy football platform for private leagues.`,
      },
      { property: "og:title", content: `Terms of Use | ${APP_NAME}` },
      {
        property: "og:description",
        content: `Terms of use for the ${APP_NAME} fantasy football platform.`,
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <LegalShell title="Terms of Use" updated={APP_CONFIG.lastUpdated}>
      <p>
        These terms are an agreement between you and {LEGAL_NAME}, who operates {APP_NAME}. By
        creating an account or using the app you agree to them. If you do not agree, do not use the
        app.
      </p>

      <h2>What {APP_NAME} is</h2>
      <p>
        A sports app. Friends run their own fantasy leagues (football, basketball, hockey, baseball
        and college) with rosters, lineups, waivers, trades, matchups, standings and chat. It also
        has live scores, the Lab's fantasy tools, Player Cards, Stubs, Games, BB Points, Live Picks
        and Ask the Big Baller, an AI fantasy helper.
      </p>

      <h2>Eligibility</h2>
      <p>
        You must be at least 13 years old to have an account. There are no payments in the app; if
        paid features are ever added, they will require you to be 18 or older and these terms will
        be updated first.
      </p>

      <h2>Not affiliated, and not gambling</h2>
      <p>
        {APP_NAME} is not affiliated with, endorsed by or sponsored by the NFL, the NFLPA, the NBA,
        the WNBA, MLB, the NHL, the NCAA, ESPN, Yahoo, Sleeper or any professional or college team or
        player. Fantasy sports played here are games of
        skill among friends. The app does not accept entry fees, does not hold money and does not
        award prizes. Any dues or side bets your league arranges are strictly between you and your
        league members, and we are not part of them.
      </p>
      <p>
        Games are built from public sports statistics; each sport's sources are named at the bottom
        of the Games screen. Baseball statistics come from the Lahman Baseball Database (© Sean
        Lahman, Creative Commons Attribution-ShareAlike 3.0), and the baseball data file the app
        builds from it is shared under that same license.
      </p>

      <h2>BB Points and the shop</h2>
      <p>
        BB Points are earned for free — through your fantasy leagues, watching live games, daily
        challenges, Stubs, free Live Picks, awards, inviting friends, Games, levels and your Player Cards' games. Games are free
        to play: points are never spent to spin, re-spin or enter. That includes the nightly trivia show
        the 1v1 ladder and Gameday's online and ranked games: all are free, nothing is ever put up by a player, and what they pay comes
        from the app (a fixed nightly trivia pool shared by everyone who answers every question, a set
        amount for each right answer, a set amount for a Gameday match, and a set amount for your ladder
        tier or Gameday rank when a monthly season ends, with a set extra and a profile title for first
        place). We can void a result, a rank or what it paid for cheating, arranged results or abuse.
        Trivia questions are written with AI and can contain mistakes; when one does, we may throw that
        question out and pay the players it affected. They cannot be bought with money, sold,
        transferred or exchanged for money or prizes, and they have no cash value. You can spend
        them on card packs, Player Cards and cosmetic items (frames, titles, banners, chat styles
        and taunts). Live Picks are free calls and brackets and pick'em are free to enter: nothing is put at risk and nothing can be lost. Invite rewards are paid once per friend, up to a limit, and only for real accounts; we can withhold them for fake or duplicate accounts. We
        may adjust balances to fix errors or abuse. Taunts must stay friendly; the content rules
        below apply to them.
      </p>

      <h2>Career mode</h2>
      <p>
        The site admin may change your career, including giving or taking away ratings, badges, gear and
        moves. These are game items with no money value.
      </p>

      <h2>Player Cards and packs</h2>
      <ul>
        <li>
          Cards are digital collectibles inside {APP_NAME}. They have no cash value and cannot be
          bought with money, sold or cashed out.
        </li>
        <li>
          You can trade Set Cards (including Moments) with other people in the app, card for card.
          Trades can never include money, BB Points or anything outside the app, and offering or
          asking for any of those for cards is not allowed. A trade is final once accepted, but we
          may reverse trades that were made by mistake, through a bug, or to abuse the app (for
          example, moving cards between accounts one person controls), and we may limit or pause
          trading. Player Cards and Multiplier Cards can't be traded.
        </li>
        <li>
          A Moment locked onto a Player Card stays on it for good: it can't be traded or recycled
          after that. Duplicate cards are kept as spares; recycling a spare turns it into Set Points
          and can't be undone.
        </li>
        <li>
          What's in a pack is random. The chance of every finish and Multiplier is shown in the app
          before you open a pack, and packs are rolled on our server by those numbers. Free packs
          can also be earned in the app (for example a check-in streak, a fantasy matchup win, Live
          Picks or Games); they are never sold. Team and
          Player packs only draw from that team's or player's games this season and can have their
          own price, daily limit and odds, which are shown on the pack before you open it. BB Sports
          may also give packs as gifts, which can promise a finish (for example a guaranteed best
          card); a gift is free and is never sold. Packs can also be bought in a box (for example
          10 or 20 packs) for BB Points at a lower price per pack. A box promises one pack with at
          least the finish shown on the box; every other pack in it uses the normal odds. Box packs
          don't use your daily pack limit and don't count toward the pack guarantees. A box's packs
          are yours when you buy it and stay in the box until you open them. BB Sports may also
          give a gift box, for example to everyone in a league. A gift box is free, can have better
          odds than normal packs (shown on the gift) and its own guaranteed pack, and you pick its
          sport when you open it.
        </li>
        <li>
          A pack's cards are decided the moment you open it. Closing the opening early doesn't
          change or lose them: they're already in your binder, and you can finish opening the pack
          later with the same cards.
        </li>
        <li>
          Each Player Card you own earns BB Points from its player's real games ("Card Pay"): the
          better the game, the more it pays, multiplied by the card's tier (shown in the app). Card
          Pay has a daily limit, starts with the first game after you get the card, and is paid once
          per card per game. A card's tier can also improve the odds in that player's own Player
          packs and unlock profile items, as shown in the app. We may change Card Pay amounts,
          multipliers, limits and perks going forward, or pause it, and we may take back points paid
          by mistake or through abuse.
        </li>
        <li>
          Your first Player Card is free, and from the Cards 3.0 launch everyone gets a second free
          one. Free cards can't be exchanged for anything else.
        </li>
        <li>
          Card XP and tiers come from real games, and sets rotate on a schedule. We may change card
          designs, odds, prices in BB Points, sets and limits going forward, and fix cards created by
          a bug.
        </li>
      </ul>

      <h2>Ask the Big Baller</h2>
      <p>
        Big Baller is an AI helper (powered by Anthropic's Claude models) that answers questions
        about your team using your league's data. Its answers can be wrong, out of date or
        incomplete — check anything important, and the lineup, waiver and trade calls you make are
        yours. It only changes your lineup when you tap to confirm. There are daily question limits,
        and we may pause it. Don't use it to break these terms or to get around league rules.
      </p>

      <h2>Your account</h2>
      <p>
        One account per person. Keep your password private and do not share commissioner
        credentials. You are responsible for activity under your login. Tell us right away if you
        think someone else is using it.
      </p>

      <h2>Your content</h2>
      <p>
        Chat messages, team names, logos and photos you post stay yours. You give us permission to
        store and display them inside the app so your league can see them. Do not post anything
        illegal, hateful, harassing, sexually explicit, or that you do not have the right to share,
        and do not try to break, scrape or overload the app. We may remove content and suspend or
        close accounts that break these rules.
      </p>

      <h2>Zero tolerance for abusive content</h2>
      <p>
        There is no tolerance for objectionable content or abusive members. Harassment, hate
        speech, threats, sexual content and spam are not allowed anywhere in the app.
      </p>
      <ul>
        <li>Tap and hold any chat message to report it with a reason, or block the sender.</li>
        <li>Blocking hides everything that person posts from you immediately.</li>
        <li>
          Reports go to your commissioner and to us. We review every report and act within 24
          hours, removing the content and suspending or deleting the account when warranted.
        </li>
        <li>
          Anything urgent can go straight to <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
        </li>
      </ul>

      <h2>Commissioners</h2>
      <p>
        Each league's commissioner can edit that league's settings, rosters, scores, transactions
        and membership, and has final say on league disputes. Commissioner powers apply only inside
        their own league.
      </p>

      <h2>Availability and sports data</h2>
      <p>
        The app is provided as is, with no uptime guarantee. Scores, projections, injury notes and
        player data come from third-party feeds and may be delayed, incomplete or wrong — Sunday
        stats in particular can lag. Lineup, waiver and trade decisions you make are your own, and
        we are not responsible for outcomes based on bad or late data.
      </p>

      <h2>Intellectual property</h2>
      <p>
        The {APP_NAME} name, design and software belong to {LEGAL_NAME}. Player names, teams and
        statistics are factual sports information supplied by third parties.
      </p>

      <h2>Termination</h2>
      <p>
        You can delete your account at any time from Profile → Delete account. We may suspend or
        close an account that violates these terms or puts the service at risk.
      </p>

      <h2>Disclaimer of warranties</h2>
      <p>
        To the fullest extent the law allows, {APP_NAME} is provided without warranties of any kind,
        express or implied, including merchantability, fitness for a particular purpose and
        non-infringement.
      </p>

      <h2>Limitation of liability</h2>
      <p>
        To the fullest extent the law allows, {LEGAL_NAME} is not liable for indirect, incidental or
        consequential damages, or for lost data or lost league results. Total liability for any
        claim is limited to $50 or the amount you paid us in the past 12 months, whichever is
        greater.
      </p>

      <h2>Indemnity</h2>
      <p>
        You agree to cover {LEGAL_NAME} for claims arising from your content or your misuse of the
        app.
      </p>

      <h2>Governing law</h2>
      <p>
        These terms are governed by the laws of the {JURISDICTION}, without regard to conflict of
        law rules.
      </p>

      <h2>Changes</h2>
      <p>We may update these terms; the new version will be posted here with a new date.</p>

      <h2>Contact</h2>
      <p>
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
      </p>
    </LegalShell>
  );
}
