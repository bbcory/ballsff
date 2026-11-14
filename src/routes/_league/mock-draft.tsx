import { createFileRoute } from "@tanstack/react-router";

import { MockSetup } from "@/components/draft/mock-setup";

export const Route = createFileRoute("/_league/mock-draft")({
  head: () => ({
    meta: [
      { title: "Mock Draft — BB Sports" },
      { name: "description", content: "Mock draft in the real draft room against AI managers that draft off your league's board and fill real roster needs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "Mock Draft — BB Sports" },
      { property: "og:description", content: "Pick your draft slot and mock against the rest of the league." },
    ],
  }),
  component: () => <MockSetup defaultMode="redraft" />,
});
