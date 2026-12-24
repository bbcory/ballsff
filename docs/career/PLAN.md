# Career mode — the plan

The owner-facing version is the doc "BB Sports — Career Mode Master Plan". This is the same plan for the chats
building it. `CONTRACT.md` says who owns what and the shapes shared between chats.

## What it is

Gameday is the name of the whole section that was called Rebuild. It has three parts: **Rebuild** (run a
franchise), **Career** (be one player), **Play Now** (a quick game: computer, online, ranked, friend).

Career: create one player, play his senior year of high school, pick a college, earn a spot in a real draft, play
a pro career, retire, face a Hall of Fame vote. Football and basketball.

It stands on what exists: games run on the two game engines, and the pro years run inside a real Rebuild league
save for that sport, so trades, contracts, the cap, news, awards and history are already there.

## Seven rules

1. **Nothing is ever paid for.** Growth comes only from playing.
2. **The draft is earned.** Position, play, combine, interviews and team needs decide it. First overall, day three
   or undrafted are all possible.
3. **The story reacts.** It never forces a bad game or a fake injury. Every scene can be skipped. Story mode: Full,
   Light, Off.
4. **The build matters on the field.** Attributes gate moves, animations and badges.
5. **The career remembers.** Every season's stats, awards, records and big moments are kept and shown.
6. **It respects time.** Full game, Moments, or Sim.
7. **A build is not a life sentence.** A limited re-tool each offseason.

**It takes place today.** Made now, he can be drafted in 2027 and plays his rookie year with the real players on
the real rosters. The dates and rules are in `CONTRACT.md`, "When it happens".

## The career, in stages

