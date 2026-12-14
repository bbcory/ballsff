import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Camera, ImagePlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { updateMyProfile } from "@/lib/profile.functions";
import { AVATAR_BUCKET, PROFILE_BANNER_BUCKET, forgetImage, shrinkImage, useStoredImage } from "@/lib/images";
import { UserAvatar } from "@/components/league/identity";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_league/profile-edit")({ head: () => ({ meta: [{ title: "Edit Profile — BB Sports" }, { name: "description", content: "Update your BB Sports profile and photos." }, { property: "og:title", content: "Edit Profile — BB Sports" }, { property: "og:description", content: "Update your BB Sports profile and photos." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }), component: ProfileEditPage });

function ProfileEditPage() {
  const { user, profile, refresh } = useAuth();
  const save = useServerFn(updateMyProfile);
  const avatarRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);
  const bannerUrl = useStoredImage(PROFILE_BANNER_BUCKET, profile?.banner_path);
  const [displayName, setDisplayName] = useState(""); const [username, setUsername] = useState(""); const [bio, setBio] = useState(""); const [location, setLocation] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { setDisplayName(profile?.display_name ?? ""); setUsername(profile?.username ?? ""); setBio(profile?.bio ?? ""); setLocation(profile?.location ?? ""); }, [profile]);
  async function upload(file: File, kind: "avatar" | "banner") { if (!user) return; setBusy(true); try { const bucket = kind === "avatar" ? AVATAR_BUCKET : PROFILE_BANNER_BUCKET; const blob = await shrinkImage(file, kind === "avatar" ? 512 : 1400); const path = `${user.id}/${kind}-${Date.now()}.jpg`; const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: "image/jpeg", upsert: true }); if (error) throw error; forgetImage(bucket, path); await save({ data: kind === "avatar" ? { avatarPath: path } : { bannerPath: path } }); await refresh(); toast.success(`${kind === "avatar" ? "Photo" : "Banner"} updated`); } catch { toast.error("That image didn't upload."); } finally { setBusy(false); } }
  async function saveProfile() { setBusy(true); try { await save({ data: { displayName, username, bio, location } }); await refresh(); toast.success("Profile saved"); } catch (error) { toast.error(error instanceof Error ? error.message : "Couldn't save that."); } finally { setBusy(false); } }
  return <div className="mx-auto max-w-lg pb-6"><PageHeader eyebrow="My Account" title="Edit profile" description="Your public identity across BB Sports." />
    <section className="overflow-hidden rounded-lg border border-border bg-surface-1">
      <button type="button" onClick={() => bannerRef.current?.click()} className="relative h-32 w-full overflow-hidden bg-surface-2">{bannerUrl ? <img loading="lazy" decoding="async" src={bannerUrl} alt="Profile banner" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center gap-2 text-xs text-muted-foreground"><ImagePlus className="h-4 w-4" /> Add banner</span>}</button>
      <input ref={bannerRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const file=e.target.files?.[0]; e.target.value=""; if(file) void upload(file,"banner"); }} />
      <div className="space-y-4 p-4"><div className="flex items-center gap-3"><button type="button" className="relative" onClick={() => avatarRef.current?.click()}><UserAvatar name={displayName || username || "You"} path={profile?.avatar_path ?? null} size={72} /><span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface-2 text-primary"><Camera className="h-4 w-4" /></span></button><div><p className="font-semibold">Profile photo</p><p className="text-[11px] text-muted-foreground">Tap the photo to replace it.</p></div></div><input ref={avatarRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const file=e.target.files?.[0]; e.target.value=""; if(file) void upload(file,"avatar"); }} />
      <Field label="Display name"><Input value={displayName} maxLength={40} onChange={(e)=>setDisplayName(e.target.value)} /></Field><Field label="Username"><Input value={username} maxLength={24} onChange={(e)=>setUsername(e.target.value)} /><span className="text-[10px] text-muted-foreground">Your sign-in name can change once every 30 days.</span></Field><Field label="Bio"><Textarea value={bio} maxLength={160} rows={3} onChange={(e)=>setBio(e.target.value)} /><span className="block text-right text-[10px] text-muted-foreground">{bio.length}/160</span></Field><Field label="Location"><Input value={location} maxLength={60} placeholder="City, State" onChange={(e)=>setLocation(e.target.value)} /></Field><Button className="h-11 w-full" disabled={busy} onClick={()=>void saveProfile()}>{busy ? "Saving…" : "Save profile"}</Button></div>
    </section></div>;
}
function Field({label,children}:{label:string;children:React.ReactNode}) { return <label className="block space-y-1.5"><span className="text-[10px] font-bold uppercase text-muted-foreground">{label}</span>{children}</label>; }
