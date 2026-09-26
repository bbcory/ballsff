import { createFileRoute, redirect } from "@tanstack/react-router";

/** The Bank moved to its own Shop page, reachable from every part of the app. */
export const Route = createFileRoute("/predict/bank")({
  beforeLoad: () => {
    throw redirect({ to: "/shop", replace: true });
  },
});
