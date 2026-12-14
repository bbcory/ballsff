// Kept in its own tiny file on purpose: a screen's address check (validateSearch / head) runs in the
// app's startup code, so anything it imports loads at launch. Importing this list from the big
// screen file used to pull that whole screen (and its charts) into every launch.
export const POSITIONS = ["ALL", "QB", "RB", "WR", "TE"] as const;
