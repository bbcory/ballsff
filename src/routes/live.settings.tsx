import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/live/settings")({
  component: LiveSettingsLayout,
});

function LiveSettingsLayout() {
  return <Outlet />;
}