import { createFileRoute } from "@tanstack/react-router";

import { MockSetup } from "@/components/draft/mock-setup";

export const Route = createFileRoute("/_league/dynasty-mock")({
  head: () => ({
    meta: [
      { title: "Dynasty Mock Draft — BB Sports" },
      { name: "description", content: "Mock a dynasty startup off the live dynasty rankings in the real draft room, against AI managers who draft to win now, balanced or young." },
      { property: "og:title", content: "Dynasty Mock Draft — BB Sports" },
      { property: "og:description", content: "Practice your dynasty startup with up-to-date dynasty rankings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <MockSetup defaultMode="dynasty" />,
});
