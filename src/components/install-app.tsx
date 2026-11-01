import { useEffect, useState } from "react";
import { Download, Share2, PlusSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { isNativeApp } from "@/lib/median-native";

interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
export function InstallApp() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [hidden, setHidden] = useState(true);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setHidden(isNativeApp() || window.matchMedia("(display-mode: standalone)").matches);
    const capture = (event: Event) => { event.preventDefault(); setPrompt(event as InstallEvent); };
    const installed = () => { setHidden(true); setOpen(false); };
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", installed);
    return () => { window.removeEventListener("beforeinstallprompt", capture); window.removeEventListener("appinstalled", installed); };
  }, []);
  if (hidden) return null;
  return <>
    <Button variant="outline" onClick={async () => { if (!prompt) { setOpen(true); return; } await prompt.prompt(); await prompt.userChoice; setPrompt(null); }}><Download /> Add to home screen</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>BB Sports on your home screen</DialogTitle><DialogDescription>Keep scores and your leagues a tap away.</DialogDescription></DialogHeader>
      <p className="flex items-center gap-2 text-sm"><Share2 className="h-4 w-4 shrink-0 text-primary" /> iPhone: open in Safari, tap Share.</p>
      <p className="flex items-center gap-2 text-sm"><PlusSquare className="h-4 w-4 shrink-0 text-primary" /> Choose Add to Home Screen, then Add.</p>
      <p className="text-sm text-muted-foreground">Android: open the browser menu and choose Install app or Add to Home screen. Internet access is still required.</p>
    </DialogContent></Dialog>
  </>;
}