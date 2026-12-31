/**
 * Jump In — how to play, in seven short cards. Shown once the first time
 * someone opens the start screen, and from the "How to play" button after.
 */
import { useState, type ReactNode } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { KICK_HAND } from "@/lib/rebuild/play/kick-hand";
import { small } from "@/components/rebuild/gameday/small";

const dot = (cx: number, cy: number, fill: string, r = 7) => <circle cx={cx} cy={cy} r={r} className={fill} />;

/** Small diagrams: field green from the app's own colors, players as dots. */
const ART: ReactNode[] = [
  // Throwing: pull back, ball goes forward.
  <svg key="a" viewBox="0 0 200 110" className="h-full w-full">
    {dot(100, 62, "fill-primary")}
    <path d="M100 62 L100 100" className="stroke-foreground" strokeWidth="3" strokeDasharray="5 4" />
    <circle cx="100" cy="100" r="9" className="fill-none stroke-foreground" strokeWidth="2" />
    <path d="M100 56 Q112 30 140 14" className="fill-none stroke-primary" strokeWidth="3" />
    {dot(140, 14, "fill-foreground", 5)}
    <text x="112" y="104" className="fill-muted-foreground text-[9px]">pull back</text>
  </svg>,
  // Running: stick and moves.
  <svg key="b" viewBox="0 0 200 110" className="h-full w-full">
    <path d="M60 95 Q80 60 70 40 Q62 22 96 12" className="fill-none stroke-primary" strokeWidth="3" />
    {dot(60, 95, "fill-primary")}
    {dot(84, 50, "fill-muted-foreground")}
    {dot(58, 30, "fill-muted-foreground")}
    <circle cx="150" cy="72" r="24" className="fill-none stroke-foreground/50" strokeWidth="2" />
    {dot(158, 62, "fill-foreground", 9)}
  </svg>,
  // Play call: three cards.
  <svg key="c" viewBox="0 0 200 110" className="h-full w-full">
    {[18, 76, 134].map((x, i) => (
      <g key={x}>
        <rect x={x} y="26" width="48" height="60" rx="8" className={i === 1 ? "fill-primary/25 stroke-primary" : "fill-none stroke-foreground/40"} strokeWidth="2" />
        <path d={i === 0 ? `M${x + 24} 74 L${x + 24} 44` : i === 1 ? `M${x + 14} 74 L${x + 14} 52 L${x + 34} 44` : `M${x + 34} 74 L${x + 34} 36`} className="fill-none stroke-foreground" strokeWidth="2" />
      </g>
    ))}
  </svg>,
  // At the line: a man in motion, and the defender who goes with him.
  <svg key="c2" viewBox="0 0 200 110" className="h-full w-full">
    <path d="M10 62H190" className="stroke-primary/60" strokeWidth="2" />
    {[76, 88, 100, 112, 124].map((x) => dot(x, 68, "fill-foreground/70", 5))}
    {dot(100, 88, "fill-foreground/70", 5)}
    {dot(168, 74, "fill-primary", 6)}
    <path d="M160 78H52" className="fill-none stroke-primary" strokeWidth="2.5" strokeDasharray="5 4" />
    {dot(164, 38, "fill-muted-foreground", 6)}
    <path d="M156 38H48" className="fill-none stroke-muted-foreground" strokeWidth="2.5" strokeDasharray="5 4" />
    <path d="M40 38l9-5v10zM44 78l9-5v10z" className="fill-foreground" />
  </svg>,
  // Defense before the snap.
  <svg key="d" viewBox="0 0 200 110" className="h-full w-full">
    {[50, 80, 110, 140].map((x) => dot(x, 22, "fill-muted-foreground", 6))}
    {[65, 100, 135].map((x) => dot(x, 48, "fill-foreground/70", 6))}
    <circle cx="100" cy="86" r="13" className="fill-none stroke-primary" strokeWidth="2.5" />
    {dot(100, 86, "fill-primary")}
    <path d="M100 72 L100 58" className="stroke-primary" strokeWidth="2.5" strokeDasharray="4 3" />
  </svg>,
  // Defense during the play: ring and buttons.
  <svg key="e" viewBox="0 0 200 110" className="h-full w-full">
    <circle cx="70" cy="44" r="20" className="fill-primary/20 stroke-primary" strokeWidth="2.5" />
    {dot(96, 76, "fill-primary")}
    <path d="M92 70 L78 54" className="stroke-primary" strokeWidth="2.5" strokeDasharray="4 3" />
    <circle cx="150" cy="70" r="18" className="fill-foreground" />
    <text x="150" y="73" textAnchor="middle" className="fill-background text-[9px] font-bold">SWAT</text>
    <circle cx="118" cy="88" r="12" className="fill-none stroke-primary" strokeWidth="2" />
    <text x="118" y="91" textAnchor="middle" className="fill-primary text-[7px] font-bold">PICK</text>
  </svg>,
  // Kicking and stars.
  <svg key="f" viewBox="0 0 200 110" className="h-full w-full">
    <rect x="20" y="24" width="160" height="16" rx="5" className="fill-none stroke-foreground/50" strokeWidth="2" />
    <rect x="84" y="24" width="32" height="16" className="fill-success/40" />
    <rect x="103" y="22" width="4" height="20" className="fill-foreground" />
    <rect x="20" y="52" width="160" height="16" rx="5" className="fill-none stroke-foreground/50" strokeWidth="2" />
    <rect x="20" y="52" width="112" height="16" rx="5" className="fill-primary" />
    <ellipse cx="100" cy="94" rx="15" ry="9" className="fill-none stroke-primary" strokeWidth="2" />
    {dot(100, 90, "fill-foreground", 6)}
  </svg>,
];

