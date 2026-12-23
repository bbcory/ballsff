/**
 * Career · Football world — the real FBS schools a career can play for or against.
 * Names, short letters and colors only (never logos). Colors match the app's college pack
 * (public/games-data/ncaaf.v1.json). `p` is program pull, 40–96: how strong the roster
 * usually is and how much a recruit wants to go there. Conferences are the 2026 lineup.
 */
export interface School {
  ab: string;
  name: string;
  nick: string;
  c: string;
  c2: string;
  conf: ConfId;
  p: number;
}

export type ConfId = "sec" | "b10" | "b12" | "acc" | "p12" | "mw" | "aac" | "sbc" | "mac" | "cusa" | "ind";

export const CONFERENCES: Record<ConfId, { name: string; power: boolean }> = {
  sec: { name: "SEC", power: true },
  b10: { name: "Big Ten", power: true },
  b12: { name: "Big 12", power: true },
  acc: { name: "ACC", power: true },
  p12: { name: "Pac-12", power: false },
  mw: { name: "Mountain West", power: false },
  aac: { name: "American", power: false },
  sbc: { name: "Sun Belt", power: false },
  mac: { name: "MAC", power: false },
  cusa: { name: "Conference USA", power: false },
  ind: { name: "Independent", power: false },
};

// ab|name|nick|c|c2|conf|pull
const RAW = `ALA|Alabama|Crimson Tide|#9e1b32|#ffffff|sec|94
ARK|Arkansas|Razorbacks|#a32136|#ffffff|sec|70
AUB|Auburn|Tigers|#002b5c|#f26522|sec|80
FLA|Florida|Gators|#0021a5|#fa4616|sec|82
UGA|Georgia|Bulldogs|#ba0c2f|#2c2a29|sec|95
UK|Kentucky|Wildcats|#0033a0|#ffffff|sec|66
LSU|LSU|Tigers|#461d76|#fdd023|sec|89
MISS|Ole Miss|Rebels|#13294b|#cf142b|sec|84
MSST|Mississippi State|Bulldogs|#5d1725|#c1c6c8|sec|64
MIZ|Missouri|Tigers|#f1b82d|#000000|sec|76
OU|Oklahoma|Sooners|#990000|#ffffff|sec|85
SC|South Carolina|Gamecocks|#73000a|#000000|sec|74
TENN|Tennessee|Volunteers|#ff8200|#ffffff|sec|86
TA&M|Texas A&M|Aggies|#500000|#ffffff|sec|86
TEX|Texas|Longhorns|#af5c37|#ffffff|sec|93
VAN|Vanderbilt|Commodores|#000000|#cfae70|sec|62
ILL|Illinois|Fighting Illini|#ff5f05|#13294b|b10|68
IU|Indiana|Hoosiers|#970310|#ffffff|b10|80
IOWA|Iowa|Hawkeyes|#231f20|#fcd116|b10|74
MD|Maryland|Terrapins|#ce1126|#ffffff|b10|64
MICH|Michigan|Wolverines|#00274c|#ffcb05|b10|90
MSU|Michigan State|Spartans|#173f35|#ffffff|b10|66
MINN|Minnesota|Golden Gophers|#5e0a2f|#fab41c|b10|66
NEB|Nebraska|Cornhuskers|#e31937|#ffffff|b10|72
NU|Northwestern|Wildcats|#492f92|#ffffff|b10|60
OSU|Ohio State|Buckeyes|#ba0c2f|#a8adb4|b10|96
ORE|Oregon|Ducks|#00934b|#fff41b|b10|92
PSU|Penn State|Nittany Lions|#061440|#ffffff|b10|89
PUR|Purdue|Boilermakers|#ceb888|#000000|b10|58
RUTG|Rutgers|Scarlet Knights|#ce0e2d|#ffffff|b10|62
UCLA|UCLA|Bruins|#2774ae|#f2a900|b10|68
USC|USC|Trojans|#9d2235|#ffc72c|b10|86
WASH|Washington|Huskies|#33006f|#e8d3a2|b10|78
WIS|Wisconsin|Badgers|#a00000|#ffffff|b10|70
ARIZ|Arizona|Wildcats|#cc0033|#003366|b12|66
ASU|Arizona State|Sun Devils|#ffc627|#8c1d40|b12|74
BAY|Baylor|Bears|#154734|#ffb81c|b12|68
BYU|BYU|Cougars|#0047ba|#002e5d|b12|74
CIN|Cincinnati|Bearcats|#000000|#e00122|b12|64
COLO|Colorado|Buffaloes|#cfb87c|#000000|b12|70
HOU|Houston|Cougars|#c8102e|#ffffff|b12|64
ISU|Iowa State|Cyclones|#ae192d|#ffc72a|b12|70
KU|Kansas|Jayhawks|#0051ba|#e8000d|b12|64
KSU|Kansas State|Wildcats|#330a57|#e2e3e4|b12|72
OKST|Oklahoma State|Cowboys|#fe5c00|#000000|b12|66
TCU|TCU|Horned Frogs|#4d1979|#ffffff|b12|70
TTU|Texas Tech|Red Raiders|#da291c|#000000|b12|76
UCF|UCF|Knights|#000000|#b4a169|b12|64
UTAH|Utah|Utes|#be0000|#ffffff|b12|74
WVU|West Virginia|Mountaineers|#eaaa00|#002855|b12|64
BC|Boston College|Eagles|#8c2232|#dbcca6|acc|60
CAL|California|Golden Bears|#041e42|#ffc72c|acc|60
CLEM|Clemson|Tigers|#f56600|#ffffff|acc|88
DUKE|Duke|Blue Devils|#00539b|#ffffff|acc|64
FSU|Florida State|Seminoles|#782f40|#ceb888|acc|80
GT|Georgia Tech|Yellow Jackets|#b3a369|#ffffff|acc|68
LOU|Louisville|Cardinals|#c9001f|#ffffff|acc|72
MIA|Miami|Hurricanes|#f47423|#035131|acc|86
UNC|North Carolina|Tar Heels|#7bafd4|#13294b|acc|68
NCSU|NC State|Wolfpack|#cc0000|#ffffff|acc|66
PITT|Pittsburgh|Panthers|#003594|#ffb81c|acc|64
SMU|SMU|Mustangs|#a80000|#0033a1|acc|72
STAN|Stanford|Cardinal|#8c1515|#ffffff|acc|58
SYR|Syracuse|Orange|#000e54|#ff431b|acc|60
UVA|Virginia|Cavaliers|#232d4b|#f84c1e|acc|60
VT|Virginia Tech|Hokies|#6a2c3e|#cf4520|acc|64
WAKE|Wake Forest|Demon Deacons|#ceb888|#2c2a29|acc|56
ND|Notre Dame|Fighting Irish|#062340|#c99700|ind|90
CONN|UConn|Huskies|#0c2340|#a2aaad|ind|46
BOIS|Boise State|Broncos|#0033a0|#d64309|p12|66
CSU|Colorado State|Rams|#004c23|#c8c372|p12|50
FRES|Fresno State|Bulldogs|#b1102b|#13284c|p12|54
SDSU|San Diego State|Aztecs|#a6192e|#000000|p12|52
USU|Utah State|Aggies|#0f2439|#ffffff|p12|50
WSU|Washington State|Cougars|#a60f2d|#4d4d4d|p12|54
ORST|Oregon State|Beavers|#dc4405|#000000|p12|54
TXST|Texas State|Bobcats|#501214|#6a5638|p12|52
AFA|Air Force|Falcons|#003594|#ffffff|mw|48
HAW|Hawai'i|Rainbow Warriors|#005737|#000000|mw|46
NEV|Nevada|Wolf Pack|#041e42|#8a8d8f|mw|44
UNM|New Mexico|Lobos|#ba0c2f|#a7a8aa|mw|46
SJSU|San José State|Spartans|#0038a8|#ffb81a|mw|48
UNLV|UNLV|Rebels|#cf0a2c|#cac8c8|mw|56
WYO|Wyoming|Cowboys|#492f24|#ffc425|mw|46
UTEP|UTEP|Miners|#ff8200|#041e42|mw|42
NIU|Northern Illinois|Huskies|#c8102e|#000000|mw|48
ARMY|Army|Black Knights|#000000|#d3bc8d|aac|54
CLT|Charlotte|49ers|#005035|#a49665|aac|42
ECU|East Carolina|Pirates|#582c83|#ffc72c|aac|48
FAU|Florida Atlantic|Owls|#003366|#cc0000|aac|46
MEM|Memphis|Tigers|#004991|#8e908f|aac|58
NAVY|Navy|Midshipmen|#00225b|#b5a67c|aac|54
RICE|Rice|Owls|#00205b|#c1c6c8|aac|42
USF|South Florida|Bulls|#006747|#cfc493|aac|56
TEM|Temple|Owls|#a41e35|#ffffff|aac|42
TULN|Tulane|Green Wave|#006747|#418fde|aac|58
TLSA|Tulsa|Golden Hurricane|#003595|#d0b787|aac|42
UAB|UAB|Blazers|#1a5632|#fdb913|aac|44
UTSA|UTSA|Roadrunners|#0c2340|#f15a22|aac|52
UNT|North Texas|Mean Green|#068f33|#ffffff|aac|52
APP|App State|Mountaineers|#000000|#ffcd00|sbc|52
ARST|Arkansas State|Red Wolves|#cc092f|#000000|sbc|44
CCU|Coastal Carolina|Chanticleers|#006f71|#a27752|sbc|46
GASO|Georgia Southern|Eagles|#041e42|#a3aaae|sbc|46
GAST|Georgia State|Panthers|#0039a6|#ffffff|sbc|42
JMU|James Madison|Dukes|#450084|#cbb677|sbc|56
UL|Louisiana|Ragin' Cajuns|#ce181e|#000000|sbc|48
ULM|UL Monroe|Warhawks|#840029|#fdb913|sbc|40
MRSH|Marshall|Thundering Herd|#00b140|#000000|sbc|48
ODU|Old Dominion|Monarchs|#003768|#a1d2f1|sbc|44
USA|South Alabama|Jaguars|#00205b|#bf0d3e|sbc|46
USM|Southern Miss|Golden Eagles|#ffc72c|#231f20|sbc|44
TROY|Troy|Trojans|#862633|#b1b1b1|sbc|46
AKR|Akron|Zips|#041e42|#c5b783|mac|40
BALL|Ball State|Cardinals|#ba0c2f|#ffffff|mac|42
BGSU|Bowling Green|Falcons|#fd5000|#4f2c1d|mac|44
BUFF|Buffalo|Bulls|#005bbb|#ffffff|mac|44
CMU|Central Michigan|Chippewas|#4c0027|#fbab18|mac|42
EMU|Eastern Michigan|Eagles|#006938|#ffffff|mac|40
KENT|Kent State|Golden Flashes|#002664|#eaab00|mac|40
M-OH|Miami (OH)|RedHawks|#c41230|#ffffff|mac|46
OHIO|Ohio|Bobcats|#154734|#ffffff|mac|48
TOL|Toledo|Rockets|#0b2240|#ffcd00|mac|50
WMU|Western Michigan|Broncos|#532e1f|#f1c500|mac|44
MASS|Massachusetts|Minutemen|#881c1c|#ffffff|mac|40
SAC|Sacramento State|Hornets|#00573c|#cdb97d|mac|42
DEL|Delaware|Blue Hens|#00539f|#ffd200|cusa|42
FIU|Florida International|Panthers|#091f3f|#c3993f|cusa|40
JXST|Jacksonville State|Gamecocks|#cc0000|#000000|cusa|46
KENN|Kennesaw State|Owls|#fdbb30|#0b1315|cusa|42
LIB|Liberty|Flames|#0a254e|#b72025|cusa|52
LT|Louisiana Tech|Bulldogs|#003087|#cb333b|cusa|44
MTSU|Middle Tennessee|Blue Raiders|#036eb7|#ffffff|cusa|42
MOST|Missouri State|Bears|#5e0009|#ffffff|cusa|40
NMSU|New Mexico State|Aggies|#7e141b|#231f20|cusa|40
SHSU|Sam Houston|Bearkats|#f56423|#ffffff|cusa|42
WKU|Western Kentucky|Hilltoppers|#e13a3e|#ffffff|cusa|46`;

