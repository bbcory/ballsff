import { createFileRoute, redirect } from "@tanstack/react-router";

// Old/typed /league links land on the league home instead of a 404.
export const Route = createFileRoute("/league")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});
