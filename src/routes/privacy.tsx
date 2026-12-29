import { createFileRoute, Link } from "@tanstack/react-router";

import { APP_NAME, LEGAL_NAME, SUPPORT_EMAIL, APP_CONFIG, OFFICIAL_SUPPORT_URL } from "@/lib/app-config";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: `Privacy Policy | ${APP_NAME}` },
      {
        name: "description",
        content: `How ${APP_NAME} collects, uses, stores and deletes the information of people who play in its fantasy football leagues.`,
      },
      { property: "og:title", content: `Privacy Policy | ${APP_NAME}` },
      {
        property: "og:description",
        content: `Privacy policy for the ${APP_NAME} fantasy football platform.`,
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <LegalShell title="Privacy Policy" updated={APP_CONFIG.privacyUpdated}>
      <h2>Who we are</h2>
      <p>
        {APP_NAME} is operated by {LEGAL_NAME}, an individual developer. It is a sports app:
        fantasy leagues that groups of friends run themselves (teams, rosters, lineups, waivers,
        trades, matchups, standings and league chat), live scores, the Lab's fantasy tools, Player
        Cards, Stubs (a log of games you've been to), Games, BB Points and Ask the Big Baller, an
        AI fantasy helper.
      </p>
      <p>
        {APP_NAME} is not affiliated with, endorsed by or sponsored by the NFL, the NFLPA, the NBA,
        the WNBA, MLB, the NHL, the NCAA, ESPN, Yahoo, Sleeper or any professional or college team. Questions?{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Account</strong> — the username you choose and an encrypted (hashed) password. An
          email address is not required to sign up. If you send us one, we only use it to reply.
        </li>
        <li>
          <strong>Profile</strong> — your display name, the league you belong to and the team you
          own.
        </li>
        <li>
          <strong>League activity</strong> — rosters, lineups, waiver claims, trades, scores,
          transactions and commissioner actions.
        </li>
        <li>
          <strong>Your content</strong> — chat messages, direct messages, reactions and any photos
          you upload to chat.
        </li>
        <li>
          <strong>Ask the Big Baller</strong> — the questions you ask, the answers you get, any
          thumbs up or down you give, and how many questions you've used today. Saved as chats you
          can come back to. The app owner can see usage counts and costs, never the text of your
          chats.
        </li>
        <li>
          <strong>Player Cards and BB Points</strong> — the cards and packs you own and open, your
          Set Points, Multipliers, BB Points balance and history, level, challenges and the items
          you unlock. Free picks you make in Live Picks are stored with their result. Card trades
          you send or receive (the cards, the note you add and the outcome), your trade block,
          wishlist and trade board listings, and each card's trade history. The person you trade
          with sees the offer and note; your trade block and listings are visible to other
          signed-in people. The BB Points board shows other signed-in members your name, picture,
          level and points earned this week, unless you've set your stats to friends only or private.
          Finished trades between two public binders can appear in the
          app's recent-trades list.
        </li>
        <li>
          <strong>Games</strong> — the runs you finish (the choices you made, the result and the
          points paid), your Games streak, badges and 1v1 duels. Your display name and scores show
          on Games leaderboards to everyone, your friends or your league, and to the player you
          duel. Daily Grid answers are counted (without your name) to show how rare each answer is.
          In Gameday (Rebuild's head-to-head football and basketball) we keep who played, the teams
          picked, the score, whether someone left early, and your rank and results for each monthly
          season. While a game is on, your phone tells our server every few seconds that you're still
          there and what the score is; only the latest one is kept. What you do during a play goes to
          the other player's phone through our realtime service to run the game and isn't saved.
          Your display name, rank and record show on the ranked standings to signed-in people and to
          whoever you play, and your rank and season titles show on your profile, following your
          Fantasy Stats privacy setting.
          Rebuild franchise saves, exhibition games and the practice field stay on your device and
          are not sent to us. A Rebuild league with friends is the exception: the whole league is
          stored on our servers, with who is in it, each person's team, and the moves you make
          (rotation, signings, draft picks, scouting and trade offers). People in the league, and
          anyone given its code, see your display name and team. Your own offers and scouting are
          only shown to you, and a trade offer is only shown to the person you send it to. Leaving a
          league removes your seat; when the person who started a league deletes it, or deletes their
          account, it is deleted for everyone.
        </li>
        <li>
          <strong>Stubs</strong> — the games, races and events you log as attended, with the venue
          and any note you add. They are private to you unless you turn on showing them on your
          profile.
        </li>
        <li>
          <strong>Device and diagnostics</strong> — basic device type, timestamps and error logs
          needed to find and fix bugs.
        </li>
        <li>
          <strong>In-app usage</strong> — while you are signed in we record which screens you open
          and the actions you take in the app (for example setting a lineup or proposing a trade),
          with the time they happened. Only the app owner can see this, it is used to understand how
          the app is used and to improve it, and it is deleted automatically after 90 days.
        </li>
        <li>
          <strong>Sign-in sessions</strong> — when a session started and was last active, the
          platform (web, iPhone or Android) and your browser's user-agent string. Used for security
          and to understand usage; deleted automatically after 90 days.
        </li>
        <li>
          <strong>ESPN league connection (optional)</strong> — if a commissioner connects a private
          ESPN league to import its history, the ESPN login cookies they paste (called SWID and
          espn_s2) are stored in a locked database table that only our server can read. They are
          used only to read that league from ESPN, never shown in the app, and never shared. Email
          us to have them removed at any time.
        </li>
        <li>
          <strong>Lab leagues (optional)</strong> — leagues you add in the Lab from Sleeper, ESPN or
          MyFantasyLeague: the league ID, which team is yours and a copy of the public rosters, kept
          private to your account. For a private ESPN league you can paste your ESPN login cookies
          (SWID and espn_s2); they're stored in a locked table only our server can read, used only to
          read that league from ESPN, never shown in the app, and deleted when you remove the league.
          Lab alerts about these teams follow your notification settings.
        </li>
        <li>
          <strong>Abuse limits</strong> — to stop spam and repeated sign-up or sign-in attempts, our
          server briefly records your network (IP) address or account ID with the time of the
          request. These records are deleted automatically after 2 days.
        </li>
        <li>
          <strong>Time zone</strong> — your device's time zone name (for example America/New_York),
          saved so notification quiet hours follow your local time.
        </li>
        <li>
          <strong>Locked-out help (optional)</strong> — if you can't get into your account and use the
          form on the Support page, the username, contact details and message you enter, so we can
          get you back in. Closed requests are deleted after 30 days, and every request after 90.
        </li>
        <li>
          <strong>Stub photos (optional)</strong> — a photo you add to a game in Stubs. It's stored
          privately, only you can see it, and it's deleted when you remove it or delete the stub or
          your account.
        </li>
        <li>
          <strong>Invites</strong> — if you sign up with a friend's invite link, we record that they
          invited you so we can give you both the invite reward.
        </li>
        <li>
          <strong>Public league pages (optional)</strong> — a league's commissioner can turn on a public
          page for that league. Anyone with its link can then see the league's name, team names and
          logos, records, points and that week's scores without signing in. Manager names, rosters,
          trades, chat and everything else stay private, and the commissioner can turn the page off at any time.
        </li>
        <li>
          <strong>Moving a league from Sleeper (optional)</strong> — if you import a league, we read that
          league's public details from Sleeper (settings, team names and rosters) using the Sleeper
          username you type in. We never ask for a Sleeper password and nothing is changed on Sleeper.
        </li>
        <li>
          <strong>How you found us</strong> — if the link you first opened carried a short source
          tag (for example the name of the site it was posted on), we keep that tag with your account
          when you sign up, so we can count how many people each place sends. It is not shared with anyone.
        </li>
        <li>
          <strong>Brackets and pick'em</strong> — your picks, tiebreaker and bracket name. After picks
          lock, your bracket name, score and picks can be seen by other players on the leaderboard.
        </li>
        <li>
          <strong>Open leagues (optional)</strong> — if a commissioner lists a league as open, its name,
          format and note are shown to signed-in people looking for a league.
        </li>
        <li>
          <strong>Chat polls</strong> — your vote on a league chat poll, visible to the league as a count.
        </li>
        <li>
          <strong>Career mode</strong> — Your careers are saved on your phone. If you are signed in, a copy
          of each build is also sent to us: the sport, your player's name, position, height, ratings,
          overall, badges, team, season, points, what they have unlocked and when you last played. Story
          text and chats are not sent. The site admin can see this copy and can change a career, for example
          to raise or lower ratings or to give or take back a badge, a piece of gear or a move. Your app
          tells you when that happens, and we keep a record of each change.
        </li>
      </ul>

      <h2>What we do not collect</h2>
      <p>
        We do not collect payment card details (there are no payments in the app), we do not use
        advertising or third-party marketing analytics, and we do not collect your location, your
        contacts, your photo library or health data. We do not sell personal information to anyone.
      </p>

      <h2>How we use it</h2>
      <ul>
        <li>To run your leagues and show matchups, rosters and standings</li>
        <li>To answer your Big Baller questions using your own team and league</li>
        <li>To run Player Cards, packs, BB Points and Stubs</li>
        <li>To deliver league notices such as draft, trade, waiver and scoring updates</li>
        <li>To keep accounts secure and prevent abuse</li>
        <li>To fix bugs and improve the app</li>
        <li>To comply with the law</li>
      </ul>
      <p>
        If you are in a region with data-protection laws such as the GDPR, our legal bases are
        performing the service you asked for, our legitimate interest in security and abuse
        prevention, and your consent where consent is required (for example push notifications).
      </p>

      <h2>Who else touches the data</h2>
      <ul>
        <li>
          <strong>Hosting</strong> — the app is built and hosted with Lovable. The database, sign-in
          and file storage run on Supabase (through Lovable Cloud), and the app's servers run on
          Cloudflare. They store and process accounts, league data and chat on our behalf.
        </li>
        <li>
          <strong>Anthropic</strong> powers Ask the Big Baller with its Claude AI models. Only when
          you ask a question, we send Anthropic your question, recent messages in that chat, and the
          league information needed to answer it: your roster and lineup, your league's scoring,
          your matchup and opponent's team, free agents, standings and public player stats and news.
          Your username, password, other chats and direct messages are never sent. Under Anthropic's
          commercial terms this data is not used to train their models. Claude also writes three
          short things in the app: the weekly power rankings notes, the stories on your league's
          past trades, and the written take under a Start/Sit pick. For those we send team names,
          records, the players involved and their stats. No email, password, chat or direct
          message is sent.
        </li>
        <li>
          <strong>GIPHY</strong> receives the words you type into the GIF search in chat, so it can
          return matching GIFs. Your name and account are not sent.
        </li>
        <li>
          <strong>Sleeper</strong> supplies public NFL player names, schedules and statistics. Your
          private league data and chat are never sent to them.
        </li>
        <li>
          <strong>OneSignal and Firebase Cloud Messaging</strong> deliver push notifications. They
          receive your device's notification token and the alert text, nothing else.
        </li>
      </ul>
      <p>We do not share your information with advertisers or data brokers.</p>
      <p>
        <strong>Big card pulls.</strong> When someone pulls a rare card, the card and the
        collector's username can appear in the app's Top Pulls and in posts to the BB Sports
        Discord and social accounts. Tap "Hide my pulls" in Cards to keep yours out of
        both. Your Binder can appear in the Binder rankings; you can make your Locker and Binder
        private so nobody can open them.
      </p>
      <p>
        Public scores, schedules, standings and player news shown in the Scores section come from
        public sports feeds, including ESPN's public endpoints. Nothing about you is sent to them.
        Player photos in Scores and Games load straight from ESPN's and the NHL's image servers,
        which, like any website image, see your device's network address.
        When you add an outside league in the Lab, we read it from Sleeper, ESPN or
        MyFantasyLeague using only the league ID (and, for a private ESPN league, the cookies you
        provided). MyFantasyLeague players are matched to ours using DynastyProcess's public
        player-ID table.
        If you turn on notifications, the notification service on your phone (Apple or Google)
        receives a device token so alerts can reach you.
      </p>

      <h2>Safety, blocking and reporting</h2>
      <p>
        You can block any member from a chat message, which hides everything they post from you,
        and you can report a message with a reason. Reports are stored with the message text and
        are visible to your commissioner and to us so they can be reviewed and acted on, including
        removing content or an account. You can review your blocks in Safety &amp; Privacy.
      </p>
      <p>
        In Safety &amp; Privacy you can also hide your profile details from people outside your
        leagues and control who can message you.
      </p>

      <h2>How long we keep it</h2>
      <p>
        Account and league data is kept while your account is open. In-app usage and sign-in
        session records are deleted automatically after 90 days.
      </p>
      <p>
        The copy of a build is kept until you delete that career or your account. The record of changes is
        kept until you delete your account.
      </p>
      <p>
        When you delete your account we immediately delete your profile, settings, notifications,
        push tokens, follows, badges, picks, saved items, feedback, usage and session records, your
        Big Baller chats, your Stubs, and your cards, packs and BB Points. Your
        league chat messages stay in the league's conversation with your name replaced by "Deleted
        user", and your direct messages are replaced with "[message removed]". League history,
        scores, trades and results stay with the league so it can keep playing, but are no longer
        linked to you. Anything we could not remove right away is removed within 30 days, except
        records we must keep for security, fraud prevention or legal reasons.
      </p>

      <h2>Your choices</h2>
      <p>
        You can view and correct your details in Profile, and you can delete your account at any
        time from Profile → Delete account. You can also email{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> to ask for access, correction or
        deletion.
      </p>

      <h2>Children</h2>
      <p>
        {APP_NAME} is not directed at children under 13 and we do not knowingly create accounts for
        them. If you believe a child under 13 has an account, email us and we will remove it.
      </p>

      <h2>Security</h2>
      <p>
        We use reasonable technical measures — encrypted connections, hashed passwords and
        access-controlled database rules — to protect your data. No online service can promise
        perfect security.
      </p>

      <h2>Where data lives</h2>
      <p>
        Our servers are located in the United States. If you use the app from elsewhere, your data
        is processed in the United States.
      </p>

      <h2>Changes</h2>
      <p>
        If this policy changes we will post the new version on this page and update the date at the
        top.
      </p>

      <h2>Contact</h2>
      <p>
        {LEGAL_NAME} — <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
      </p>
    </LegalShell>
  );
}

export function LegalShell({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background pb-[max(2rem,var(--safe-bottom))]">
      <header className="sticky top-0 z-10 border-b border-border bg-background pt-[var(--safe-top)]">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <span className="text-sm font-extrabold uppercase tracking-tight">{APP_NAME}</span>
          <Link to="/" className="text-xs font-semibold text-primary">
            Open app
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6">
        <h1 className="text-2xl font-extrabold uppercase tracking-tight">{title}</h1>
        {updated && (
          <p className="mt-1 text-xs uppercase tracking-widest text-muted-foreground">
            Last updated {updated}
          </p>
        )}
        <div className="legal-copy mt-5 space-y-4 text-sm leading-relaxed text-muted-foreground">
          {children}
        </div>
        <LegalFooter />
      </main>
    </div>
  );
}

export function LegalFooter() {
  return (
    <p className="mt-10 text-center text-[11px] text-muted-foreground">
      <Link to="/privacy" className="underline">
        Privacy
      </Link>
      {" · "}
      <Link to="/terms" className="underline">
        Terms
      </Link>
      {" · "}
      <a href={OFFICIAL_SUPPORT_URL} className="underline">
        Support
      </a>
    </p>
  );
}