export const SCHOOLS: School[] = RAW.split("\n").map((line) => {
  const [ab, name, nick, c, c2, conf, p] = line.split("|") as [string, string, string, string, string, ConfId, string];
  return { ab, name, nick, c, c2, conf, p: Number(p) };
});

/**
 * Careers happen today, so his college falls are real years (2024, 2025, 2026 for a career made in December 2026).
 * The list above is the 2026 lineup; before 2026 these schools sat elsewhere (or were not yet in FBS).
 */
const BEFORE_2026: Record<string, ConfId | null> = {
  BOIS: "mw", CSU: "mw", FRES: "mw", SDSU: "mw", USU: "mw",
  // The two schools left in the old Pac-12 played as a conference of two: scheduled like independents here.
  ORST: "ind", WSU: "ind",
  TXST: "sbc", UTEP: "cusa", NIU: "mac",
  SAC: null,
};
/** Joined FBS in 2025. */
const FROM_2025 = new Set(["DEL", "MOST"]);

/** His conference that season (null = not an FBS school that year). */
export function confAt(ab: string, year: number): ConfId | null {
  const s = SCHOOL_BY_AB[ab];
  if (!s) return null;
  if (year >= 2026) return s.conf;
  if (FROM_2025.has(ab) && year < 2025) return null;
  if (ab in BEFORE_2026) return BEFORE_2026[ab] ?? null;
  return s.conf;
}

