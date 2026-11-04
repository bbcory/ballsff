import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { forgetImage, shrinkImage, TEAM_LOGO_BUCKET } from "@/lib/images";
import { updateMyTeam } from "@/lib/profile.functions";
import { TeamLogo } from "@/components/league/identity";
import { CoManagersSection } from "@/components/league/co-managers-section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type EditableTeam = {
  id: string;
  name: string;
  abbr: string;
  slogan?: string | null;
  logo_url?: string | null;
};

export function TeamEditDialog({
  leagueId,
  team,
  open,
  onOpenChange,
}: {
  leagueId: string;
  team: EditableTeam;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const save = useServerFn(updateMyTeam);
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(team.name);
  const [abbr, setAbbr] = useState(team.abbr ?? "");
  const [slogan, setSlogan] = useState(team.slogan ?? "");
  const [logoPath, setLogoPath] = useState<string | null>(team.logo_url ?? null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(team.name);
    setAbbr(team.abbr ?? "");
    setSlogan(team.slogan ?? "");
    setLogoPath(team.logo_url ?? null);
  }, [open, team]);

  async function pickLogo(file: File) {
    if (!user) return;
    setBusy(true);
    try {
      const blob = await shrinkImage(file, 512);
      const path = `${user.id}/${team.id}-${Date.now()}.jpg`;
      const { error } = await supabase.storage
        .from(TEAM_LOGO_BUCKET)
        .upload(path, blob, { contentType: "image/jpeg", upsert: true });
      if (error) throw new Error(error.message);
      forgetImage(TEAM_LOGO_BUCKET, path);
      setLogoPath(path);
      toast.success("Logo ready — hit save.");
    } catch {
      toast.error("That image didn't upload.");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setBusy(true);
    try {
      await save({ data: { leagueId, teamId: team.id, name, abbr, slogan, logoPath } });
      await qc.invalidateQueries();
      toast.success("Team updated");
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the team.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[min(420px,92vw)]">
        <DialogHeader>
          <DialogTitle>Edit team</DialogTitle>
          <DialogDescription>Your logo and name show up everywhere in the league.</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <TeamLogo name={name || team.name} path={logoPath} size={64} />
            <div className="flex flex-col gap-1.5">
              <Button variant="outline" size="sm" disabled={busy} onClick={() => fileRef.current?.click()}>
                <ImagePlus className="mr-1.5 h-4 w-4" /> Upload logo
              </Button>
              {logoPath && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  disabled={busy}
                  onClick={() => setLogoPath(null)}
                >
                  <Trash2 className="mr-1.5 h-4 w-4" /> Remove
                </Button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void pickLogo(f);
              }}
            />
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Team name
            </span>
            <Input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Abbreviation
            </span>
            <Input
              value={abbr}
              maxLength={4}
              autoCapitalize="characters"
              onChange={(e) => setAbbr(e.target.value.toUpperCase())}
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Slogan
            </span>
            <Input
              value={slogan}
              maxLength={80}
              placeholder="Trash talk goes here"
              onChange={(e) => setSlogan(e.target.value)}
            />
          </label>

          <Button className="h-11 w-full" disabled={busy} onClick={() => void submit()}>
            Save team
          </Button>

          <CoManagersSection leagueId={leagueId} teamId={team.id} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
