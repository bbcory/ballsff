import { RouteLoading } from "@/components/brand-splash";
import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Keep screens we've already visited in memory so switching tabs paints
        // instantly from cache and refreshes quietly behind it.
        gcTime: 30 * 60_000,
        staleTime: 30_000,
        retry: 1,
        refetchOnWindowFocus: false,
        placeholderData: (prev: unknown) => prev,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPendingComponent: BrandSplash,
    defaultPendingMs: 400,
    defaultPreloadDelay: 30,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
