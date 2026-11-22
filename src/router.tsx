import { RouteLoading } from "@/components/brand-splash";
import { sameLeaguePlaceholder } from "@/lib/league-scope";
import { scrollKeyOf } from "@/lib/nav-history";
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
        // Never carry one league's data onto another league's screen.
        placeholderData: sameLeaguePlaceholder,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Returning to a section re-opens its last screen as a new history entry that carries the
    // old entry's scroll key (state.__bbScroll), so the screen comes back where you left it.
    getScrollRestorationKey: (location) => scrollKeyOf(location),
    // The fantasy shell scrolls an inner <main> rather than the window, and the
    // router hands that container the previous screen's scroll position — so a
    // screen you'd never opened (Site admin, say) started wherever the last one
    // left off. Keep it at the top, like the window-scrolled screens already do.
    scrollToTopSelectors: ['[data-scroll-restoration-id="league-main"]'],
    defaultPreload: "intent",
    // Small in-place loader, not the full splash: the surrounding shell
    // (top bar, tabs, bottom nav) stays visible and usable while a screen
    // loads, so there's always something on screen to interact with.
    defaultPendingComponent: RouteLoading,
    // If a screen isn't ready almost at once, switch to it and show its loader
    // rather than leaving the old screen frozen on the display.
    defaultPendingMs: 150,
    // Once the loader shows, it only has to stay long enough not to flicker.
    // The library default (500 ms) held finished screens back for no reason.
    defaultPendingMinMs: 150,
    defaultPreloadDelay: 30,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
