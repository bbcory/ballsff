import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — Balls League" },
      {
        name: "description",
        content:
          "How the Balls League fantasy football companion app collects, uses and deletes member data.",
      },
      { property: "og:title", content: "Privacy Policy — Balls League" },
      {
        property: "og:description",
        content: "Privacy policy for the private Balls League fantasy football app.",
      },
    ],
  }),
  component: PrivacyPage,
});

const CONTACT = "cory.rines@icloud.com";

function PrivacyPage() {
  return (
    <LegalShell title="Privacy Policy" updated="September 12, 2026">
      <p>
        Balls League is a private companion app for one invite-only fantasy football league. It is
        not a public service and it is not advertising supported. We collect the smallest amount of
        information needed to run the league.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Account details</strong> — the username you choose and an encrypted password. We
          do not ask for an email address or a phone number.
        </li>
        <li>
          <strong>Profile details</strong> — your display name and the fantasy team you claim.
        </li>
        <li>
          <strong>Chat</strong> — the messages and photos you post in the league chat, along with
          who posted them and when.
        </li>
        <li>
          <strong>League activity</strong> — trade proposals, mock drafts, check-ins and other
          actions you take inside the app.
        </li>
      </ul>

      <h2>What we do with it</h2>
      <p>
        It is used only to show the league to its members: rosters, matchups, rankings, chat and
        commissioner tools. We do not sell data, we do not share it with advertisers, and we do not
        use it to build profiles for marketing.
      </p>

      <h2>Public fantasy data</h2>
      <p>
        Team names, records, scores and player information are read from the public ESPN fantasy
        league feed. That information belongs to ESPN and is displayed here for convenience.
      </p>

      <h2>Storage and security</h2>
      <p>
        Data is stored with our hosting provider on encrypted servers. Passwords are hashed and are
        never visible to anyone, including the commissioner, who can only reset them.
      </p>

      <h2>Children</h2>
      <p>The app is intended for members of our league who are 13 or older.</p>

      <h2>Deleting your data</h2>
      <p>
        Email <a href={`mailto:${CONTACT}`}>{CONTACT}</a> and ask for deletion. Your account,
        profile, chat messages and uploaded photos will be removed within 30 days.
      </p>

      <h2>Changes</h2>
      <p>
        If this policy changes we will post the new version here and update the date at the top.
      </p>

      <h2>Contact</h2>
      <p>
        Questions? <a href={`mailto:${CONTACT}`}>{CONTACT}</a>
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
    <div className="min-h-screen bg-background pb-[max(2rem,env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-10 border-b border-border bg-background pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <span className="text-sm font-extrabold uppercase tracking-tight">Balls League</span>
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
      </main>
    </div>
  );
}