1. **Create.** Name, hometown, look, position, build, a background (blue-chip kid at a powerhouse, small-town
   unknown, late bloomer from another sport, coach's kid). The background sets the opening scenes, first
   reputation and one small edge.
2. **Senior year of high school.** Five games played as moments, scouts watching. A star rating (2 to 5) that
   moves with play. Offers from real schools based on stars and on what each needs at the position. Visits, a top
   three, signing day. About an hour.
3. **College, one to four seasons.** Each week: one practice drill, one choice off the field (class, film,
   weights, media, rest, a sponsor shoot), a game. He may sit first and have to win the job. Head coach and
   position coach trust. A rival at his position. Awards, rivalry games, a conference title, a playoff or
   tournament. A weekly graph of where the draft world has him. After each season: stay, transfer or declare
   (football after three years, basketball after any).
4. **Before the draft.** A showcase game, a combine he plays (results against real ranges for the position),
   team interviews, private workouts, picking one of three agents.
5. **Draft night.**
6. **Rookie year.** Contract by slot, a camp battle, a role to earn.
7. **The pro career.** Contract years, free agency, asking for a trade, sponsors (made-up brands), captaincy,
   injuries, awards, All-Star and playoffs, records.
8. **Late career and retirement.** The body goes before the skill. He picks when. A Hall of Fame vote, a recap to
   share, his name in that league's record book.

**Three ways through a game.** Full game: every play he is on the field for, the rest fast-forwards, 10 to 12
minutes. Moments: four to six picked situations, 3 to 4 minutes. Sim: instant, from ratings, with about 70 percent
of the growth.

## Builder and attributes

The builder sets **ceilings**. He starts well below them and grows into them.

1. **Body.** Height, weight, arm length (wingspan in basketball), handedness. Body sets each attribute's maximum
   and each point's cost. Position limits height, height limits weight.
2. **Points.** Every attribute starts at a floor. One pool of points, the same for everyone, buys ceilings. Cost
   rises with the rating. Some attributes are linked.
3. **Archetype.** Comes from the two pies he picks, skills and body (Dec 24, 2026). The slices, with his position and size, limit every rating; the archetype decides the abilities he can choose, his badge points in each category, and which moves can ever open. See `src/lib/career/pie.ts`.
4. **Preview.** Markers on each slider for what unlocks where (animation sets, badge rarities), three real players
   the build plays like, and a test drive at full ceiling before locking in.

Six or more starter builds per position.

Basketball: 22 attributes in six groups (see `HOOPS_GROUPS`). Football: 12 to 16 per position from the engine's
keys, in Physical, Mental and two or three position groups. Football launches with QB, RB, WR, TE, EDGE, LB, CB,
S. Basketball has all five positions.

## Progression

One 0 to 99 scale shared with every real player in Rebuild. Rough anchors: a high school senior 50 to 62, a
first-round pick 70 to 76 on arrival, an All-Pro in the high 80s and 90s.

Growth has two sources: **what he does** (each skill group grows from using it well in games and drills, graded
on his own job) and **training points** from weekly choices, placed by hand.

Speed of growth depends on age (fast 18 to 23, slower to 27, steady to about 30, then speed and jumping fade
first while skill and reads keep rising), coaching (a strong position coach grows that group faster), playing
time, and wear (hits and heavy minutes build it, rest lowers it; high wear slows growth, raises injury risk and
lowers the draft grade).

**Breakthroughs:** ceiling raises earned only by feats (a major award, a record, a title). About twenty in a
career, each worth less the higher the attribute.

**Re-tool:** once an offseason, move up to about a tenth of the ceiling points between groups.

**Targets for the simulated-careers check** (thousands of careers per archetype, by the engine chats):
- A well-played career reaches its ceilings around age 26.
- An average-played one reaches about 85 percent of them.
- A well-built, well-played player peaks around 90 to 95 overall; 99 is rare and needs breakthroughs.
- No archetype's median peak overall is more than 2 above or below the others at its position.
- By 34 the physical attributes are 6 to 12 below their peak.

## Badges

About 40 per sport. Five rarities: Bronze, Silver, Gold, Elite, Legend. Each rarity changes one exact number in
the engine.

- **Earned by doing it.** Each badge has a progress bar filled by its own job in games. Never bought.
- **Requirements.** Each rarity needs attribute levels; some need a body type.
- **Loadout.** A budget of badge points; rarer costs more; the budget grows with the career (high school small,
  veteran large). Two saved loadouts, swapped before a game.
- **In the game.** A flash by the player when one fires; a list after the game of the ones that mattered.
- **Legend** only in the pros and only after a feat tied to that badge.
- **Never lost for not using it.** Only a body badge can slip one step when the body it needs is gone.
- **Real players have them too**, worked out from ratings.

Three kinds: skill badges by group; one **signature** heat-up ability that charges from good plays and lasts a
short time (football's 14 star abilities are the starting list); **character** badges earned in the story (Leader,
Film Junkie, Showman, Iron Man) with small effects.

## Animations

Three layers: **gated** (needs the rating), **chosen** (from what is unlocked, the ones he uses), **free**
(celebrations, entrances).

- Basketball: dunk sets, lay-up sets, dribble move sets, jump shot base and release (release speed by rating),
  flashy passes, post moves, chase-down blocks.
- Football: runner moves in tiers, catches, quarterback throwing motions and off-platform throws, pass-rush moves,
  tackles, press and break on the ball.

Launch with fewer that look right (about 60 basketball, about 50 football). Every set is watched in a recorded
clip before it counts as done.

## Creator

One look record (`CareerLook`) for both sports' models, the menus and the story scenes: head shape and face
sliders, skin, hair (about 30 styles), beard (about 12), body-shape sliders that change looks only, tattoos by
place. Gear by sport, as slots with options (`GearSlot`), saved as home, away and cold-weather outfits. Number,
nickname, hometown, handedness, celebrations, entrance. Most gear open from the start; some opened by the career
(a sponsor's line, an award's gold version). Made-up brands. Nothing sold.

Basketball gear: headband styles, arm sleeves (full, half, shooter), wrist and elbow bands, finger tape,
undershirt, jersey tucked or out, shorts length and fit, tights (full, three-quarter, one leg), knee and calf
sleeves and pads, sock height, goggles, mouthguard, shoes in three cuts with his own colors.

Football gear: helmet shell, face mask style, visor (clear, smoke, mirrored), mouthpiece in or hanging, neck roll,
eye black, towel and where it hangs, hand warmer, gloves, arm sleeves, bicep and wrist bands, elbow pads, tape and
spats, back plate, jersey fit (standard, tucked, rolled, cropped), pants above or over the knee, leg sleeves, sock
height, cleats in three cuts.

## Story

A written main line plus hundreds of scenes that appear only when their conditions are true. `STORY.md` (written
by the main chat) has the scene format, the character guide and a first chapter per sport that sets the standard.

- **Told through** the phone (texts, a team group chat, a social feed, calls), staged 3D scenes with captions
  using the game's own player models, headlines and talk-show takes, press conferences and interviews with answer
  choices. No voice acting.
- **Cast that stays:** a parent or guardian, the high school coach, the college head coach, the position coach,
  the rival (same position, same class), a best friend on the team, the agent (one of three), the beat writer, the
  national hot-take voice, a veteran mentor, the general manager and owner.
- **Coaching storylines:** a college coach on the hot seat, a coach who leaves (follow him through the portal or
  stay for the new one), a broken promise about playing time; in the pros a scheme that fits or doesn't, a coach
  fired mid-season, a new coordinator, trust that earns more of the game plan or a seat on the bench.
- **Media and reputation:** labels worked out from facts (steal, bust, system player, clutch, injury-prone);
  answers can feed or starve a label; a following that grows with play and persona; sponsors follow it.
- **Persona:** three scales (team first or me first, quiet or loud, work or brand) that decide which scenes show,
  how people treat him and which character badges he earns.
- **Relationships have effects:** a quarterback who trusts him throws to him more; a coach who trusts him lets him
  change the play; a locker room that doesn't like him plays worse around him.
- **Size:** about 300 scenes per sport at launch (about 150 written by each world chat, about 120 shared ones by
  the main chat, plus the main line). Scenes use real facts of the career. No stock lines.

## Draft

Every team builds its own board. He is one name on it.

**The grade:** production weighed by level of competition; combine results against real ranges; ceiling as scouts
see it (part of the build, not all); age and class; position value (quarterbacks and edge rushers early, running
backs and safeties slide; in basketball, size with skill is worth most); character (interviews, persona, anything
off the field); health (injury history and wear).

**How teams decide:** need from the real Rebuild roster and depth chart; scheme fit; each team sees him a little
differently; trades on the night.

Weekly mock drafts that can be wrong. On the night, pick by pick. Football: seven rounds, then undrafted signings.
Basketball: lottery, two rounds, two-way deals, the G League path. Where he lands matters as much as where he was
picked: the roster ahead of him is the real one.

## Menus

Tabs: Home, Rebuild, Career, Play Now, You. Career's look: one player under a spotlight, in his current team's
colors. Career screens: Home (the player in 3D in his locker stall, one next thing to do, the phone), Player
(build, attributes, badges and loadout, animations, look and gear), Phone, Season, Legacy. Plus the builder, the
creator, signing day, combine results, draft night as a broadcast, contract talks, retirement. One set of tabs,
screens that fit the phone, pages that slide in, sheets you pull down, gold for the one main button.

## Not in version one

Voice acting and filmed cutscenes; online career play or co-op; full high school seasons; offensive line,
interior defensive line and kicker; real names for college teammates and opponents; real brands; baseball and hockey careers; past
eras; a women's league.
