/**
 * Career · Basketball world — the college map: real schools by name and colors (no logos, no nicknames), in the
 * conferences they play in for 2026-27. One row a school: name, letters, color, second color, standing in the sport
 * (0 to 100, app-made, moves with results inside a career), state, rival's letters.
 */
export interface School {
  i: number;
  name: string;
  ab: string;
  c: string;
  c2: string;
  pr: number;
  st: string;
  conf: number;
  rival?: string;
}
export interface Conf { name: string; short: string; tier: 1 | 2 | 3 }

const RAW: [string, string, 1 | 2 | 3, string][] = [
  ["Atlantic Coast", "ACC", 1, `
Boston College|BC|98002e|bc9b6a|52|MA|CONN
California|CAL|003262|fdb515|53|CA|STAN
Clemson|CLEM|f56600|522d80|74|SC|SCAR
Duke|DUKE|003087|ffffff|98|NC|UNC
Florida State|FSU|782f40|ceb888|63|FL|FLA
Georgia Tech|GT|b3a369|003057|58|GA|UGA
Louisville|LOU|ad0000|000000|85|KY|UK
Miami|MIA|f47321|005030|72|FL|FSU
North Carolina|UNC|7bafd4|13294b|93|NC|DUKE
NC State|NCST|cc0000|000000|74|NC|UNC
Notre Dame|ND|0c2340|c99700|62|IN|PUR
Pittsburgh|PITT|003594|ffb81c|63|PA|WVU
SMU|SMU|0033a0|c8102e|69|TX|TCU
Stanford|STAN|8c1515|ffffff|59|CA|CAL
Syracuse|SYR|f76900|000e54|71|NY|GTWN
Virginia|UVA|232d4b|f84c1e|77|VA|VT
Virginia Tech|VT|630031|cf4420|64|VA|UVA
Wake Forest|WAKE|9e7e38|000000|66|NC|DUKE`],
  ["Big Ten", "Big Ten", 1, `
Illinois|ILL|e84a27|13294b|86|IL|MIZ
Indiana|IU|990000|eeedeb|79|IN|PUR
Iowa|IOWA|ffcd00|000000|73|IA|ISU
Maryland|MD|e03a3e|ffd520|74|MD|GTWN
Michigan|MICH|00274c|ffcb05|90|MI|MSU
Michigan State|MSU|18453b|ffffff|89|MI|MICH
Minnesota|MINN|7a0019|ffcc33|60|MN|WIS
Nebraska|NEB|e41c38|fdf2d9|70|NE|CREI
Northwestern|NW|4e2a84|ffffff|63|IL|ILL
Ohio State|OSU|bb0000|666666|75|OH|MICH
Oregon|ORE|154733|fee123|73|OR|ORST
Penn State|PSU|041e42|ffffff|59|PA|PITT
Purdue|PUR|cfb991|000000|91|IN|IU
Rutgers|RUTG|cc0033|5f6a72|59|NJ|HALL
UCLA|UCLA|2774ae|ffd100|86|CA|USC
USC|USC|990000|ffc72c|72|CA|UCLA
Washington|WASH|4b2e83|b7a57a|64|WA|WSU
Wisconsin|WIS|c5050c|ffffff|80|WI|MARQ`],
  ["Big 12", "Big 12", 1, `
Arizona|ARIZ|cc0033|003366|93|AZ|ASU
Arizona State|ASU|8c1d40|ffc627|65|AZ|ARIZ
Baylor|BAY|154734|ffb81c|82|TX|TTU
BYU|BYU|002e5d|ffffff|83|UT|UTAH
Cincinnati|CIN|e00122|000000|72|OH|XAV
Colorado|COLO|cfb87c|000000|65|CO|CSU
Houston|HOU|c8102e|ffffff|94|TX|TEX
Iowa State|ISU|c8102e|f1be48|88|IA|IOWA
Kansas|KU|0051ba|e8000d|94|KS|KSU
Kansas State|KSU|512888|ffffff|70|KS|KU
Oklahoma State|OKST|ff7300|000000|65|OK|OU
TCU|TCU|4d1979|a3a9ac|68|TX|SMU
Texas Tech|TTU|cc0000|000000|87|TX|TEX
UCF|UCF|ba9b37|000000|62|FL|USF
Utah|UTAH|cc0000|ffffff|61|UT|BYU
West Virginia|WVU|002855|eaaa00|69|WV|PITT`],
  ["Southeastern", "SEC", 1, `
Alabama|ALA|9e1b32|ffffff|89|AL|AUB
Arkansas|ARK|9d2235|ffffff|85|AR|MIZ
Auburn|AUB|0c2340|e87722|87|AL|ALA
Florida|FLA|0021a5|fa4616|92|FL|FSU
Georgia|UGA|ba0c2f|000000|69|GA|FLA
Kentucky|UK|0033a0|ffffff|93|KY|LOU
LSU|LSU|461d7c|fdd023|68|LA|MISS
Mississippi State|MSST|660000|ffffff|71|MS|MISS
Missouri|MIZ|f1b82d|000000|73|MO|ILL
Oklahoma|OU|841617|fdf9d8|68|OK|OKST
Ole Miss|MISS|14213d|ce1126|73|MS|MSST
South Carolina|SCAR|73000a|000000|61|SC|CLEM
Tennessee|TENN|ff8200|ffffff|90|TN|UK
Texas|TEX|bf5700|ffffff|78|TX|TA&M
Texas A&M|TA&M|500000|ffffff|76|TX|TEX
Vanderbilt|VAN|866d4b|000000|75|TN|TENN`],
  ["Big East", "Big East", 1, `
Butler|BUT|13294b|747678|66|IN|XAV
UConn|CONN|000e2f|e4002b|95|CT|HALL
Creighton|CREI|005ca9|ffffff|81|NE|NEB
DePaul|DEP|005eb8|e4002b|55|IL|MARQ
Georgetown|GTWN|041e42|8d817b|66|DC|SYR
Marquette|MARQ|003366|ffcc00|79|WI|WIS
Providence|PROV|000000|8a8d8f|69|RI|URI
St. John's|SJU|ba0c2f|ffffff|88|NY|HALL
Seton Hall|HALL|004488|a2aaad|65|NJ|RUTG
Villanova|VILL|00205b|13b5ea|80|PA|JOES
Xavier|XAV|0c2340|9ea2a2|72|OH|CIN`],
  ["Pac-12", "Pac-12", 2, `
Boise State|BSU|0033a0|d64309|69|ID|USU
Colorado State|CSU|1e4d2b|c8c372|66|CO|COLO
Fresno State|FRES|db0032|002e6d|48|CA|SDSU
Gonzaga|GONZ|041e42|c8102e|92|WA|SMC
Oregon State|ORST|dc4405|000000|52|OR|ORE
San Diego State|SDSU|a6192e|000000|79|CA|UNLV
Texas State|TXST|501214|ac9155|45|TX|UTSA
Utah State|USU|0f2439|97999b|73|UT|BSU
Washington State|WSU|981e32|5e6a71|55|WA|WASH`],
  ["Mountain West", "MWC", 2, `
Air Force|AFA|003087|8a8d8f|34|CO|CSU
Grand Canyon|GCU|522398|000000|63|AZ|ASU
Hawaii|HAW|024731|ffffff|49|HI|UCD
Nevada|NEV|003366|807f84|60|NV|UNLV
New Mexico|UNM|ba0c2f|63666a|70|NM|NMSU
San Jose State|SJSU|0055a2|e5a823|44|CA|FRES
UC Davis|UCD|022851|ffbf00|44|CA|HAW
UNLV|UNLV|cf0a2c|666666|60|NV|NEV
UTEP|UTEP|ff8200|041e42|48|TX|NMSU
Wyoming|WYO|492f24|ffc425|50|WY|CSU`],
  ["Atlantic 10", "A-10", 2, `
Davidson|DAV|d42121|000000|56|NC|RICH
Dayton|DAY|ce1141|004b8d|74|OH|XAV
Duquesne|DUQ|041e42|ba0c2f|53|PA|PITT
Fordham|FOR|860038|ffffff|46|NY|SJU
George Mason|GMU|006633|ffcc33|61|VA|VCU
George Washington|GW|033c5a|aa9868|55|DC|GMU
La Salle|LAS|00833e|ffcd00|46|PA|JOES
Loyola Chicago|LUC|582931|fdb913|62|IL|DEP
Rhode Island|URI|68abe8|041e42|53|RI|PROV
Richmond|RICH|000066|990000|54|VA|VCU
Saint Joseph's|JOES|9e1b32|6d6e70|59|PA|VILL
Saint Louis|SLU|003da5|c8c9c7|68|MO|DAY
St. Bonaventure|SBU|54261a|fdb726|54|NY|DUQ
VCU|VCU|000000|f8b800|72|VA|RICH`],
  ["American", "AAC", 2, `
Charlotte|CLT|046a38|b9975b|48|NC|ECU
East Carolina|ECU|592a8a|fdc82f|45|NC|CLT
Florida Atlantic|FAU|003366|cc0000|62|FL|USF
Memphis|MEM|003087|898d8d|82|TN|TENN
North Texas|UNT|00853e|000000|61|TX|SMU
Rice|RICE|00205b|c1c6c8|42|TX|HOU
South Florida|USF|006747|cfc493|62|FL|UCF
Temple|TEM|9d2235|ffffff|55|PA|VILL
Tulane|TULN|006747|418fde|52|LA|LSU
Tulsa|TLSA|002d72|c5b783|58|OK|OKST
UAB|UAB|1e6b52|f4c300|60|AL|MEM
UTSA|UTSA|0c2340|f15a22|41|TX|TXST
Wichita State|WICH|000000|ffcd00|62|KS|KSU`],
  ["West Coast", "WCC", 2, `
Denver|DEN|8b2332|8b6f4b|42|CO|COLO
Loyola Marymount|LMU|00447c|a90533|50|CA|PEPP
Pacific|PAC|f47920|000000|42|CA|USF2
Pepperdine|PEPP|00205c|ee7624|44|CA|LMU
Portland|PORT|582c83|ffffff|42|OR|ORE
Saint Mary's|SMC|d80024|06315b|78|CA|GONZ
San Diego|USD|003b70|75bee9|43|CA|SDSU
San Francisco|USF2|00543c|fdbb30|60|CA|SMC
Santa Clara|SCU|aa003d|b30838|66|CA|SMC
Seattle|SEA|aa0000|000000|50|WA|WASH`],
  ["Missouri Valley", "MVC", 2, `
Belmont|BEL|0c2340|c8102e|60|TN|MTSU
Bradley|BRAD|a50000|ffffff|60|IL|ILST
Drake|DRKE|004477|a6aaa9|66|IA|UNI
Evansville|EVAN|512a7e|ff5900|37|IN|INST
Illinois State|ILST|ce1126|f9dd16|56|IL|BRAD
Indiana State|INST|00669a|ffffff|50|IN|EVAN
Murray State|MUR|002144|ecac00|57|KY|WKU
Northern Iowa|UNI|4b116f|ffcc00|61|IA|DRKE
Southern Illinois|SIU|720000|ffffff|53|IL|MUR
UIC|UIC|001e62|d50032|50|IL|LUC
Valparaiso|VALP|613318|ffcc00|43|IN|EVAN`],
  ["Mid-American", "MAC", 3, `
Akron|AKR|041e42|a89968|60|OH|KENT
Ball State|BALL|ba0c2f|ffffff|41|IN|MIOH
Bowling Green|BGSU|fe5000|4f2c1d|42|OH|TOL
Buffalo|BUFF|005bbb|ffffff|43|NY|KENT
Central Michigan|CMU|6a0032|ffc82e|38|MI|WMU
Eastern Michigan|EMU|006633|ffffff|39|MI|CMU
Kent State|KENT|002664|eaab00|55|OH|AKR
Massachusetts|MASS|971b2f|b1b3b3|50|MA|URI
Miami (Ohio)|MIOH|b61e2e|000000|58|OH|OHIO
Ohio|OHIO|00694e|cda077|52|OH|MIOH
Toledo|TOL|15397f|ffda00|54|OH|BGSU
Western Michigan|WMU|6c4023|b5a167|37|MI|CMU`],
  ["Conference USA", "CUSA", 3, `
Delaware|DEL|00539f|ffd200|44|DE|MD
FIU|FIU|081e3f|b6862c|40|FL|FAU
Jacksonville State|JVST|cc0000|ffffff|48|AL|UAB
Kennesaw State|KENN|fdbb30|0b1315|46|GA|JVST
Liberty|LIB|002d62|c41230|61|VA|JMU
Middle Tennessee|MTSU|0066cc|ffffff|52|TN|BEL
Missouri State|MOST|5e0009|ffffff|46|MO|SLU
New Mexico State|NMSU|861f41|97999b|50|NM|UNM
Sam Houston|SHSU|fe5100|ffffff|48|TX|UNT
Western Kentucky|WKU|c60c30|1e1e1e|54|KY|MTSU`],
  ["Sun Belt", "Sun Belt", 3, `
App State|APP|222222|ffcc00|51|NC|WCU
Arkansas State|ARST|cc092f|000000|53|AR|LT
Coastal Carolina|CCU|006f71|a27752|41|SC|APP
Georgia Southern|GASO|041e42|87714d|41|GA|GAST
Georgia State|GAST|0039a6|cc0000|43|GA|GASO
James Madison|JMU|450084|b599ce|53|VA|ODU
Louisiana|ULL|ce181e|ffffff|42|LA|LT
Louisiana Tech|LT|002f8b|e31b23|49|LA|ULL
Marshall|MRSH|00b140|000000|48|WV|WVU
Old Dominion|ODU|003057|92c1e9|43|VA|JMU
South Alabama|USA|00205b|bf0d3e|50|AL|TROY
Southern Miss|USM|000000|ffab00|40|MS|USA
Troy|TROY|8a2432|b1b3b3|54|AL|USA`],
  ["Coastal", "CAA", 3, `
Campbell|CAMP|f58025|000000|42|NC|ELON
Charleston|COFC|73000a|b3a369|58|SC|UNCW
Drexel|DREX|07294d|ffc600|48|PA|TEM
Elon|ELON|73000a|b59a57|42|NC|HP
Hampton|HAMP|0067a5|ffffff|38|VA|HOW
Hofstra|HOF|003591|fdb913|54|NY|STON
Monmouth|MONM|041e42|e36f1e|46|NJ|RID
Northeastern|NE|cc0000|000000|46|MA|BC
Stony Brook|STON|990000|002244|42|NY|HOF
Towson|TOW|ffbb00|3c3c3c|54|MD|UMBC
UNC Wilmington|UNCW|006666|ffd600|58|NC|COFC
William & Mary|WM|115740|b9975b|46|VA|HAMP`],
  ["Southern", "SoCon", 3, `
Chattanooga|UTC|00386b|e0aa0f|56|TN|ETSU
ETSU|ETSU|041e42|ffc72c|56|TN|UTC
Furman|FUR|582c83|ffffff|57|SC|WOF
Mercer|MER|f76800|000000|42|GA|SAM
Samford|SAM|0c2340|c8102e|55|AL|UAB
Tennessee Tech|TNTC|4f2984|ffdd00|38|TN|ETSU
The Citadel|CIT|3975b7|1f3a60|27|SC|VMI
UNC Greensboro|UNCG|0f2044|ffb71b|51|NC|WCU
VMI|VMI|ae122a|ffd619|27|VA|CIT
Western Carolina|WCU|592c88|c1a875|39|NC|APP
Wofford|WOF|886e4c|000000|53|SC|FUR`],
  ["Ivy", "Ivy", 3, `
Brown|BRWN|4e3629|ed1c24|45|RI|YALE
Columbia|COLU|9bcbeb|ffffff|44|NY|COR
Cornell|COR|b31b1b|ffffff|52|NY|COLU
Dartmouth|DART|00693e|ffffff|42|NH|HARV
Harvard|HARV|a51c30|000000|49|MA|YALE
Penn|PENN|011f5b|990000|46|PA|PRIN
Princeton|PRIN|e77500|000000|57|NJ|PENN
Yale|YALE|00356b|ffffff|62|CT|HARV`],
  ["Metro Atlantic", "MAAC", 3, `
Canisius|CAN|0e2756|ffba00|33|NY|NIAG
Fairfield|FAIR|e0143e|ffffff|42|CT|SHU
Iona|IONA|6f2c3f|f2a900|54|NY|MAN
Manhattan|MAN|00703c|ffffff|41|NY|IONA
Marist|MRST|c8102e|ffffff|46|NY|SIE
Merrimack|MRMK|003768|f1c400|46|MA|NE
Mount St. Mary's|MSM|005596|84754e|41|MD|UMBC
Niagara|NIAG|582c83|ffffff|34|NY|CAN
Quinnipiac|QUIN|0a2240|ffb819|50|CT|SHU
Rider|RID|981e32|ffffff|35|NJ|MONM
Sacred Heart|SHU|ce1141|b1b3b3|40|CT|FAIR
Saint Peter's|SPC|004b8d|ffffff|46|NJ|HALL
Siena|SIE|006b54|fcc917|46|NY|MRST`],
  ["Horizon", "Horizon", 3, `
Cleveland State|CLEV|006747|ffffff|50|OH|YSU
Detroit Mercy|DET|a6093d|002d72|36|MI|OAK
Green Bay|GB|006f51|ffffff|37|WI|MILW
Milwaukee|MILW|000000|ffbd00|50|WI|GB
Northern Kentucky|NKU|000000|ffc82e|51|KY|WRST
Oakland|OAK|b59a57|000000|52|MI|DET
Purdue Fort Wayne|PFW|cfb991|000000|46|IN|ROB
Robert Morris|ROB|14234b|a6192e|49|PA|DUQ
Wright State|WRST|046a38|cba052|51|OH|DAY
Youngstown State|YSU|c8102e|000000|48|OH|CLEV`],
  ["Ohio Valley", "OVC", 3, `
Eastern Illinois|EIU|004b83|7c878e|35|IL|SIUE
Lindenwood|LIN|b5a36a|101820|36|MO|SEMO
Little Rock|UALR|6e2639|a7a9ac|43|AR|ARST
Morehead State|MORE|0136ac|ffbd00|46|KY|MUR
Southeast Missouri|SEMO|c8102e|000000|45|MO|SIUE
Southern Indiana|USI|cf102d|0b2341|36|IN|EVAN
SIU Edwardsville|SIUE|cc0000|000000|46|IL|SEMO
Tennessee State|TNST|00539f|ffffff|45|TN|TNTC
UT Martin|UTM|0b2341|ff6700|41|TN|MUR
Western Illinois|WIU|663399|ffcc00|30|IL|EIU`],
  ["Atlantic Sun", "ASUN", 3, `
Austin Peay|APSU|c41e3a|ffffff|42|TN|LIP
Bellarmine|BELL|c8102e|8a8d8f|35|KY|EKU
Central Arkansas|UCA|4f2d7f|818a8f|36|AR|UALR
Eastern Kentucky|EKU|861f41|4e272c|46|KY|MORE
Florida Gulf Coast|FGCU|002d72|007749|49|FL|JAX
Jacksonville|JAX|004e42|ffffff|40|FL|UNF
Lipscomb|LIP|331e54|f4aa00|53|TN|BEL
North Alabama|UNA|46166b|db9f11|45|AL|JVST
North Florida|UNF|00246b|d9d9d9|40|FL|JAX
Queens|QUEE|002d62|b3a369|42|NC|CLT
Stetson|STET|0a5640|ffffff|38|FL|UCF
West Georgia|WGA|0656a5|da2128|30|GA|KENN`],
  ["Big West", "Big West", 3, `
Cal Poly|CP|154734|bd8b13|42|CA|UCSB
Cal State Fullerton|CSUF|00274c|ff7900|37|CA|LBSU
Cal State Northridge|CSUN|d22030|000000|46|CA|CSUF
Long Beach State|LBSU|000000|ecaa00|43|CA|CSUF
UC Irvine|UCI|255799|fecc07|59|CA|UCSD
UC Riverside|UCR|2d6cc0|f1ab00|45|CA|UCI
UC San Diego|UCSD|182b49|ffcd00|58|CA|UCI
UC Santa Barbara|UCSB|004d9f|ffffff|52|CA|CP`],
  ["Summit", "Summit", 3, `
Kansas City|UMKC|0066cc|ffc72c|36|MO|WIU
North Dakota|UND|009a44|aeaeae|37|ND|NDSU
North Dakota State|NDSU|005643|ffc82e|50|ND|SDST
Omaha|OMA|000000|d71920|45|NE|CREI
Oral Roberts|ORU|0c2340|c6b784|43|OK|TLSA
South Dakota|SDAK|ad0000|ffffff|42|SD|SDST
South Dakota State|SDST|0033a0|ffd100|55|SD|NDSU
St. Thomas|STMN|510c76|97999b|50|MN|MINN`],
  ["Big Sky", "Big Sky", 3, `
Eastern Washington|EWU|a10022|000000|45|WA|IDHO
Idaho|IDHO|000000|f1b300|42|ID|IDST
Idaho State|IDST|ff671f|000000|42|ID|IDHO
Montana|MONT|660033|999999|51|MT|MTST
Montana State|MTST|003f7f|ffcf00|50|MT|MONT
Northern Arizona|NAU|003466|ffc72c|40|AZ|GCU
Northern Colorado|UNCO|013c65|f6b000|49|CO|DEN
Portland State|PRST|154734|ffffff|43|OR|PORT
Weber State|WEB|4b2682|a7a8aa|49|UT|USU`],
  ["Patriot", "Patriot", 3, `
American|AMER|c41130|003da5|45|DC|GW
Army|ARMY|000000|d4bf91|40|NY|NAVY
Boston University|BU|cc0000|ffffff|44|MA|NE
Bucknell|BUCK|e87722|003865|44|PA|LEH
Colgate|COLG|821019|ffffff|53|NY|COR
Holy Cross|HC|602d89|ffffff|37|MA|BU
Lafayette|LAF|98002e|910029|37|PA|LEH
Lehigh|LEH|653600|ffffff|43|PA|LAF
Loyola Maryland|LMD|00694e|b7c8c3|38|MD|TOW
Navy|NAVY|00205b|c5b783|46|MD|ARMY`],
  ["Southwestern Athletic", "SWAC", 3, `
Alabama A&M|AAMU|660000|ffffff|30|AL|ALST
Alabama State|ALST|000000|c99700|38|AL|AAMU
Alcorn State|ALCN|46166a|e9a713|31|MS|JKST
Bethune-Cookman|BCU|6f263d|f2a900|38|FL|FAMU
Florida A&M|FAMU|ee7624|146f3e|32|FL|BCU
Grambling|GRAM|000000|ecaa00|36|LA|SOU
Jackson State|JKST|002147|ffffff|38|MS|ALCN
Prairie View A&M|PV|582c83|ffb81c|33|TX|TXSO
Southern|SOU|69b3e7|ffc72c|40|LA|GRAM
Texas Southern|TXSO|860038|a2aaad|40|TX|PV`],
  ["Mid-Eastern Athletic", "MEAC", 3, `
Coppin State|COPP|004b98|ffb612|26|MD|MORG
Delaware State|DSU|ee3124|009ddc|30|DE|DEL
Howard|HOW|003a63|e51937|43|DC|HAMP
Maryland Eastern Shore|UMES|6f263d|8b8d8e|28|MD|COPP
Morgan State|MORG|1b4383|f47937|34|MD|COPP
Norfolk State|NORF|007a53|f3d03e|48|VA|HAMP
North Carolina Central|NCCU|8c2232|a2aaad|41|NC|SCST
South Carolina State|SCST|841a2b|1e4386|37|SC|NCCU`],
  ["Big South", "Big South", 3, `
Charleston Southern|CHSO|002855|a89968|31|SC|WIN
Gardner-Webb|GWEB|bf2e1a|000000|38|NC|UNCA
High Point|HP|330072|b2b4b2|59|NC|ELON
Longwood|LONG|041e42|9ea2a2|46|VA|RAD
Presbyterian|PRE|0060a9|b61f38|35|SC|WOF
Radford|RAD|c2011b|003c71|45|VA|LONG
UNC Asheville|UNCA|003da5|ffffff|46|NC|WCU
USC Upstate|UPST|00703c|000000|34|SC|WOF
Winthrop|WIN|872434|ffc72c|54|SC|COFC`],
  ["Southland", "Southland", 3, `
East Texas A&M|ETAM|00386c|ffc333|34|TX|SFA
Houston Christian|HCU|002366|f26a36|33|TX|UIW
Incarnate Word|UIW|cb333b|000000|37|TX|HCU
Lamar|LAM|cc2028|000000|43|TX|SHSU
McNeese|MCN|00529c|ffd204|65|LA|NICH
New Orleans|UNO|005ca6|a3a9ac|35|LA|TULN
Nicholls|NICH|ae132a|a2a4a3|45|LA|MCN
Northwestern State|NWST|492f91|f58426|37|LA|SELA
SE Louisiana|SELA|006341|eaab00|42|LA|NWST
Stephen F. Austin|SFA|5f259f|ffffff|48|TX|LAM
Texas A&M-Corpus Christi|AMCC|0067c5|007f3e|45|TX|UTRG
UT Rio Grande Valley|UTRG|f05023|646469|42|TX|AMCC`],
  ["Northeast", "NEC", 3, `
Central Connecticut|CCSU|1a4784|ffffff|45|CT|SHU
Chicago State|CHIS|006700|ffffff|26|IL|UIC
Fairleigh Dickinson|FDU|72293c|263f6a|38|NJ|WAG
Le Moyne|LEM|004f42|ffc600|33|NY|SYR
LIU|LIU|69b3e7|ffc72c|39|NY|WAG
New Haven|NHVN|041e42|fbc900|30|CT|CCSU
Saint Francis|SFU|990000|ffffff|33|PA|ROB
Stonehill|STO|2f2975|a2aaad|32|MA|MRMK
Wagner|WAG|00483a|ffffff|35|NY|LIU`],
  ["America East", "AmEast", 3, `
Albany|UALB|46166b|eeb211|40|NY|SIE
Binghamton|BING|005a43|ffffff|33|NY|UALB
Bryant|BRY|000000|946e24|48|RI|URI
Maine|ME|003263|b0d7ff|42|ME|UNH
New Hampshire|UNH|041e42|bbbcbc|32|NH|ME
NJIT|NJIT|d22630|071d49|29|NJ|RUTG
UMass Lowell|UML|0067b1|c8102e|44|MA|MASS
UMBC|UMBC|000000|fdb515|40|MD|TOW
Vermont|UVM|154734|ffd100|55|VT|UNH`],
];

