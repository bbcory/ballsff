/** Settings: the welcome and every pointer, from the top. */
import { useNavigate } from "@tanstack/react-router";
import { Compass } from "lucide-react";
import { replayCareer } from "@/components/career/intro";
import { useApp } from "@/components/rebuild/app/use-app";
import { setIntro } from "@/lib/app-intro";
import { replayKickCards } from "@/lib/rebuild/play/kick-prefs";

export function ShowMeAgain() {
  const [, set] = useApp();
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => {
        set({ toured: false });
        replayCareer();
        replayKickCards();
        setIntro("new");
        void navigate({ to: "/start" });
      }}
      className="panel mt-4 flex w-full items-center gap-2 p-4 text-left"
    >
      <Compass className="h-5 w-5 text-primary" aria-hidden />
      <span className="text-sm font-semibold">Show me again</span>
    </button>
  );
}
