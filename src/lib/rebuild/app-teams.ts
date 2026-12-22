/**
 * Rebuild — every team in every sport, just the letters, name and colors, so the front page and the
 * walkthrough don't have to load four leagues. Same order as each sport's data pack
 * (public/rebuild-data): a team's place in this list is its number everywhere else. app.test.ts
 * checks they still match.
 */
export type SportKey = "nfl" | "nba" | "mlb" | "nhl";
export interface AppTeam {
  ab: string;
  /** Full name, and the short one. */
  n: string;
  nick: string;
  c: string;
  c2: string;
}
const T = (rows: string): AppTeam[] =>
  rows.trim().split("\n").map((r) => {
    const [ab, n, nick, c, c2] = r.trim().split("|") as [string, string, string, string, string];
    return { ab, n, nick, c, c2 };
  });

export const APP_TEAMS: Record<SportKey, AppTeam[]> = {
  nfl: T(`
    ARI|Arizona Cardinals|Cardinals|#97233f|#000000
    ATL|Atlanta Falcons|Falcons|#a71930|#000000
    BAL|Baltimore Ravens|Ravens|#241773|#9e7c0c
    BUF|Buffalo Bills|Bills|#00338d|#c60c30
    CAR|Carolina Panthers|Panthers|#0085ca|#000000
    CHI|Chicago Bears|Bears|#0b162a|#e64100
    CIN|Cincinnati Bengals|Bengals|#fb4f14|#000000
    CLE|Cleveland Browns|Browns|#ff3c00|#311d00
    DAL|Dallas Cowboys|Cowboys|#002244|#b0b7bc
    DEN|Denver Broncos|Broncos|#002244|#fb4f14
    DET|Detroit Lions|Lions|#0076b6|#b0b7bc
    GB|Green Bay Packers|Packers|#203731|#ffb612
    HOU|Houston Texans|Texans|#03202f|#a71930
    IND|Indianapolis Colts|Colts|#002c5f|#a5acaf
    JAX|Jacksonville Jaguars|Jaguars|#006778|#000000
    KC|Kansas City Chiefs|Chiefs|#e31837|#ffb612
    LA|Los Angeles Rams|Rams|#003594|#ffd100
    LAC|Los Angeles Chargers|Chargers|#007bc7|#ffc20e
    LV|Las Vegas Raiders|Raiders|#000000|#a5acaf
    MIA|Miami Dolphins|Dolphins|#008e97|#f58220
    MIN|Minnesota Vikings|Vikings|#4f2683|#ffc62f
    NE|New England Patriots|Patriots|#002244|#c60c30
    NO|New Orleans Saints|Saints|#d3bc8d|#000000
    NYG|New York Giants|Giants|#0b2265|#a71930
    NYJ|New York Jets|Jets|#003f2d|#000000
    PHI|Philadelphia Eagles|Eagles|#004c54|#a5acaf
    PIT|Pittsburgh Steelers|Steelers|#000000|#ffb612
    SEA|Seattle Seahawks|Seahawks|#002244|#69be28
    SF|San Francisco 49ers|49ers|#aa0000|#b3995d
    TB|Tampa Bay Buccaneers|Buccaneers|#a71930|#322f2b
    TEN|Tennessee Titans|Titans|#4495d2|#d50a0a
    WAS|Washington Commanders|Commanders|#5a1414|#ffb612
  `),
  nba: T(`
    LAL|Los Angeles Lakers|Lakers|#552583|#fdb927
    BKN|Brooklyn Nets|Nets|#000000|#ffffff
    SAC|Sacramento Kings|Kings|#5a2d81|#6a7a82
    BOS|Boston Celtics|Celtics|#008348|#ffffff
    NO|New Orleans Pelicans|Pelicans|#0a2240|#b4975a
    DET|Detroit Pistons|Pistons|#1d428a|#c8102e
    SA|San Antonio Spurs|Spurs|#000000|#c4ced4
    DAL|Dallas Mavericks|Mavericks|#0064b1|#bbc4ca
    OKC|Oklahoma City Thunder|Thunder|#007ac1|#ef3b24
    PHI|Philadelphia 76ers|76ers|#1d428a|#e01234
    TOR|Toronto Raptors|Raptors|#d91244|#000000
    IND|Indiana Pacers|Pacers|#0c2340|#ffd520
    ORL|Orlando Magic|Magic|#0150b5|#9ca0a3
    UTAH|Utah Jazz|Jazz|#4e008e|#79a3dc
    POR|Portland Trail Blazers|Trail Blazers|#e03a3e|#000000
    MIN|Minnesota Timberwolves|Timberwolves|#266092|#79bc43
    MIL|Milwaukee Bucks|Bucks|#00471b|#eee1c6
    LAC|LA Clippers|Clippers|#12173f|#c8102e
    GS|Golden State Warriors|Warriors|#fdb927|#1d428a
    NY|New York Knicks|Knicks|#1d428a|#f58426
    MIA|Miami Heat|Heat|#98002e|#000000
    ATL|Atlanta Hawks|Hawks|#c8102e|#fdb927
    CHI|Chicago Bulls|Bulls|#ce1141|#000000
    DEN|Denver Nuggets|Nuggets|#0e2240|#fec524
    PHX|Phoenix Suns|Suns|#29127a|#e56020
    HOU|Houston Rockets|Rockets|#ce0e2d|#000000
    MEM|Memphis Grizzlies|Grizzlies|#5d76a9|#12173f
    CLE|Cleveland Cavaliers|Cavaliers|#860038|#bc945c
    WSH|Washington Wizards|Wizards|#e31837|#002b5c
    CHA|Charlotte Hornets|Hornets|#008ca8|#1d1060
  `),
  mlb: T(`
    ATH|Athletics|Athletics|#003831|#efb21e
    ATL|Atlanta Braves|Braves|#0c2340|#ba0c2f
    AZ|Arizona Diamondbacks|D-backs|#aa182c|#000000
    BAL|Baltimore Orioles|Orioles|#df4601|#000000
    BOS|Boston Red Sox|Red Sox|#0d2b56|#bd3039
    CHC|Chicago Cubs|Cubs|#0e3386|#cc3433
    CIN|Cincinnati Reds|Reds|#c6011f|#ffffff
    CLE|Cleveland Guardians|Guardians|#002b5c|#e31937
    COL|Colorado Rockies|Rockies|#33006f|#000000
    CWS|Chicago White Sox|White Sox|#000000|#c4ced4
    DET|Detroit Tigers|Tigers|#0a2240|#ff4713
    HOU|Houston Astros|Astros|#002d62|#eb6e1f
    KC|Kansas City Royals|Royals|#004687|#7ab2dd
    LAA|Los Angeles Angels|Angels|#ba0021|#c4ced4
    LAD|Los Angeles Dodgers|Dodgers|#005a9c|#ffffff
    MIA|Miami Marlins|Marlins|#00a3e0|#000000
    MIL|Milwaukee Brewers|Brewers|#13294b|#ffc72c
    MIN|Minnesota Twins|Twins|#031f40|#e20e32
    NYM|New York Mets|Mets|#002d72|#ff5910
    NYY|New York Yankees|Yankees|#132448|#c4ced4
    PHI|Philadelphia Phillies|Phillies|#e81828|#003278
    PIT|Pittsburgh Pirates|Pirates|#000000|#fdb827
    SD|San Diego Padres|Padres|#2f241d|#ffc425
    SEA|Seattle Mariners|Mariners|#005c5c|#0c2c56
    SF|San Francisco Giants|Giants|#000000|#fd5a1e
    STL|St. Louis Cardinals|Cardinals|#be0a14|#001541
    TB|Tampa Bay Rays|Rays|#092c5c|#8fbce6
    TEX|Texas Rangers|Rangers|#003278|#c0111f
    TOR|Toronto Blue Jays|Blue Jays|#134a8e|#6cace5
    WSH|Washington Nationals|Nationals|#ab0003|#11225b
  `),
  nhl: T(`
    ANA|Anaheim Ducks|Ducks|#f47a38|#b5985a
    BOS|Boston Bruins|Bruins|#ffb81c|#000000
    BUF|Buffalo Sabres|Sabres|#003087|#ffb81c
    CGY|Calgary Flames|Flames|#c8102e|#f1be48
    CAR|Carolina Hurricanes|Hurricanes|#cc0000|#000000
    CHI|Chicago Blackhawks|Blackhawks|#cf0a2c|#000000
    COL|Colorado Avalanche|Avalanche|#6f263d|#236192
    CBJ|Columbus Blue Jackets|Blue Jackets|#002654|#ce1126
    DAL|Dallas Stars|Stars|#006847|#8f8f8c
    DET|Detroit Red Wings|Red Wings|#ce1126|#ffffff
    EDM|Edmonton Oilers|Oilers|#041e42|#ff4c00
    FLA|Florida Panthers|Panthers|#c8102e|#041e42
    LAK|Los Angeles Kings|Kings|#111111|#a2aaad
    MIN|Minnesota Wild|Wild|#154734|#a6192e
    MTL|Montréal Canadiens|Canadiens|#af1e2d|#192168
    NSH|Nashville Predators|Predators|#ffb81c|#041e42
    NJD|New Jersey Devils|Devils|#ce1126|#000000
    NYI|New York Islanders|Islanders|#00539b|#f47d30
    NYR|New York Rangers|Rangers|#0038a8|#ce1126
    OTT|Ottawa Senators|Senators|#e31837|#000000
    PHI|Philadelphia Flyers|Flyers|#f74902|#000000
    PIT|Pittsburgh Penguins|Penguins|#ffb81c|#000000
    SJS|San Jose Sharks|Sharks|#006d75|#ea7200
    SEA|Seattle Kraken|Kraken|#001628|#355464
    STL|St. Louis Blues|Blues|#002f87|#fcb514
    TBL|Tampa Bay Lightning|Lightning|#cfcfcf|#002868
    TOR|Toronto Maple Leafs|Maple Leafs|#00205b|#003a79
    UTA|Utah Mammoth|Mammoth|#004d98|#000000
    VAN|Vancouver Canucks|Canucks|#00205b|#00843d
    VGK|Vegas Golden Knights|Golden Knights|#b4975a|#333f42
    WSH|Washington Capitals|Capitals|#041e42|#c8102e
    WPG|Winnipeg Jets|Jets|#041e42|#004c97
  `),
};
