import { useEffect, useState } from "react";
import { ClipboardCopy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { dropReport, keptReport, phoneWords, reportText } from "@/lib/rebuild/phone-report";

/** Site Admin, beside the arcade switch: how the last screens with 3D did on this phone, as text to paste. Nothing leaves the phone unless he pastes it. */
export function PhoneReport() {
  const { isSiteAdmin } = useAuth();
  const [on, setOn] = useState(false);
  useEffect(() => setOn(arcadeOn()), []);
  return isSiteAdmin && on ? <PhoneReportPanel /> : null;
}
export function PhoneReportPanel() {
  const [text, setText] = useState("");
  const [said, setSaid] = useState<"" | "copied" | "by hand" | "cleared">("");
  const copy = async () => {
    const t = reportText(keptReport(), phoneWords(navigator.userAgent, window.screen.width, window.screen.height, window.devicePixelRatio || 1));
    setText(t);
    // (Where the phone doesn't let a page copy, the text stands there to be marked.)
    setSaid(await navigator.clipboard.writeText(t).then(() => "copied" as const, () => "by hand" as const));
  };
  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2"><ClipboardCopy className="h-4.5 w-4.5 text-primary" /><p className="font-bold">Phone report (only you)</p></div>
      <p className="text-xs text-muted-foreground">How fast the last 20 games and 3D screens opened and ran on this phone. It stays on the phone until you copy and paste it. No names or account details in it.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => void copy()}>Copy phone report</Button>
        <Button type="button" variant="outline" onClick={() => (dropReport(), setText(""), setSaid("cleared"))}>Clear</Button>
      </div>
      <p role="status" className="text-xs font-semibold text-foreground">
        {said === "copied" ? "Copied. Paste it to Claude." : said === "by hand" ? "This phone won't copy by itself. Mark the text below and copy it." : said === "cleared" ? "Cleared." : ""}
      </p>
      {text && <textarea readOnly aria-label="Phone report" value={text} onFocus={(e) => e.currentTarget.select()} className="h-40 w-full rounded-xl border border-border bg-background p-2 text-xs text-foreground" />}
    </div>
  );
}
