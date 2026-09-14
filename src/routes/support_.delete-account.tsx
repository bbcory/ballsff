import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/support_/delete-account")({
  beforeLoad: () => {
    throw redirect({ to: "/support", hash: "delete-account" });
  },
});
