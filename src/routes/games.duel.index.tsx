import { createFileRoute, redirect } from "@tanstack/react-router";

/** Build-a-Player 1v1 now starts from the one Versus screen; old links land there. */
export const Route = createFileRoute("/games/duel/")({
  validateSearch: (search: { code?: string }) => ({ code: typeof search["code"] === "string" ? search["code"].slice(0, 12) : undefined }),
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/games/play", search: { kind: "builder", code: search.code } });
  },
});