/** By hand, the drawing too: the ball, the ring closing on it, and the pull back from it. */
const BY_HAND_ART = (
  <svg viewBox="0 0 200 110" className="h-full w-full">
    <circle cx="100" cy="42" r="28" className="fill-none stroke-primary" strokeWidth="3" />
    <circle cx="100" cy="42" r="12" className="fill-none stroke-foreground/50" strokeWidth="2" />
    {dot(100, 42, "fill-foreground", 6)}
    <path d="M100 58 L100 92" className="stroke-foreground" strokeWidth="2.5" strokeDasharray="5 4" />
    {dot(100, 94, "fill-primary", 8)}
    <text x="114" y="98" className="fill-muted-foreground text-[10px]">pull back</text>
  </svg>
);

/** Arcade, once kicking by hand is on: what the two taps on a meter have become. */
const BY_HAND = "Against the computer, every kick is one move: pull back, hold, let go as the ring closes on the ball. Farther back is stronger, sideways aims. A punt is Far, High or Pin. A kickoff is Deep, Squib or Onside: Deep pulled all the way is a touchback at the 35, a bit less and they have to run it out; Onside is half a pull, dead straight. Sim it hands that kick to your kicker, and Kicker does the rest today leaves the rest of that game's kickoffs to him. Only kicks against another person are two taps.";

const CARDS: { title: string; lines: string[] }[] = [
  { title: "Throwing", lines: ["Put your thumb down anywhere, pull back and let go. The ball flies the opposite way, like a slingshot.", "Point the pull at a receiver and the ball finds him: it's led to where he's running, and the line shows who it's going to and where it lands. Point at open grass and it goes to that spot.", "LOCK and FREE: tap AIM to turn the lock off. Now the ball goes exactly where the ring is, so you have to put it where he's going to be. Miss and you're on your own. Hit it and it's a perfect ball: caught in stride at full speed, even in tight coverage, with his man run past the play.", "It starts as a lob (a firm touch pass underneath, air under it deep); tap the button to switch to a bullet.", "Screens and short stuff: you can just tap the receiver.", "The ring under a receiver is the coverage: green is open and he catches it, yellow is a contested catch, red is covered. When he wins his break it turns green for about a second. Throw it then.", "Ball in the air to a covered man: tap CATCH just before it gets there to win the ball. Tapping too soon doesn't hurt you."] },
  { title: "Running", lines: ["Drag forward (toward the defense) and your quarterback takes off.", "With the ball, the stick steers. JUKE fakes a tackler, TRUCK runs through him, DIVE gets the extra yard (a quarterback slides)."] },
  { title: "Calling plays", lines: ["Every down opens on four suggested plays, each with the reason it's there. ALL PLAYS opens the whole playbook, sorted by type or formation.", "Tap a play and you're at the line. Keep calling the same one and the defense starts waiting for it. The card tells you when."] },
  { title: "At the line", lines: ["AUDIBLE swaps to another play. HOT ROUTE changes one man's route (or just tap him). PROTECT keeps the back or tight end in to block. FLIP runs it the other way.", "MOTION sends a man across. If a defender runs with him it's man coverage. If nobody does it's zone.", "Then hit SNAP, or tap open grass."] },
  { title: "Defense: set up", lines: ["Three coverages are suggested for the down, with the reason. ALL COVERAGES has the other six. You can still change it once you see how they line up.", "Tap any defender to take him, and drag to walk him where you want. Then READY."] },
  { title: "Defense: make the play", lines: ["Let go of the stick and your man does his job on his own. Take over when it matters.", "You don't have to hit the buttons: the whole right half of the field is the action button. Tap it to shed a block, tackle or swat.", "Ball in the air: tap the right side to SWAT it down, swipe up to go for the PICK (miss and he catches it). A quick tap on the left side switches to the defender nearest the ball.", "Ball carrier: HIT. Blocked: tap SHED in rhythm. SWITCH jumps to the man nearest the ball."] },
  { title: "Kicks and stars", lines: ["Field goals and punts are two taps: stop the needle in the middle, then stop the bar past the line.", "A gold ring marks a star: a Blue-Chip or Cornerstone who has earned his signature ability, like Burner or Ball hawk. Tap the gear to see who has what."] },
];

