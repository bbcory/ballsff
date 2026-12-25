import { useState } from "react";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { arcadeOn } from "@/lib/rebuild/arcade";

export const Route = createFileRoute("/rebuild")({
  component: Rebuild,
});

function Rebuild() {
  // `?arcade=1` is remembered the moment any of these pages opens: the address loses it on the first tap.
  useState(arcadeOn);
  return <Outlet />;
}
