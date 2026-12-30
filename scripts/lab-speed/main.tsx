// Every Lab screen, real code, real data, fake server. ?delay=ms slows the two big answers; ?persist keeps the device copy.
import "../../src/styles.css";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRouteWithContext, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { Toaster } from "sonner";
const q = new URLSearchParams(location.search);
const delay = Number(q.get("delay") ?? 0);
const w = globalThis as unknown as { __srv: (n: string, a: unknown) => Promise<unknown>; __calls: { n: string; at: number; bytes?: number }[]; __go: (to: string) => Promise<void>; __qc: QueryClient };
w.__calls = [];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
// The answer as it comes off the wire: text, parsed here, so parsing is in the timing.
const big = async (name: string, file: string) => {
  const text = await (await fetch(`/data/${file}.json`)).text();
  if (delay) await wait(delay);
  w.__calls.push({ n: name + ":bytes", at: performance.now(), bytes: text.length });
  return JSON.parse(text);
};
w.__srv = async (n) => {
  w.__calls.push({ n, at: performance.now() });
  switch (n) {
    case "getLabPool": return big(n, "pool");
    // ?old = the server before Dec 30, 2026: one unpacked answer and no second one.
    case "getLabIntel": return big(n, q.has("old") ? "intel" : "core");
    case "getLabIntelExtra": return q.has("old") ? Promise.reject(new Error("no such function")) : big(n, "extra");
    case "listLabLeagues": return [];
    default: return new Promise(() => {});
  }
};
const qc = new QueryClient({ defaultOptions: { queries: { gcTime: 30 * 60_000, staleTime: 30_000, retry: 0, refetchOnWindowFocus: false } } });
w.__qc = qc;
const pages = import.meta.glob("../../src/routes/lab.*.tsx");
void (async () => {
  const root = createRootRouteWithContext<{ queryClient: QueryClient }>()({ component: () => <><Outlet /><Toaster /></> });
  type R = { update: (o: unknown) => never };
  const lab = ((await import("../../src/routes/lab")).Route as never as R).update({ id: "/lab", path: "/lab", getParentRoute: () => root });
  const kids = await Promise.all(Object.entries(pages).map(async ([file, load]) => {
    const name = file.split("/lab.")[1]!.replace(/\.tsx$/, "");
    const path = name === "index" ? "/" : "/" + name.replace(/\./g, "/");
    return (((await load()) as { Route: R }).Route).update({ id: "/lab" + (name === "index" ? "/" : path), path, getParentRoute: () => lab });
  }));
  const router = createRouter({ routeTree: root.addChildren([(lab as never as { addChildren: (k: unknown[]) => never }).addChildren(kids)]), history: createMemoryHistory({ initialEntries: [q.get("at") ?? "/lab"] }), context: { queryClient: qc } });
  w.__go = (to) => router.navigate({ to } as never);
  if (q.has("persist")) (await import("@/lib/persist-cache")).startPersisting(qc, "u1");
  createRoot(document.getElementById("root")!).render(<QueryClientProvider client={qc}><RouterProvider router={router as never} /></QueryClientProvider>);
})();
