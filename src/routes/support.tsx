import { createFileRoute } from "@tanstack/react-router";

import { LegalShell } from "./privacy";

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: "Support — Balls League" },
      {
        name: "description",
        content: "Get help with the Balls League fantasy football companion app.",
      },
      { property: "og:title", content: "Support — Balls League" },
      {
        property: "og:description",
        content: "Help and contact details for the Balls League fantasy football app.",
      },
    ],
  }),
  component: SupportPage,
});

const CONTACT = "cory.rines@icloud.com";

function SupportPage() {
  return (
    <LegalShell title="Support">
      <p>
        Balls League is a private companion app for one fantasy football league. It shows rosters,
        matchups, power rankings, draft tools, trades, trophies and league chat alongside our ESPN
        league.
      </p>

      <h2>Common questions</h2>
      <ul>
        <li>
          <strong>I forgot my password.</strong> Email the commissioner and he will set a new one
          for you — there is no email reset because accounts use usernames only.
        </li>
        <li>
          <strong>My team is wrong.</strong> Open Profile and pick the right team.
        </li>
        <li>
          <strong>Scores look stale.</strong> Pull down or reopen the app; scores come from ESPN and
          refresh on load.
        </li>
        <li>
          <strong>Delete my account.</strong> Email the address below and it is removed within 30
          days.
        </li>
      </ul>

      <h2>Contact</h2>
      <p>
        Email <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. Replies usually come within a couple of
        days.
      </p>
    </LegalShell>
  );
}
