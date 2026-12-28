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
      morning: ["Home by six, okay? Tell the fish.", "There's coffee in the truck. Take it, just don't ask me how old it is."],
      day: ["Hey. Let me see those hands.", "Man, those are soft. What do they have you doing all day, just playing?"],
      evening: ["Six-fifteen. The fish is gonna be mad.", "I drove by the court. Didn't stop, you looked busy and I looked like this."],
      night: ["Don't wait up for me, I mean it.", "You should be asleep. I should be asleep. Look at the two of us."],
    },
    news: {
      won: "Hey. Good game.",
      lost: "Come on, get in the truck. We'll take the long way.",
      big: "I stood up in my own kitchen. Don't make a thing out of it.",
      sat: "Bench is a chair, that's all. I've sat on worse ones.",
      traded: "I'll learn the new colors. Give me a week, okay?",
      start: "They put you out there first. Somebody over there's got eyes.",
    },
    season: {
      hs: "Homework, then ball. I know which one you did.",
      college: "You can call the house. It's just me, but I still pick up.",
      rookie: "First year, huh? Carry their bags and listen more than you talk.",
      vet: "You're walking like me now. Sorry about that.",
    },
    stories: [
      [
        "There's a hull up on blocks at the yard. Been sitting since spring.",
        "The owner finally came by. He patted the thing and left again!",
        "She floats. He looked real surprised, and honestly, so was I.",
      ],
      [
        "I'm learning to text. No, don't help me.",
        "Did you get a picture of my thumb? Yeah, that was lesson one.",
        "I figured out the little faces. You're about to get a lot of fish.",
      ],
      [
        "Kitchen chair's wobbling again. I'll get to it Sunday.",
        "So I cut one leg, and now the other three are wrong.",
        "It's a real short chair now. You think Junie wants it?",
      ],
    ],
    to: [
      ["city-lou", "Hey Lou, is that today's fish?", "It's today's. It was also yesterday's idea, so what?"],
      ["city-amos", "You keeping an eye on my kid?", "Both of 'em. One at a time."],
    ],
  },
  mom: {
    hour: {
      morning: ["Did you eat? Say yes and actually mean it.", "I put a banana in your bag on Tuesday. Honey, please go look."],
      day: ["Stand up straight for me. There you go.", "I'm on lunch, I've got nine minutes, and you get six of them. Go."],
      evening: ["There's a plate for you, I covered it.", "I smell like the yard, I know. Hug me anyway."],
      night: ["Shoes off my floor, please.", "I wasn't waiting up. I was folding, for two hours, in the dark. It happens."],
    },
    news: {
      won: "Baby, I told the whole yard before coffee!",
      lost: "Okay. Eat something first, then you can be sad.",
      big: "I yelled so loud the neighbor knocked, so then I yelled at him too!",
      sat: "They sat you? Somebody's gonna hear from me. I mean, probably not. Maybe.",
      traded: "New town, okay. I'm already mailing you socks.",
      start: "You're starting! I ironed something and I don't even know why.",
    },
    season: {
      hs: "Grades first. I can't see the gym till I see the grades.",
      college: "You sound so tall on the phone now. Is that weird?",
      rookie: "Be nice to the older ones, okay? They know where the food is.",
      vet: "Ice that knee. And don't tell me it's the other one.",
    },
    stories: [
      [
        "Okay, something's been in our trash, and it's something big.",
        "It's a raccoon. We made eye contact and, I'm not proud, I blinked first.",
        "So I left him a crust. I guess we have a raccoon now.",
      ],
      [
        "I started a scrapbook. No, you can't look yet.",
        "I glued page four to page five. You're in there somewhere, I promise.",
        "I finished it! It won't close, so that's how you know it's good.",
      ],
      [
        "Six letters, means stubborn. Do not say my name.",
        "I've been on that crossword since last week and I'm not giving up.",
        "It was mulish! I had a mule in there the whole time.",
      ],
    ],
    to: [
      ["city-pell", "Is that dog on a diet or not?", "He is, dear. Nobody's had the heart to tell him."],
      ["city-moe", "Moe, sweetie, inside voice.", "This IS my inside voice! You should hear me outside!"],
    ],
  },
  "city-pell": {
    hour: {
      morning: ["Biscuit, no, that isn't yours.", "We do the hydrants in order, he insists. I've given up arguing before noon."],
      day: ["Mind the leash, dear.", "He knew your step, you know. He's been at that window since the bus. I haven't, of course."],
      evening: ["Come up to the porch at seven.", "I'll put the radio on the sill. Number fourteen says it's too loud. Well, he can move."],
      night: ["Aren't you out late?", "We go around once more at night. He sniffs at kitchens and I look in at them."],
    },
    news: {
      won: "We heard it all the way from the porch!",
      lost: "Chin up, dear. Look, he's still wagging.",
      big: "Biscuit barked until the radio gave up! I've never been so proud of either one.",
      sat: "My husband sat out a whole dance once. He was much better for it, for about a day.",
      traded: "Another town? Well, I'm not telling Biscuit until he's eaten.",
      start: "They've started you! I shall have to wear the hat.",
    },
    season: {
      hs: "You were on my step selling candy bars about five minutes ago.",
      college: "A college person! Are they feeding you? Because it doesn't look like it.",
      rookie: "You're new at it, so be polite and keep your socks dry.",
      vet: "I saw you stretching just now. Welcome to it, dear.",
    },
    stories: [
      [
        "The vet called him husky, can you imagine? Right to his face!",
        "It's day three of the diet and he's started giving me looks.",
        "He lost a pound! Then I found it in my purse, in the form of crackers.",
      ],
      [
        "There's a squirrel on my fence, and he has opinions.",
        "He took my glasses case. Not the glasses, mind you, just the case.",
        "We've settled on peanuts, Tuesdays and Fridays, and I'd rather not discuss it.",
      ],
      [
        "Number fourteen's put out a gnome, and it's facing my window.",
        "I turned it around myself, and by morning it had turned right back.",
        "Turns out fourteen is just lonely. I'm taking them a pie, and yes, the gnome can watch.",
      ],
    ],
    to: [
      ["city-junie", "Is that my flowerpot under your ball?", "It was like that when we got here! Mostly!"],
      ["city-busker", "Young man, do you know anything a dog might like?", "Well, I know he's not a fan of my second song."],
    ],
  },
  "city-moe": {
    hour: {
      morning: ["MORNING! Too loud? Sorry, sorry. MORNING!", "I set three alarms and laughed at all three of 'em, and then I went back to sleep!"],
      day: ["HA! There you are!", "Look, I was gonna be on time today, I really was, and then I saw the fish."],
      evening: ["Is it dinner? Man, it smells like dinner!", "I gotta be somewhere at six. No, don't tell me what time it is!"],
      night: ["Am I late? I'm late, aren't I?", "My neighbor banged on the wall, so I banged back, and now we got a band!"],
    },
    news: {
      won: "I told everybody! EVERYBODY!",
      lost: "Ha! No. Sorry. That's not funny, I know.",
      big: "I lost my voice! I'm serious, this is the little one!",
      sat: "I booed the chair you were on. Not you! Just the chair!",
      traded: "Wait, they MOVED you? Do they got fish over there? Ask before you sign stuff!",
      start: "Starting! And I got there early! First time ever!",
    },
    season: {
      hs: "I remember you when you were this big. Real annoying. I loved it!",
      college: "College! What're you studying? No, don't tell me, I'll tell people wrong.",
      rookie: "Rookie! They make you sing yet? I'll coach you, we'll be loud about it!",
      vet: "You've been doing this so long I've had like four haircuts.",
    },
    stories: [
      [
        "I got a new job! It's nights, and I'm not a nights guy!",
        "Okay, so I fell asleep in a forklift. It was parked! Don't tell nobody!",
        "They put me on mornings, and I'm way worse at mornings. It's a promotion!",
      ],
      [
        "I'm learning soup. I mean, how hard can soup be?",
        "Nobody tells you that soup can burn! Why doesn't anybody say that?",
        "I made a good one! I can't do it again, I got no idea what went in there.",
      ],
      [
        "There's a seat at the gym with my name on it. I know, I wrote it.",
        "Somebody sat in my seat! A real small somebody, so we had a talk.",
        "We share it now, and she gets the first half. Don't tell people I caved.",
      ],
    ],
    to: [
      ["city-lou", "LOU! Surprise me!", "You're first in line, there's your surprise."],
      ["city-pell", "Mrs. Pell! Your dog just winked at me!", "He has something in his eye, Maurice."],
    ],
  },
  "city-lou": {
    hour: {
      morning: ["We're not open. Ugh, fine, what do you want?", "Early fish is for early people. You're not one, but sit down anyway."],
      day: ["Fish is in. Don't start about the corn.", "You eating before or after? Eat before, you're slow. Come after, I'm closed. Fine, I'll wait."],
      evening: ["Line starts back there, pal.", "I got a rush on and no hands, so hold this. No, you're doing fine."],
      night: ["Grill's off. Well, mostly off.", "That's the last one. I don't save 'em for people. Okay, I saved you one."],
    },
    news: {
      won: "Yeah, I heard. Sit.",
      lost: "You lost, the fish doesn't care. Now eat, you look awful.",
      big: "You're getting two pickles tonight. Don't go telling the others.",
      sat: "Sat all night, huh? Then you're not tired. Carry that ice for me.",
      traded: "They got fish where you're going? They think they do.",
      start: "Starting, huh? Then eat something that isn't a bar.",
    },
    season: {
      hs: "You get the kid portion. Don't make that face.",
      college: "College food, I can see it all over you. Sit, sit.",
      rookie: "Big time now, and you still wipe your own table.",
      vet: "I named a sandwich after your knees. It's a soft one, you're welcome.",
    },
    stories: [
      [
        "My corn guy quit on me. Says corn's too much for him. Corn!",
        "Got a new corn guy. He talks to it, I'm not kidding.",
        "The new corn's good, and I hate that the talking works.",
      ],
      [
        "I'm painting that sign Sunday. Yeah, I know, I've been saying it.",
        "So the sign says LOU'S FSH now. I'm aware, thank you.",
        "I fixed it, and now people miss the FSH. You can't win with these people.",
      ],
      [
        "My nephew starts on the fryer today. Pray for me.",
        "He dropped the tongs in the oil and reached in after 'em! I about died.",
        "He made a basket of fries I'd actually serve. Don't tell him I said that.",
      ],
    ],
    to: [
      ["city-moe", "Moe, you owe me a tray.", "I brought one back! It's somebody else's, but I brought it!"],
      ["city-dad", "Man, you look like you slept in that boat.", "Under it, actually."],
    ],
  },
  "city-junie": {
    hour: {
      morning: ["Are we late, or is school just early?", "I ate cereal on the way. Wanna see? Some's still in my pocket."],
      day: ["Watch this! No, wait, watch THIS.", "We've got next, okay? We've had next since lunch, so where were you?"],
      evening: ["One more, for real this time!", "Is that somebody's mom calling? We decided it's nobody's, right?"],
      night: ["Five more minutes?", "The streetlight's the buzzer, right? 'Cause it's been on an hour and we didn't hear it."],
    },
    news: {
      won: "I called it! Ask her, I totally called it!",
      lost: "Do you lose a lot? 'Cause I lost today too, to a nine-year-old. Don't tell.",
      big: "Can we be you all week? I get to go first, I already said!",
      sat: "We played bench and I was you. Is it always that much sitting?",
      traded: "Do we have to like them now? Like, all of them?",
      start: "How come you get to go first? I never get to go first!",
    },
    season: {
      hs: "Do you have homework too, or are you allowed to just stop?",
      college: "Is college the one with the bunk beds?",
      rookie: "Do the grown ones actually let you have the ball?",
      vet: "How old are you? No, like the real number.",
    },
    stories: [
      [
        "Okay, so the ball went over Mrs. Pell's fence. Is that bad?",
        "We sent a twin in, and Biscuit wouldn't let him leave till he got snacks!",
        "We got it back! It smells like dog, but we voted and we're still using it.",
      ],
      [
        "Guess what we're making? A whole court, out of chalk!",
        "It rained on it. Does a lake count if it has a three-point line?",
        "We made our basket side bigger. That's fair, 'cause we're smaller, right?",
      ],
      [
        "We've got a secret handshake. No, you can't see it, why would you see it?",
        "It has nine parts but one twin only knows eight. Should we kick him out?",
        "Okay, you can learn it. But you can't show a grown-up, deal?",
      ],
    ],
    to: [
      ["city-amos", "Coach! Coach, are we on the list?", "Kid, you ARE the list."],
      ["city-busker", "Can you play the gum song? Please?", "There's no gum song. There was one gum song, one time."],
    ],
  },
  "city-busker": {
    hour: {
      morning: ["Shh, it's early. I'm playing quiet.", "Nobody stops in the morning. I wrote one that's eight seconds long, you wanna hear it? Too late, that was it."],
      day: ["Hey, hold up, I need an opinion!", "I played that one three times today. Can you tell? The lady with the plant can tell."],
      evening: ["Tram's late! You're stuck with me.", "A kid just put crackers in my case. Do I look like I need crackers? Don't answer that. Hand me one."],
      night: ["Walking home? I got you, hang on.", "That guy over there's been clapping wrong for an hour. I can't stop him, so now that's how the song goes."],
    },
    news: {
      won: "You won! I already wrote you a verse!",
      lost: "Aw, man. You want the slow one?",
      big: "That game gets its own key. Now I gotta learn a new chord, thanks a lot.",
      sat: "Hey, a rest is part of the music. Don't hit me.",
      traded: "I've got a ton of leaving songs. I just never wanted one for you.",
      start: "You're starting? Stand right there, let me tune up.",
    },
    season: {
      hs: "You used to drop bottle caps in my case, remember that?",
      college: "College, huh? Do they got crates there? Like, good ones?",
      rookie: "First year's the first verse. Nobody knows the words yet, so relax.",
      vet: "You're a chorus now. People sing along without even looking up.",
    },
    stories: [
      [
        "I'm trying to write a song about this street.",
        "I'm stuck on verse two. What in the world rhymes with Biscuit?",
        "Done! I rhymed Biscuit with risk it, and I'm not proud of it.",
      ],
      [
        "Broke a string, so it's a five-string kind of week.",
        "I tried fishing line for the sixth one, and now Lou wants it back.",
        "Got a new string. I forgot how loud it was, and so did the pigeons.",
      ],
      [
        "There's a guy with a harmonica working my corner.",
        "He already knows all four of my songs. I mean, that's personal.",
        "So we're a duo now, I guess. I didn't agree to it, but it sounds good.",
      ],
    ],
    to: [
      ["city-pell", "Ma'am, I've got a new one for the dog.", "Is it any shorter?"],
      ["city-barber", "Trim the back while I play?", "Not with your whole neck going like that."],
    ],
  },
  "city-barber": {
    hour: {
      morning: ["It's too early for this. Sit.", "You're my first one today, so hold real still. I haven't had my coffee and I'm very close to your ear."],
      day: ["Whoa. Who did that to your head?", "Sit down, I'm only looking. Okay, I'm cutting. You weren't gonna walk around like that."],
      evening: ["Chair's open! You scared?", "Five o'clock and everybody's got a date. You got a date? Why are you getting red?"],
      night: ["Not through the pile! I just swept!", "You see that man asleep in my chair? He came in at six for a trim. You wake him, I'm not doing it."],
    },
    news: {
      won: "There he is! Don't you touch that hair!",
      lost: "Uh-uh, get that face in this chair.",
      big: "Six kids asked for your head today. I did what I could with what they brought me.",
      sat: "Well, at least your hair stayed neat. I'm looking on the bright side!",
      traded: "Don't let some stranger over there near your neckline. Promise me.",
      start: "Starting means you need a shape-up. I didn't make that up. Okay, I did.",
    },
    season: {
      hs: "You cried at your first haircut here. I think about it all the time.",
      college: "Now who did this, a roommate with kitchen scissors? Was it you?",
      rookie: "Rookie, you don't need a design. You need a comb.",
      vet: "I see a gray one. No I don't, hold still.",
    },
    stories: [
      [
        "I got a new chair coming, real leather. You're gonna smell it from the door.",
        "New chair goes up but not down. I got a man sitting up by the ceiling!",
        "Chair works fine now, and they're all lined up for the old one.",
      ],
      [
        "Old Ferris says he's growing it out. We'll see about that.",
        "Ferris came by to show me how it's going. It's going sideways.",
        "He sat down, didn't say a word, and I cut it. We don't talk about spring.",
      ],
      [
        "Somebody cracked my mirror. With a ball, I'm told!",
        "Till that glass shows up, every customer's got two noses.",
        "New mirror's too clear. Three people already asked for the old one.",
      ],
    ],
    to: [
      ["city-moe", "Moe, sit down and look at this mess.", "It's on purpose! Some of it!"],
      ["city-junie", "All right, which one of you has my clippers?", "The other one!"],
    ],
  },
  "city-amos": {
    hour: {
      morning: ["Whoa, whoa, the floor's wet!", "Give me five minutes, would you? I haven't even had my egg yet, and I can't watch bad shooting on nothing."],
      day: ["Hey! You shooting or just walking by?", "I coached your coach, you know that? He didn't listen either, and look, he turned out all right. Mostly."],
      evening: ["You got next. Don't go wandering off.", "You see that big kid out there? He's been hogging the court since four. Go beat him, I'm tired of looking at it."],
      night: ["You're still out here? Does your dad know?", "Hold the gate for me, would you? This lock's been sticking since before you were born."],
    },
    news: {
      won: "Hey, I saw you! That was you, right?",
      lost: "Tough one. Come here, sit a minute.",
      big: "I stood up! My knees hate you right now. Do that again Friday and I'll stand up again.",
      sat: "So you sat. What'd you see from over there? No, I'm asking. Tell me one thing.",
      traded: "New floor, huh? First thing you do, bounce the ball all over and find the dead spot. I mean it.",
      start: "First five, look at you. You still dive for it, you hear me?",
    },
    season: {
      hs: "Son, you're not as quick as you think you are. So get there early.",
      college: "What are they teaching you over there? Show me one thing. Come on.",
      rookie: "First year, you keep your mouth shut till they ask. Then you say defense. Trust me.",
      vet: "I saw you telling people where to stand. Uh-oh. That's how I started, and look at me.",
    },
    stories: [
      [
        "That net's down to three strings.",
        "I ordered a net and they sent me a volleyball one. Fifty feet of it!",
        "New net's up. These kids keep shooting just to hear it, and so do I.",
      ],
      [
        "I found an old picture stuck in the back of my book.",
        "That's me in it, with hair. Don't ask who's supposed to be guarding me.",
        "Called the man in that picture. Thirty years, and he still says he didn't foul anybody.",
      ],
      [
        "Light timer's broke, so I'm the timer now.",
        "I dozed off on the switch and they played till one in the morning.",
        "Got me a new timer. It's Junie, and Junie yells.",
      ],
    ],
    to: [
      ["city-dad", "Your kid left a towel here again.", "Keep it. It'll come back looking for it."],
      ["city-junie", "All right, who chalked up my gate?", "It's art!"],
    ],
  },
};