export const CONFS: Conf[] = RAW.map(([name, short, tier]) => ({ name, short, tier }));
export const SCHOOLS: School[] = RAW.flatMap(([, , , rows], conf) =>
  rows.trim().split("\n").map((r) => {
    const [name, ab, c, c2, pr, st, rival] = r.split("|") as [string, string, string, string, string, string, string?];
    return { i: 0, name, ab, c: `#${c}`, c2: `#${c2}`, pr: Number(pr), st, conf, ...(rival ? { rival } : {}) };
  }),
).map((s, i) => ({ ...s, i }));
const BY_AB = new Map(SCHOOLS.map((s) => [s.ab, s]));
export const schoolAb = (ab: string) => BY_AB.get(ab);
export const inConf = (conf: number) => SCHOOLS.filter((s) => s.conf === conf);

/** Rough map position of each state, for how far a school is from home. */
const AT: Record<string, [number, number]> = { AL: [32.8, -86.8], AK: [61, -150], AR: [34.8, -92.4], AZ: [33.5, -112], CA: [35.5, -119], CO: [39.6, -105], CT: [41.6, -72.7], DC: [38.9, -77], DE: [39.5, -75.6], FL: [28.5, -82], GA: [33.3, -83.8], HI: [21.3, -157.9], IA: [42, -93.5], ID: [44, -115.5], IL: [40.5, -89], IN: [39.9, -86.2], KS: [38.8, -97], KY: [37.8, -85.3], LA: [30.8, -92], MA: [42.3, -71.8], MD: [39.1, -76.7], ME: [45, -69], MI: [43, -84.5], MN: [45.2, -93.8], MO: [38.5, -92.3], MS: [32.8, -89.7], MT: [46.6, -112], NC: [35.7, -79.5], ND: [47.2, -98.5], NE: [41, -97], NH: [43.3, -71.5], NJ: [40.3, -74.5], NM: [34.4, -106.3], NV: [37.5, -116], NY: [42.4, -75], OH: [40.2, -82.8], OK: [35.6, -97.2], OR: [44.6, -122.5], PA: [40.6, -77.5], RI: [41.7, -71.5], SC: [34, -81], SD: [44, -98.5], TN: [35.9, -86], TX: [31.3, -97.5], UT: [40.5, -111.7], VA: [37.5, -78.5], VT: [44.3, -72.7], WA: [47.4, -120.5], WI: [43.6, -89], WV: [38.6, -80.8], WY: [42.2, -106.5] };
const STATE: Record<string, string> = { alabama: "AL", alaska: "AK", arkansas: "AR", arizona: "AZ", california: "CA", colorado: "CO", connecticut: "CT", delaware: "DE", florida: "FL", georgia: "GA", hawaii: "HI", iowa: "IA", idaho: "ID", illinois: "IL", indiana: "IN", kansas: "KS", kentucky: "KY", louisiana: "LA", massachusetts: "MA", maryland: "MD", maine: "ME", michigan: "MI", minnesota: "MN", missouri: "MO", mississippi: "MS", montana: "MT", "north carolina": "NC", "north dakota": "ND", nebraska: "NE", "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM", nevada: "NV", "new york": "NY", ohio: "OH", oklahoma: "OK", oregon: "OR", pennsylvania: "PA", "rhode island": "RI", "south carolina": "SC", "south dakota": "SD", tennessee: "TN", texas: "TX", utah: "UT", virginia: "VA", vermont: "VT", washington: "WA", wisconsin: "WI", "west virginia": "WV", wyoming: "WY" };
/** The state in "Morristown, TN" or "Morristown, Tennessee", if there is one. */
export function stateOf(town: string): string | null {
  const last = town.split(",").pop()?.trim() ?? "";
  const ab = last.toUpperCase().replace(/\./g, "");
  return AT[ab] ? ab : (STATE[last.toLowerCase()] ?? null);
}
/** 1 = same state, falling to 0 across the country. No known home: the middle of the road for everyone. */
export function near(home: string | null, st: string): number {
  const a = home ? AT[home] : undefined;
  const b = AT[st];
  if (!a || !b) return 0.4;
  if (home === st) return 1;
  const mi = Math.hypot((a[0] - b[0]) * 69, (a[1] - b[1]) * 54);
  return Math.max(0, 0.85 - mi / 1500);
}
