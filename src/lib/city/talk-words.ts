/**
 * City · the words of the people who talk the most on Coral Street. Words only; talk.ts picks among them.
 * Each has: two lines for each part of the day (one short enough to call out), one for the last thing that happened in his games, one for the season of
 * his career, three small stories that go on from visit to visit (told in order), and things said to a neighbor, with what the neighbor says back.
 * Short (48 or less) can be called out as he walks by; anything can be said when tapped. No line twice. Nothing about betting or cash; nobody is real.
 */

export type Hour = "morning" | "day" | "evening" | "night";
export type News = "won" | "lost" | "big" | "sat" | "traded" | "start";
export type Season = "hs" | "college" | "rookie" | "vet";

export interface Talker {
  hour: Record<Hour, readonly string[]>;
  news: Record<News, string>;
  season: Record<Season, string>;
  stories: readonly (readonly string[])[];
  /** [who it is said to, what is said, what they say back] */
  to: readonly (readonly [string, string, string])[];
}

export const TALK: Record<string, Talker> = {
  "city-dad": {
    hour: {
      morning: ["Home by six. Tell the fish.", "Coffee's in the truck. It's yours if you don't ask how old it is."],
      day: ["Hands. Let me see.", "Soft. What do they have you doing all day, playing?"],
      evening: ["Six-fifteen. The fish knows.", "I came by the court. Didn't stop. You looked busy and I looked like this."],
      night: ["Don't wait up. I'm not.", "You should be asleep. I should be asleep. Look at us."],
    },
    news: {
      won: "Good.",
      lost: "Get in the truck. We'll go the long way.",
      big: "I stood up. In my own kitchen. Don't make anything of it.",
      sat: "Bench is just a chair. I've sat in worse.",
      traded: "I'll learn the new colors. Not today.",
      start: "They put you out first. Somebody over there can see.",
    },
    season: {
      hs: "Homework. Then ball. I know which one you did.",
      college: "Call your house. It's just me. I still pick up.",
      rookie: "First year. Carry their bags and keep your mouth shut.",
      vet: "You walk like me now. Sorry about that.",
    },
    stories: [
      [
        "There's a hull at the yard been up on blocks since spring.",
        "That hull. The owner came by, patted it, and left again.",
        "Boat's in the water. It floats. He looked surprised. So was I.",
      ],
      [
        "I'm learning to text. Don't help.",
        "I sent you a picture of my thumb. That was the lesson.",
        "Got the little faces figured out. You'll be getting a fish.",
      ],
      [
        "Kitchen chair's wobbling. I'll fix it Sunday.",
        "Cut one leg. Now the other three are wrong.",
        "It's a very short chair now. Junie can have it.",
      ],
    ],
    to: [
      ["city-lou", "Lou. Is that today's fish?", "It's today's. It was yesterday's idea."],
      ["city-amos", "You keeping an eye on mine?", "Both eyes. One at a time."],
    ],
  },
  mom: {
    hour: {
      morning: ["Did you eat? Say yes and mean it.", "I put a banana in your bag. It's been there since Tuesday, so look."],
      day: ["Stand up straight. There.", "I'm on my lunch. I have nine minutes and you're getting six of them."],
      evening: ["There's a plate. It's covered.", "I smell like the yard. Hug me anyway, I'll allow it."],
      night: ["Shoes off my floor. Go.", "I was not waiting up. I was folding. For two hours. In the dark."],
    },
    news: {
      won: "I told the whole yard by coffee.",
      lost: "Well. Eat first, then be sad.",
      big: "I yelled so hard the neighbor knocked. I yelled at the knock too.",
      sat: "They sat you. Somebody's going to hear from me. Not really. Maybe.",
      traded: "New town. I'm already mailing you socks.",
      start: "Starting. I ironed something and I don't know why.",
    },
    season: {
      hs: "Grades first. I can see the gym from the grades.",
      college: "You sound tall on the phone now.",
      rookie: "Be nice to the old ones. They know where the food is.",
      vet: "Ice that knee. Don't tell me it's the other one.",
    },
    stories: [
      [
        "Something's been in our trash. Big something.",
        "It's a raccoon. We made eye contact. I blinked first.",
        "I left him a crust. So now we have a raccoon.",
      ],
      [
        "I started a scrapbook. Don't look.",
        "I glued page four to page five. You're in there somewhere.",
        "Scrapbook's done. It doesn't close. That's how you know.",
      ],
      [
        "Six letters, means stubborn. Don't say my name.",
        "I've had that crossword since last week. I'm not giving in.",
        "It was MULISH. I had a mule in there the whole time.",
      ],
    ],
    to: [
      ["city-pell", "Is that dog on a diet or not?", "He is. He doesn't know yet."],
      ["city-moe", "Moe, inside voice.", "This IS inside! You should hear outside!"],
    ],
  },
  "city-pell": {
    hour: {
      morning: ["Biscuit, that's not yours.", "We do the hydrants in order. He insists. I've stopped arguing before noon."],
      day: ["Mind the leash, dear.", "He knows your step. He's been at the window since the bus. I haven't. I have things to do."],
      evening: ["Porch at seven. Bring yourself.", "The radio's on the sill. Number fourteen says it's loud. Number fourteen may move."],
      night: ["Late for you, isn't it?", "We do one more round at night. He does it for the kitchens. I do it for the news."],
    },
    news: {
      won: "We heard it from the porch!",
      lost: "Chin up. He's still wagging.",
      big: "Biscuit barked until the radio gave up. I've never been prouder of either.",
      sat: "My husband sat out a whole dance once. He was better for it. Briefly.",
      traded: "Another town? Biscuit won't be informed until he's eaten.",
      start: "First one out. I shall wear the hat.",
    },
    season: {
      hs: "You were on my step selling candy bars five minutes ago.",
      college: "A college person. Do they feed you? They don't look it.",
      rookie: "New at it. Be polite and keep your socks dry.",
      vet: "I see you stretching. Welcome to it.",
    },
    stories: [
      [
        "The vet used the word husky. To his face.",
        "Day three of the diet. He has begun looking at me.",
        "He's lost a pound. I found it. It was in my purse, as crackers.",
      ],
      [
        "There's a squirrel on my fence with opinions.",
        "That squirrel took my glasses case. Not the glasses. The case.",
        "We've agreed on peanuts, Tuesdays and Fridays. I don't care to discuss it.",
      ],
      [
        "Number fourteen has planted a gnome. Facing me.",
        "I turned the gnome around. In the night it turned back.",
        "Turns out fourteen is lonely. The gnome and I are having them for pie.",
      ],
    ],
    to: [
      ["city-junie", "Is that my flowerpot under that ball?", "It was like that! Mostly!"],
      ["city-busker", "Do you know anything a dog enjoys?", "I know he doesn't enjoy song two."],
    ],
  },
  "city-moe": {
    hour: {
      morning: ["MORNING! Too loud? Sorry. MORNING!", "I set three alarms. I laughed at all three. Then I went back to sleep."],
      day: ["HA! There you are!", "I was going to be on time today. Then I saw the fish."],
      evening: ["Is it dinner? It smells like dinner!", "I'm supposed to be somewhere at six. Don't tell me the time. Don't."],
      night: ["Am I late? I'm late.", "My neighbor banged on the wall. I banged back in a rhythm. We have a band now."],
    },
    news: {
      won: "I told everybody! Everybody!",
      lost: "Ha. No. Sorry. Not funny.",
      big: "I lost my voice! This is it! This is the small one!",
      sat: "I booed the chair you were on. Just the chair.",
      traded: "They MOVED you? Do they have fish there? Ask before you sign anything else.",
      start: "Starting! I got there early! For once!",
    },
    season: {
      hs: "I saw you when you were this big. You were annoying. Still great.",
      college: "College! What do you study? Don't tell me, I'll repeat it wrong.",
      rookie: "Rookie! They make you sing yet? I'll coach you. Loudly.",
      vet: "You've been at this so long I've had four haircuts.",
    },
    stories: [
      [
        "I got a new job! Nights! I'm not a nights person!",
        "Week two. I fell asleep in a forklift. Parked! It was parked!",
        "They made me the morning guy. I'm worse at mornings. Promoted!",
      ],
      [
        "I'm learning soup. How hard is soup?",
        "Soup update. You can burn it. Nobody warns you.",
        "I made a good one! I can't do it again. I don't know what went in.",
      ],
      [
        "There's a seat at the gym with my name on it. I wrote it.",
        "Somebody sat in my seat. A very small somebody. We talked.",
        "We share the seat now. She gets the first half.",
      ],
    ],
    to: [
      ["city-lou", "LOU! Surprise me!", "You're first in line. There's your surprise."],
      ["city-pell", "Mrs. Pell! Your dog winked at me!", "He has something in his eye, Maurice."],
    ],
  },
  "city-lou": {
    hour: {
      morning: ["Not open. Fine, what do you want?", "Early fish is for early people. You're neither, but sit."],
      day: ["Fish is in. Don't ask about the corn.", "You eat before or after? Before, you play slow. After, I'm closed."],
      evening: ["Line starts back there.", "Dinner rush. Everybody's hungry and nobody has a free hand. Hold this."],
      night: ["Grill's off. Mostly.", "Last one. I don't save it for people. I saved it. That's different."],
    },
    news: {
      won: "Heard. Sit.",
      lost: "You lost. The fish doesn't know that. Eat.",
      big: "Somebody's getting a plate with two pickles on it. Don't tell the others.",
      sat: "Sat down all night? Then you're not tired. Carry that ice.",
      traded: "They got fish where you're going? They think they do.",
      start: "Starting. Eat something that isn't a bar.",
    },
    season: {
      hs: "Kid portion. Don't make the face.",
      college: "College food. I can see it on you. Sit.",
      rookie: "Big time now. You still wipe your own table.",
      vet: "I named a sandwich after your knees. It's soft.",
    },
    stories: [
      [
        "My corn guy quit. Says corn's too much.",
        "Trying a new corn guy. He talks to it.",
        "New corn's in. It's good. I hate that the talking works.",
      ],
      [
        "Painting the sign Sunday. Long overdue.",
        "Sign says LOU'S FSH. I'm aware.",
        "Fixed the sign. Now people miss the FSH. You can't win.",
      ],
      [
        "My nephew starts on the fryer. Pray.",
        "Nephew dropped the tongs in the oil. Then went in after them. Stopped him.",
        "He made a basket of fries I'd serve. I didn't tell him. You don't either.",
      ],
    ],
    to: [
      ["city-moe", "Moe. You owe me a tray.", "I brought it back! Somebody else's, but I brought it!"],
      ["city-dad", "You look like you slept in the boat.", "Under it."],
    ],
  },
  "city-junie": {
    hour: {
      morning: ["We're not late, school's early.", "I ate cereal on the way. It's still in my pocket."],
      day: ["Watch this. No, wait. Watch THIS.", "We've got next. We've had next since lunch."],
      evening: ["One more. For real this time.", "Somebody's mom is calling. We've agreed it's nobody's."],
      night: ["Five more minutes!", "She says the streetlight is the buzzer. It's been on for an hour."],
    },
    news: {
      won: "I called it! Ask her, I called it!",
      lost: "I lost today too. To her. She's nine. Don't tell anybody.",
      big: "We're doing you all week. I get to be you first. I shouted it.",
      sat: "We played bench. I was you. It was mostly sitting.",
      traded: "Do we have to like them now? All of them?",
      start: "You went first! I never get to go first!",
    },
    season: {
      hs: "Do you have homework too or are you allowed to stop?",
      college: "Is college the one with bunk beds?",
      rookie: "Do the grown ones let you have the ball?",
      vet: "How old are you? No, the real number.",
    },
    stories: [
      [
        "The ball went over Mrs. Pell's fence.",
        "We sent a twin in. Biscuit kept the twin for snacks. He's fine.",
        "Got the ball back. It smells like dog. We've voted to keep using it.",
      ],
      [
        "We're painting a court in chalk.",
        "It rained on the court. Now it's a lake with a three-point line.",
        "New court. We made the basket side bigger. For fairness.",
      ],
      [
        "We have a secret handshake. You can't see it.",
        "The handshake has nine parts. One twin only knows eight.",
        "Fine, you can learn it. Don't teach a grown-up.",
      ],
    ],
    to: [
      ["city-amos", "Coach! Are we on the list?", "You are the list."],
      ["city-busker", "Play the gum song!", "There is no gum song. There was one gum song."],
    ],
  },
  "city-busker": {
    hour: {
      morning: ["Too early for the loud one.", "Morning crowd walks fast. I've written a song that's eight seconds long."],
      day: ["Any requests? Not that one.", "I know four songs. I play them in a different order so it feels like eight."],
      evening: ["Tram's late. Lucky you.", "Dinner hour. People drop crackers in the case. I've stopped correcting them."],
      night: ["This one's for the walk home.", "The night crowd claps on the wrong beat. I've started playing to it."],
    },
    news: {
      won: "I wrote you a verse! It's short.",
      lost: "Slow one, then.",
      big: "That night gets its own key. I'll have to learn a new chord. Ugh.",
      sat: "A rest is part of the music. Don't hit me.",
      traded: "A leaving song. I've got plenty. None of them for you till now.",
      start: "An opening number! Stand there, I'm tuning.",
    },
    season: {
      hs: "You used to drop bottle caps in my case.",
      college: "College. Do they have crates there? Good crates?",
      rookie: "First year's the first verse. Nobody knows the words yet.",
      vet: "You're a chorus now. People sing along without looking.",
    },
    stories: [
      [
        "I'm writing a song about this street.",
        "Stuck on the second verse. Nothing rhymes with Biscuit.",
        "Finished it. It rhymes Biscuit with risk it. I'm not proud. I'm done.",
      ],
      [
        "Broke a string. Five-string week.",
        "Tried a fishing line for the sixth. Lou wants it back.",
        "New string. I forgot how loud that one was. So did the pigeons.",
      ],
      [
        "Man with a harmonica's working my corner.",
        "The harmonica knows my songs. All four. That's personal.",
        "We're a duo now. I didn't agree. It sounds good. I didn't agree.",
      ],
    ],
    to: [
      ["city-pell", "I've got a new one for the dog.", "Is it shorter?"],
      ["city-barber", "Trim the back while I play?", "Not while you're moving your whole neck."],
    ],
  },
  "city-barber": {
    hour: {
      morning: ["Too early for a fade. Sit anyway.", "First cut of the day gets my steady hand. Second one gets the coffee."],
      day: ["Who did that to your head?", "Sit. I'm not cutting, I'm looking. All right, I'm cutting."],
      evening: ["Chair's open. For now.", "Everybody shows up at five with a picture of somebody else's hair."],
      night: ["Sweeping. Don't walk in it.", "I close at eight. That man's been asleep in the chair since six."],
    },
    news: {
      won: "There you are. Don't touch the hair.",
      lost: "New cut, new week.",
      big: "Six kids asked for your head today. I did what I could with what they had.",
      sat: "At least it stayed neat. Silver lining, on your head.",
      traded: "Don't let a stranger over there near your neckline. Promise me.",
      start: "Starting means a shape-up. I didn't make that up. I did.",
    },
    season: {
      hs: "Your first cut here you cried. I have it on a wall in my mind.",
      college: "College hair. Somebody did this with kitchen scissors. Was it you?",
      rookie: "Rookies think they need a design. You need a comb.",
      vet: "I see a gray one. I saw nothing. Hold still.",
    },
    stories: [
      [
        "New chair coming. Real leather smell.",
        "New chair only goes up. I've got a man near the ceiling.",
        "Chair works. Nobody wants it. They're lined up for the old one.",
      ],
      [
        "Old Ferris says he's growing it out.",
        "Ferris came by to show me the growing. It's going sideways.",
        "Ferris sat down and said nothing. I cut. We won't speak of the spring.",
      ],
      [
        "Somebody cracked my mirror. With a ball, I'm told.",
        "Every customer's got two noses till the glass comes.",
        "New mirror. Too clear. Three people have asked for the old one.",
      ],
    ],
    to: [
      ["city-moe", "Moe, sit. Look at this.", "It's on purpose! Some of it!"],
      ["city-junie", "Which one of you had my clippers?", "The other one!"],
    ],
  },
  "city-amos": {
    hour: {
      morning: ["Floor's wet. Walk like it.", "Nobody shoots before I've had my egg. That's posted. I posted it."],
      day: ["Gate's open. Floor's swept.", "I coached your coach. He didn't listen either."],
      evening: ["Next is whoever's standing.", "I look up when the game's done. I look up slow."],
      night: ["Lights go at ten. I don't.", "Lock sticks. Hold the gate while I swear at it politely."],
    },
    news: {
      won: "Saw it.",
      lost: "Saw that too.",
      big: "It's in the book. In pencil. Ink is for when you do it twice.",
      sat: "Good. Now you've seen it from the side. Most never look.",
      traded: "New floor. Find the dead spot first.",
      start: "First five. Act like the ninth.",
    },
    season: {
      hs: "You're not as quick as you think. Nobody is at your age.",
      college: "They teaching you anything, or just running you?",
      rookie: "Year one. Listen twice. Talk never.",
      vet: "You've started pointing at where people should be. Uh-oh.",
    },
    stories: [
      [
        "That net's got three strings left.",
        "Ordered a net. They sent a volleyball one. Fifty feet of it.",
        "New net's up. Kids keep shooting just to hear it. Me too.",
      ],
      [
        "Found an old picture in the back of the book.",
        "That's me in the picture. With hair. Don't ask who's guarding me.",
        "Man in the picture called. Thirty years. He still says he fouled nobody.",
      ],
      [
        "Light timer's broke. I'm the timer now.",
        "Fell asleep on the switch. They played till one.",
        "Got a new timer. It's Junie. Junie yells.",
      ],
    ],
    to: [
      ["city-dad", "Your kid left a towel. Again.", "Keep it. It'll come back for it."],
      ["city-junie", "Who chalked my gate?", "Art did!"],
    ],
  },
};