/** The FBS that season, each school with that year's conference. */
export function schoolsIn(year: number): School[] {
  const out: School[] = [];
  for (const s of SCHOOLS) {
    const conf = confAt(s.ab, year);
    if (conf) out.push(conf === s.conf ? s : { ...s, conf });
  }
  return out;
}

export const SCHOOL_BY_AB: Record<string, School> = Object.fromEntries(SCHOOLS.map((s) => [s.ab, s]));
export const school = (ab: string): School => SCHOOL_BY_AB[ab] ?? (SCHOOLS[0] as School);
export const confSchools = (conf: ConfId, year = 2026) => schoolsIn(year).filter((s) => s.conf === conf);

/** Rivalry games: the week the schedule saves for them and the name the game goes by (plain words, no trophy brands). */
export const RIVALS: [string, string, string][] = [
  ["ALA", "AUB", "The state title"],
  ["OSU", "MICH", "The rivalry in the snow"],
  ["UGA", "FLA", "The neutral-site war"],
  ["TEX", "OU", "The Red River game"],
  ["TEX", "TA&M", "The Lone Star game"],
  ["LSU", "ALA", "The night game"],
  ["MISS", "MSST", "The state game"],
  ["TENN", "ALA", "The third-Saturday game"],
  ["USC", "UCLA", "The crosstown game"],
  ["USC", "ND", "The intersectional game"],
  ["ORE", "WASH", "The northwest game"],
  ["PSU", "OSU", "The whiteout"],
  ["CLEM", "SC", "The palmetto game"],
  ["FSU", "MIA", "The Florida feud"],
  ["FLA", "FSU", "The sunshine game"],
  ["UNC", "NCSU", "The triangle game"],
  ["VT", "UVA", "The commonwealth game"],
  ["IOWA", "ISU", "The in-state game"],
  ["KU", "KSU", "The sunflower game"],
  ["UTAH", "BYU", "The Beehive State game"],
  ["ARIZ", "ASU", "The desert game"],
  ["BAY", "TCU", "The Texas border game"],
  ["MINN", "WIS", "The oldest game"],
  ["NEB", "IOWA", "The heartland game"],
  ["PITT", "WVU", "The backyard game"],
  ["LOU", "UK", "The bluegrass game"],
  ["ARMY", "NAVY", "The service game"],
  ["BOIS", "FRES", "The western game"],
  ["APP", "GASO", "The old rivalry"],
  ["MEM", "TULN", "The river game"],
  ["TOL", "BGSU", "The northwest Ohio game"],
  ["OHIO", "M-OH", "The Ohio game"],
  ["MIZ", "ARK", "The border game"],
  ["AUB", "UGA", "The deep south's oldest"],
  ["IU", "PUR", "The Hoosier State game"],
  ["MSU", "MICH", "The in-state fight"],
  ["SMU", "TCU", "The Metroplex game"],
  ["CAL", "STAN", "The Bay Area game"],
  ["WSU", "WASH", "The apple game"],
  ["ORST", "ORE", "The civil game"],
];

export function rivalOf(ab: string, other: string): string | null {
  for (const [a, b, n] of RIVALS) if ((a === ab && b === other) || (a === other && b === ab)) return n;
  return null;
}
