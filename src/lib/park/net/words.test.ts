import { describe, expect, it } from "vitest";
import type { PhoneState } from "./phone";
import { ParkWords } from "./words";

const base: PhoneState = {
  role: "guest",
  round: 1,
  host: 0,
  here: [true, true, true, false, false, false],
  away: [false, false, false, false, false, false],
  met: [true, true, true, false, false, false],
  early: false,
  waiting: false,
  over: false,
  score: [0, 0],
  disputed: false,
  ignored: 0,
  k: 10,
};
const st = (o: Partial<PhoneState>): PhoneState => ({ ...base, ...o });
const NAMES = ["Cory", "Sam", "Jo"];

describe("the one line about the line", () => {
  it("says nothing while all is well", () => {
    const w = new ParkWords(1, NAMES);
    for (let t = 0, k = 10; t < 5000; t += 100, k += 6) expect(w.say(st({ k }), t)).toBe("");
  });

  it("says it is joining until the first picture is there", () => {
    const w = new ParkWords(1, NAMES);
    expect(w.say(st({ k: -1, waiting: true }), 0)).toBe("Joining the game…");
    expect(w.say(st({ k: -1, waiting: true }), 1500)).toBe("Joining the game…");
    expect(w.say(st({ k: 7 }), 1600)).toBe("");
  });

  it("never stands still without a word: a late picture, then a silent host", () => {
    const w = new ParkWords(1, NAMES);
    w.say(st({ k: 10 }), 0);
    expect(w.say(st({ k: 10 }), 800)).toBe("");
    expect(w.say(st({ k: 10 }), 1000)).toBe("Bad line. Catching up…");
    expect(w.say(st({ k: 10, waiting: true }), 2600)).toBe(
      "No word from Cory's phone. Taking over in a moment…",
    );
    // The picture comes back: the line goes away.
    expect(w.say(st({ k: 16 }), 2700)).toBe("");
  });

  it("names who dropped and who runs the game now, to the new host and to the others", () => {
    const sam = new ParkWords(1, NAMES);
    sam.say(st({ k: 10 }), 0);
    expect(
      sam.say(st({ role: "host", round: 2, host: 1, k: 11, here: [false, true, true] }), 3000),
    ).toBe("Cory's phone dropped. Your phone runs the game now.");
    const jo = new ParkWords(2, NAMES);
    jo.say(st({ k: 10 }), 0);
    expect(jo.say(st({ round: 2, host: 1, k: 11, here: [false, true, true] }), 3000)).toBe(
      "Cory's phone dropped. Sam's phone runs the game now.",
    );
    // The news stays up four seconds, then the quiet reminder that the computer has his man.
    expect(jo.say(st({ round: 2, host: 1, k: 300, here: [false, true, true] }), 8000)).toBe(
      "The computer plays for Cory.",
    );
    // And the old host, when his phone is back, is told what happened.
    const cory = new ParkWords(0, NAMES);
    cory.say(st({ role: "host", k: 10 }), 0);
    expect(cory.say(st({ role: "guest", round: 2, host: 1, k: 400 }), 9000)).toBe(
      "Your line dropped. Sam's phone runs the game now.",
    );
  });

  it("a maker back from another app is told who has the game, never a nameless player", () => {
    const w = new ParkWords(0, NAMES);
    w.say(st({ role: "host", k: 10 }), 0);
    // Put away: it has handed the game over and doesn't know yet who took it.
    expect(w.say(st({ role: "guest", host: -1, k: -1 }), 1000)).toBe("Getting back into the game…");
    expect(w.say(st({ role: "guest", round: 2, host: 1, k: 40 }), 20000)).toBe("You were away. Sam's phone runs the game now.");
  });

  it("the first word from a friend's phone at the start of a game is not him coming back", () => {
    const w = new ParkWords(0, NAMES);
    w.say(st({ role: "host", k: 1, here: [true, false, false] }), 100);
    expect(w.say(st({ role: "host", k: 2, here: [true, true, false] }), 400)).toBe("");
    expect(w.say(st({ role: "host", k: 3, here: [true, true, true] }), 700)).toBe("");
    // His page was still putting the court up: quiet for three seconds, then there. Not a drop, and he is not "back".
    const u = new ParkWords(0, NAMES);
    u.say(st({ role: "host", k: 1 }), 100);
    expect(u.say(st({ role: "host", k: 2, here: [true, false, true] }), 2200)).toBe("");
    expect(u.say(st({ role: "host", k: 3, here: [true, true, true] }), 5200)).toBe("");
    // However long the court took: a phone heard for the first time is not back from anywhere.
    const slow = new ParkWords(0, NAMES);
    slow.say(st({ role: "host", k: 1, met: [true, false, true] }), 100);
    expect(
      slow.say(
        st({ role: "host", k: 2, here: [true, false, true], met: [true, false, true] }),
        2200,
      ),
    ).toBe("");
    expect(
      slow.say(
        st({ role: "host", k: 3, here: [true, false, true], met: [true, false, true] }),
        25_000,
      ),
    ).toBe("The computer plays for Sam.");
    expect(slow.say(st({ role: "host", k: 4 }), 26_000)).toBe("");
    // The same later in the game is a drop, and said.
    expect(u.say(st({ role: "host", k: 4, here: [true, false, true] }), 20_000)).toBe(
      "Sam's phone dropped. The computer plays for Sam.",
    );
    expect(u.say(st({ role: "host", k: 5, here: [true, true, true] }), 23_000)).toBe(
      "Sam is back.",
    );
    // A phone that never arrives at all is said after a few seconds.
    const v = new ParkWords(0, NAMES);
    v.say(st({ role: "host", k: 1, here: [true, true, false] }), 100);
    expect(v.say(st({ role: "host", k: 2, here: [true, true, false] }), 3000)).toBe("");
    expect(v.say(st({ role: "host", k: 3, here: [true, true, false] }), 10_500)).toBe(
      "The computer plays for Jo.",
    );
  });

  it("the other phone still putting its court up as a game begins is waited for, not given up on", () => {
    const w = new ParkWords(1, NAMES);
    w.say(st({ k: 1, early: true }), 100);
    // Three seconds of silence right at the start: no bad line, no taking over.
    expect(w.say(st({ k: 1, early: true, waiting: true }), 1500)).toBe("");
    expect(w.say(st({ k: 1, early: true, waiting: true }), 3200)).toBe("Waiting for Cory's phone…");
    // Still nothing after six: now it is said as it is.
    expect(w.say(st({ k: 1, early: true, waiting: true }), 6500)).toBe(
      "No word from Cory's phone. Taking over in a moment…",
    );
    // The same silence later in the game is said after two and a half seconds, as before.
    const later = new ParkWords(1, NAMES);
    later.say(st({ k: 1 }), 100);
    expect(later.say(st({ k: 1, waiting: true }), 1500)).toBe("Bad line. Catching up…");
    expect(later.say(st({ k: 1, waiting: true }), 3200)).toBe(
      "No word from Cory's phone. Taking over in a moment…",
    );
  });

  it("a seat nobody has is the computer's from the start, and never 'gone'", () => {
    // People on both sides, one a side: seats 1, 2, 4 and 5 are the computer's.
    const w = new ParkWords(0, ["Cory", "Computer", "Computer", "Sam", "Computer", "Computer"]);
    const one = {
      here: [true, false, false, true, false, false],
      met: [true, false, false, true, false, false],
    };
    w.say(st({ role: "host", k: 1, ...one }), 100);
    expect(w.say(st({ role: "host", k: 2, ...one }), 30_000)).toBe("");
  });

  it("says when a teammate's phone drops and when he is back", () => {
    const w = new ParkWords(0, NAMES);
    w.say(st({ role: "host", k: 10 }), 0);
    // (Well into the game: in its first seconds a quiet seat is a page still loading, and no news.)
    expect(w.say(st({ role: "host", k: 16, here: [true, true, false] }), 30_100)).toBe(
      "Jo's phone dropped. The computer plays for Jo.",
    );
    expect(w.say(st({ role: "host", k: 400, here: [true, true, false] }), 36_000)).toBe(
      "The computer plays for Jo.",
    );
    expect(w.say(st({ role: "host", k: 406, here: [true, true, true] }), 36_100)).toBe(
      "Jo is back.",
    );
    expect(w.say(st({ role: "host", k: 800, here: [true, true, true] }), 41_000)).toBe("");
  });

  it("says so when the phones did not agree on the score", () => {
    const w = new ParkWords(1, NAMES);
    expect(w.say(st({ over: true, disputed: true }), 0)).toBe(
      "The phones didn't agree on the score. This game doesn't count.",
    );
    expect(w.say(st({ over: true }), 100)).toBe("");
  });

  it("the old host's seat going quiet just after the change is not a second piece of news", () => {
    const sam = new ParkWords(1, NAMES);
    sam.say(st({ k: 10 }), 0);
    const news = "Cory's phone dropped. Your phone runs the game now.";
    expect(sam.say(st({ role: "host", round: 2, host: 1, k: 11 }), 3000)).toBe(news);
    // A moment later the new host marks the old one's seat as empty.
    expect(
      sam.say(st({ role: "host", round: 2, host: 1, k: 40, here: [false, true, true] }), 3500),
    ).toBe(news);
    expect(
      sam.say(st({ role: "host", round: 2, host: 1, k: 400, here: [false, true, true] }), 9000),
    ).toBe("The computer plays for Cory.");
  });

  it("while this phone is itself taking over it doesn't name itself as the silent one", () => {
    const sam = new ParkWords(1, NAMES);
    sam.say(st({ k: 10 }), 0);
    expect(sam.say(st({ k: 10, waiting: true, host: 1, round: 2 }), 2700)).toBe(
      "Taking over the game…",
    );
  });

  it("somebody who left on purpose stepped away: his phone didn't drop", () => {
    const AWAY2 = [false, false, true, false, false, false];
    const w = new ParkWords(0, NAMES);
    w.say(st({ role: "host", k: 10 }), 0);
    expect(w.say(st({ role: "host", k: 16, here: [true, true, false], away: AWAY2 }), 100)).toBe(
      "Jo stepped away. The computer plays for Jo.",
    );
    // And the one who ran the game: the next in line is told the same way.
    const sam = new ParkWords(1, NAMES);
    sam.say(st({ k: 10 }), 0);
    expect(
      sam.say(
        st({
          role: "host",
          round: 2,
          host: 1,
          k: 11,
          here: [false, true, true],
          away: [true, false, false, false, false, false],
        }),
        400,
      ),
    ).toBe("Cory stepped away. Your phone runs the game now.");
  });
});