/** Arcade play (docs/arcade-gameplay-football.md): what these cards say instead. */
const ARCADE: Record<string, string[]> = {
  Throwing: ["The left half of the screen moves your quarterback, wherever your thumb is. Throw with your right thumb: put it down on the right half, pull back and let go. The ball flies the opposite way, like a slingshot. (Against another person a throw can start anywhere but on the stick.)", "Point the pull at a receiver and the ball finds him: it's led to where he's running, and the line shows who it's going to and where it lands. Point at open grass and it goes to that spot.", "Want to aim it yourself? Turn on Free aim in Controls. Then the ball goes exactly where the ring is, so you have to put it where he's going to be. Miss and you're on your own. Hit it and it's a perfect ball: caught in stride at full speed, even in tight coverage, with his man run past the play.", "It starts as a lob (a firm touch pass underneath, air under it deep); tap the button to switch to a bullet.", "Screens and short stuff: on the right half you can just tap the receiver.", "The ring under a receiver is the coverage: green is open and he catches it, yellow is a contested catch, red is covered. When he wins his break it turns green for about a second. Throw it then.", "Ball in the air to a covered man: tap CATCH just before it gets there to win the ball. An early tap or two is fine. Don't hammer it."],
  "Kicks and stars": ["Field goals and punts are two taps: stop the needle in the middle, then stop the bar. A field goal: past the line. A punt: as full as you can.", "A gold ring marks a star: a Blue-Chip or Cornerstone who has earned his signature ability, like Burner or Ball hawk. Tap the gear to see who has what.", "Good plays fill your team's FIRE. Tap FIRE and the whole team is better for that one play, then it's empty. Save it for 3rd down or the goal line."],
  "At the line": [
    "Tap anywhere on the field to snap, or hit SNAP.",
    "HOT ROUTE changes one man's route, or hold a finger on him. AUDIBLE swaps to another play. PROTECT keeps the back or tight end in to block. FLIP runs it the other way.",
    "MOTION sends a man across. If a defender runs with him it's man coverage. If nobody does it's zone.",
  ],
  Running: ["Drag forward (toward the defense) and your quarterback takes off.", "The left thumb steers. The right thumb, anywhere on the right half, does the moves: swipe left or right to juke, up to hurdle, down to hit the brakes, circle to spin, tap for power. (Prefer buttons? They're in the settings. JUKE is for a man square in front of you, POWER for one from the side, HURDLE for one diving at your legs; SPIN helps against any.)", "A tackler shows how he's coming. ↑ LOW: hurdle him. ↔ SQUARE: juke him. ● SIDE: tap, a stiff arm. A spin helps against anybody. Hurdle a man who's standing up and he'll flip you.", "Go just before he gets there. Every move makes the next one weaker for a couple of seconds, so don't mash.", "A free rusher about to hit your quarterback? DODGE as he arrives."],
  "Defense: make the play": ["In coverage the gold line is where the quarterback is looking. JUMP breaks on that route. Guess wrong and you've left somebody open.", "Blocked: read how he's set, then swipe on the right half. Off balance: up, straight through him. Too wide: toward the ball, inside him. Leaning in: away from it, around him. (With buttons on: BULL, INSIDE or SPEED.)", "Ball in the air: your man goes to it. Tap SWAT or PICK as the ring closes. SWITCH glows when a teammate is closer.", "The runner shows what he's about to do. CUT: WRAP him up. POWER: HIT him.", "Big plays fill your meter. When FIRE lights up, tap it: your side is on fire for one down."],
};

