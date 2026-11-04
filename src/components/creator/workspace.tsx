import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowUpRight, Database, History, Link as LinkIcon, Radio, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { CreatorTeamAccess } from "./team-access";

export type StudioTab = "queue" | "content" | "intel" | "history" | "library";
const tabs = [{ key: "content", label: "Content Studio", detail: "Cards, comparisons & charts", icon: Wand2 }, { key: "queue", label: "Live Stream Desk", detail: "Viewer decisions", icon: Radio }, { key: "intel", label: "Intel Research", detail: "Players & matchups", icon: Database }, { key: "library", label: "Library & History", detail: "Saved posts & reviews", icon: History }] as const;

export function CreatorWorkspace({ tab, onTab, children }: { tab: StudioTab; onTab: (tab: StudioTab) => void; children: ReactNode }) {
  const { isSiteAdmin } = useAuth();
  return <main className="creator-hub min-h-[100dvh] pb-[max(2rem,var(--safe-bottom))]">
    <header className="creator-masthead pt-[max(1rem,var(--safe-top))]"><div className="mx-auto max-w-[1440px] px-4 sm:px-8"><div className="flex items-center justify-between gap-3"><Button asChild variant="ghost" size="sm"><Link to={isSiteAdmin ? "/admin" : "/settings"}><ArrowLeft className="h-4 w-4" />{isSiteAdmin ? "Admin" : "Account"}</Link></Button><span className="flex items-center gap-2 text-[10px] font-bold uppercase text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-dynasty" />Private creator workspace</span></div><div className="flex flex-wrap items-center justify-between gap-5 py-6"><div className="flex items-center gap-4"><BrandLogo className="h-20 w-20 sm:h-24 sm:w-24" /><div><p className="text-xs font-bold uppercase text-lab">BB Sports · Creator team</p><h1 className="mt-1 text-4xl leading-none sm:text-5xl">Creator Studio</h1><p className="mt-2 text-xs text-muted-foreground">The next take starts here.</p></div></div><div className="flex flex-wrap gap-2">{isSiteAdmin && <CreatorTeamAccess />}<Button asChild variant="outline"><Link to="/ask">Viewer portal<ArrowUpRight className="h-4 w-4" /></Link></Button><Button onClick={() => void navigator.clipboard.writeText("https://bbsports.app/ask").then(() => toast.success("Submission link copied")).catch(() => toast.error("Couldn’t copy link"))}><LinkIcon className="h-4 w-4" />Copy bio link</Button></div></div><nav className="creator-navigation flex gap-1 overflow-x-auto" aria-label="Creator workspace">{tabs.map((t) => <Button key={t.key} variant="ghost" aria-current={(tab === "history" ? "library" : tab) === t.key ? "page" : undefined} onClick={() => onTab(t.key)} className="h-auto shrink-0 gap-3 rounded-none px-4 py-4 sm:px-6"><t.icon className="h-5 w-5" /><span className="text-left"><span className="block text-sm font-semibold">{t.label}</span><span className="mt-1 hidden text-[10px] text-muted-foreground sm:block">{t.detail}</span></span></Button>)}</nav></div></header>
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8">{children}</div>
  </main>;
}