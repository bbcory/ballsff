import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight, Radio, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { announceCreatorAccess, getCreatorAccess } from "@/lib/creator.functions";
import { creatorWelcomeKey, shouldWelcomeCreator } from "@/lib/creator-welcome";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { BrandLogo } from "@/components/brand-logo";

/** Whether this account can open the Creator Center (admins and creators). */
export function useCreatorAllowed() {
  const { user, ready, isCreator, isSiteAdmin } = useAuth();
  const access = useQuery({
    queryKey: ["creator-access", user?.id],
    queryFn: () => getCreatorAccess(),
    enabled: ready && Boolean(user),
    staleTime: 0,
    refetchInterval: 60_000,
    refetchOnWindowFocus: "always",
  });
  // Role rows load with the account, so the entry still shows if the live check is slow or fails.
  return Boolean(user) && (Boolean(access.data) || isCreator || isSiteAdmin);
}

export function CreatorEntry({ className, onWelcomeChange, showButton = true }: { className: string; onWelcomeChange: (open: boolean) => void; showButton?: boolean }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const announce = useServerFn(announceCreatorAccess);
  const allowed = useCreatorAllowed();
  const [open, setOpen] = useState(false);
  const checked = useRef<string | null>(null);
  useEffect(() => {
    if (!user || !allowed || checked.current === user.id) return;
    checked.current = user.id;
    let seen: string | null = null;
    try { seen = localStorage.getItem(creatorWelcomeKey(user.id)); } catch { /* Cosmetic storage is optional. */ }
    if (!shouldWelcomeCreator(allowed, seen)) return;
    setOpen(true);
    void announce().then(() => queryClient.invalidateQueries({ queryKey: ["user-activity", user.id] })).catch(() => { /* Access and onboarding remain available if delivery fails. */ });
  }, [user, allowed, announce, queryClient]);
  useEffect(() => {
    onWelcomeChange(open && allowed);
    return () => onWelcomeChange(false);
  }, [open, allowed, onWelcomeChange]);
  function dismiss() {
    if (user) {
      try { localStorage.setItem(creatorWelcomeKey(user.id), "seen"); } catch { /* Never block entry on storage. */ }
    }
    setOpen(false);
  }
  if (!user || !allowed) return null;
  return <>
    {showButton && (
      <Button asChild size="icon" variant="ghost" className={`${className} border-lab/40 text-lab`}>
        <Link to="/admin/creator" aria-label="Creator Center" title="Creator Center"><Radio className="h-4 w-4" /></Link>
      </Button>
    )}
    <Dialog open={open} onOpenChange={(value) => { if (!value) dismiss(); }}>
      <DialogContent className="creator-hub w-[calc(100%_-_2rem)] max-w-sm max-h-[calc(100dvh_-_4rem)] overflow-y-auto rounded-lg border-lab/40 p-6">
        <div className="flex items-center gap-3 pr-5"><BrandLogo className="h-16 w-16 shrink-0" /><div className="flex items-center gap-2 text-xs font-bold uppercase text-lab"><Radio className="h-4 w-4" />Creator Center</div></div>
        <DialogTitle className="text-3xl leading-tight">You have Creator access.</DialogTitle>
        <DialogDescription className="text-base text-foreground">You can now use the Creator Center.</DialogDescription>
        <div className="border-y border-border py-4">
          <p className="flex items-start gap-2 text-sm text-muted-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-dynasty" />Posts that go app-wide still need Cory’s approval.</p>
        </div>
        <Button asChild className="h-11"><Link to="/admin/creator" onClick={dismiss}>Open Creator Center<ArrowUpRight className="h-4 w-4" /></Link></Button>
        <Button variant="ghost" onClick={dismiss}>Not now</Button>
      </DialogContent>
    </Dialog>
  </>;
}