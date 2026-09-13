import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_league/scores")({
  component: ScoresLayout,
});

function ScoresLayout() {
  return <Outlet />;
}