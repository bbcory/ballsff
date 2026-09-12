import { createFileRoute } from "@tanstack/react-router";

import { LegalShell } from "./privacy";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Use — Balls League" },
      {
        name: "description",
        content: "Terms of use for the private Balls League fantasy football companion app.",
      },
      { property: "og:title", content: "Terms of Use — Balls League" },
      {
        property: "og:description",
        content: "The rules for using the private Balls League fantasy football app.",
      },
    ],
  }),
  component: TermsPage,
});

const CONTACT = "cory.rines@icloud.com";

function TermsPage() {
  return (
    <LegalShell title="Terms of Use" updated="September 12, 2026">
      <p>
        Balls League is a private, invite-only companion app for one fantasy football league. By
        creating an account you agree to the terms below.
      </p>

      <h2>Who can use it</h2>
      <p>
        Accounts are for members of our league. Do not share your login. The commissioner may remove
        an account at any time.
      </p>

      <h2>Your account</h2>
      <p>
        You are responsible for what happens under your login. Because accounts use a username
        instead of an email address, there is no automatic password reset — ask the commissioner to
        set a new password for you.
      </p>

      <h2>Conduct</h2>
      <ul>
        <li>No harassment, threats, hate speech or sexually explicit material in chat.</li>
        <li>Do not upload photos you do not have the right to share.</li>
        <li>Do not attempt to break, scrape or overload the app.</li>
      </ul>
      <p>
        The commissioner can delete any message or photo and can revoke access for anyone who
        ignores these rules.
      </p>

      <h2>League decisions</h2>
      <p>
        Rankings, awards, trade grades and dues tracking in this app are for fun and record keeping.
        Official league results live on ESPN, and the commissioner has final say on disputes.
      </p>

      <h2>No warranty</h2>
      <p>
        The app is provided as is. Scores, projections and player data come from third-party feeds
        and may be delayed or wrong. We are not liable for any loss that comes from using the app.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about these terms? <a href={`mailto:${CONTACT}`}>{CONTACT}</a>
      </p>
    </LegalShell>
  );
}