/** Arcade: a picture that says it otherwise. A down opens on four suggested plays. */
const ARCADE_ART: Record<string, ReactNode> = {
  "Calling plays": (
    <svg viewBox="0 0 200 110" className="h-full w-full">
      {[9, 57, 105, 153].map((x, i) => (
        <g key={x}>
          <rect x={x} y="26" width="38" height="60" rx="8" className={i === 1 ? "fill-primary/25 stroke-primary" : "fill-none stroke-foreground/40"} strokeWidth="2" />
          <path d={i === 0 ? `M${x + 19} 74 L${x + 19} 44` : i === 1 ? `M${x + 11} 74 L${x + 11} 52 L${x + 28} 44` : i === 2 ? `M${x + 28} 74 L${x + 28} 36` : `M${x + 10} 74 L${x + 10} 56 L${x + 28} 56`} className="fill-none stroke-foreground" strokeWidth="2" />
        </g>
      ))}
    </svg>
  ),
};

export function HowToPlay({ onClose, onPractice }: { onClose: () => void; onPractice?: (() => void) | undefined }) {
  const [i, setI] = useState(0);
  const [arcade] = useState(arcadeOn);
  const plain = CARDS[i] ?? CARDS[0];
  const said = plain && arcade && ARCADE[plain.title] ? { ...plain, lines: ARCADE[plain.title] as string[] } : plain;
  const card = said && arcade && KICK_HAND.on && said.title === "Kicks and stars" ? { ...said, lines: [BY_HAND, ...said.lines.slice(1)] } : said;
  const last = i === CARDS.length - 1;
  return (
    <div className="fixed inset-0 z-[60] flex items-end bg-background/75 desk:items-center desk:justify-center" onClick={onClose}>
      <div className={`${arcade ? "rx-panel " : ""}w-full rounded-t-2xl border-t border-border bg-background p-4 pb-[calc(1rem+var(--safe-bottom,0px))] desk:max-w-md desk:rounded-2xl desk:border${arcade ? " max-h-[100dvh] overflow-y-auto" : ""}`} style={arcade ? { overflowY: "auto" } : undefined} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className={`${small("text-[10px]")} font-bold uppercase tracking-widest text-muted-foreground`}>
            How to play · {i + 1} of {CARDS.length}
          </div>
          <button type="button" onClick={onClose} className="text-sm font-semibold text-muted-foreground">
            Skip
          </button>
        </div>
        <div className="mt-3 h-36 rounded-xl border border-border bg-surface-2 p-2">{(arcade && KICK_HAND.on && card?.title === "Kicks and stars" && BY_HAND_ART) || (arcade && card && ARCADE_ART[card.title]) || ART[i]}</div>
        <div className="mt-3 font-display text-2xl">{card?.title}</div>
        <div className="mt-1 min-h-[7.5rem] space-y-1.5">
          {card?.lines.map((l) => (
            <p key={l} className="text-sm leading-5 text-muted-foreground">
              {l}
            </p>
          ))}
        </div>
        <div className={arcade ? "sticky -bottom-4 -mb-4 mt-1 flex items-center gap-2 bg-[var(--ps-paper)] pb-4 pt-2" : "mt-3 flex items-center gap-2"}>
          <button type="button" disabled={i === 0} onClick={() => setI(i - 1)} className={`${arcade ? "rb-ghost " : ""}h-12 rounded-xl border border-border px-5 text-sm font-semibold disabled:opacity-30`}>
            Back
          </button>
          {last && onPractice ? (
            <button type="button" onClick={onPractice} className={`${arcade ? "rb-cta " : ""}h-12 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground`}>
              {arcade ? "Try it in practice" : "Try it on the practice field"}
            </button>
          ) : (
            <button type="button" onClick={() => (last ? onClose() : setI(i + 1))} className={`${arcade ? "rb-cta " : ""}h-12 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground`}>
              {last ? "Done" : "Next"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
