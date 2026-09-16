const ids = ["2024030411", "2025020001"];
for (const id of ids) {
  for (const ep of ["boxscore", "landing"]) {
    const r = await fetch(`https://api-web.nhle.com/v1/gamecenter/${id}/${ep}`);
    if (!r.ok) { console.log(id, ep, r.status); continue; }
    const j: any = await r.json();
    if (ep === "boxscore") {
      const g = j.playerByGameStats?.homeTeam?.goalies?.slice(-1)[0];
      console.log(id, "box", j.gameState, "goalie:", g?.name?.default, g?.saveShotsAgainst, g?.savePctg, "situation:", JSON.stringify(j.situation)?.slice(0,200));
    } else {
      console.log(id, "landing shots:", JSON.stringify(j.summary?.shotsByPeriod)?.slice(0,160), "pen:", JSON.stringify(j.summary?.penalties?.slice(-1))?.slice(0,260));
    }
  }
}
const nba = await fetch("https://cdn.nba.com/static/json/liveData/boxscore/boxscore_0042400405.json");
console.log("nba", nba.status);
