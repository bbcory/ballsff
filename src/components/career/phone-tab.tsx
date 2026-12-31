/** Career — the phone: who's talking to him, and what's being said about him. */
import { useState } from "react";
import { ChevronRight, Newspaper } from "lucide-react";
import type { CareerSave } from "@/lib/career/contract";
import type { Played } from "@/lib/career/story/types";
import { followers } from "@/lib/career/stats";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { Page } from "@/components/rebuild/app/frame";
import { Pills } from "@/components/rebuild/app/stage";
import { Face } from "./story-view";

const TALK = new Set(["text", "group", "call", "scene", "interview", "press"]);
/** What he said and what came back, after the scene. */
const answered = (p: Played) => {
  const c = p.choices?.find((x) => x.id === p.pick);
  return c ? [c.act ? { who: "narrator", name: "", t: c.act } : { who: "me", name: "", t: c.t }, ...(c.then ?? [])] : [];
};

/** A message is from somebody. In the new look a scene with no sender (only what he saw) isn't a row with no name: it's under About you. */
const talks = (p: Played) => TALK.has(p.kind) && (!arcadeOn() || p.kind === "group" || !!p.name);

export function PhoneTab({ save, onRead }: { save: CareerSave; onRead: () => void }) {
  const [part, setPart] = useState<"messages" | "news">("messages");
  const [open, setOpen] = useState<string | null>(null);
  const [story, setStory] = useState<Played | null>(null);
  const { log, queue } = save.story;
  const threads = new Map<string, Played[]>();
  for (const p of log) if (talks(p)) threads.set(p.kind === "group" ? (p.title ?? "Team chat") : p.name, [...(threads.get(p.kind === "group" ? (p.title ?? "Team chat") : p.name) ?? []), p]);
  const list = [...threads.entries()].sort((a, b) => b[1].at(-1)!.at - a[1].at(-1)!.at);
  const news = log.filter((p) => !talks(p)).reverse();
  const thread = open ? (threads.get(open) ?? []) : [];
  return (
    <>
      <div className="mb-3 mt-1 flex items-end justify-between">
        <h1 className="font-display text-[2.6rem] leading-[0.9]">Phone</h1>
        <span className="text-[13px] text-muted-foreground">{followers(save.story.followers)} followers</span>
      </div>
      <Pills label="Show" value={part} options={[{ v: "messages", label: "Messages" }, { v: "news", label: "About you" }] as const} onPick={setPart} />
      {queue.length > 0 && (
        <button type="button" onClick={onRead} className="cr-ping mt-3">
          <Face name={queue[0]!.name || "?"} size={38} />
          <span className="min-w-0 flex-1">
            <b>New</b>
            <span>{queue[0]!.name || "Something about you"}</span>
          </span>
          <ChevronRight className="h-5 w-5 opacity-60" aria-hidden />
        </button>
      )}
      {part === "messages" &&
        (list.length ? (
          <ul className="cr-threads">
            {list.map(([name, ps]) => {
              const last = ps.at(-1)!;
              const line = [...last.beats.filter((b) => b.who !== "narrator"), ...answered(last)].at(-1);
              return (
                <li key={name}>
                  <button type="button" onClick={() => setOpen(name)}>
                    <Face name={name} size={48} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <b className="truncate">{name}</b>
                        <small>{last.when}</small>
                      </span>
                      <span className="block truncate">
                        {line?.who === "me" ? "You: " : ""}
                        {line?.t}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="cr-empty">Nobody has texted yet. Go play somebody.</p>
        ))}
      {part === "news" &&
        (news.length ? (
          <ul className="cr-threads">
            {news.map((p) => (
              <li key={`${p.id}${p.at}`}>
                <button type="button" onClick={() => setStory(p)}>
                  <span className="cr-news-i">
                    <Newspaper className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block leading-snug">{p.title ?? "What people are saying"}</b>
                    <span className="block truncate">{p.kind === "feed" ? p.beats[0]?.t : [p.name, p.when].filter(Boolean).join(", ")}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="cr-empty">Nothing yet. That changes with one good night.</p>
        ))}
      {open && (
        <Page title={open} onBack={() => setOpen(null)}>
          <div className="cr-thread !p-0">
            {thread.map((p) => (
              <div key={`${p.id}${p.at}`} className="contents">
                <span className="cr-when">{p.when}</span>
                {[...p.beats, ...answered(p)].map((l, i, all) =>
                  l.who === "narrator" ? (
                    <p key={i} className="cr-aside">
                      {l.t}
                    </p>
                  ) : (
                    <div key={i} className="cr-msg" data-me={l.who === "me" ? "1" : undefined}>
                      {l.who !== "me" && (p.kind === "group" || l.name !== open) && all[i - 1]?.name !== l.name && <small>{l.name}</small>}
                      <p>{l.t}</p>
                    </div>
                  ),
                )}
              </div>
            ))}
          </div>
        </Page>
      )}
      {story && (
        <Page title={story.when} onBack={() => setStory(null)}>
          {story.title && <h2 className="font-display text-[2.1rem] leading-[0.95]">{story.title}</h2>}
          {story.name && <p className="mt-2 text-[13px] text-muted-foreground">{story.name}</p>}
          {story.beats.map((b, i) => (
            <p key={i} className="mt-4 text-[17px] leading-relaxed">
              {b.t}
            </p>
          ))}
        </Page>
      )}
    </>
  );
}
