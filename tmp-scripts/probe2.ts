const UA = {"user-agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124 Safari/537.36","accept":"application/json"};
const rr = await fetch("https://api-web.nhle.com/v1/gamecenter/2025020001/right-rail", {headers: UA});
const j: any = await rr.json();
console.log("right-rail keys", Object.keys(j));
console.log("shotsByPeriod", JSON.stringify(j.shotsByPeriod)?.slice(0,200));
console.log("teamGameStats", JSON.stringify(j.teamGameStats)?.slice(0,200));
const nba = await fetch("https://cdn.nba.com/static/json/liveData/boxscore/boxscore_0042400405.json", {headers: UA});
console.log("nba", nba.status);
if (nba.ok) { const b: any = await nba.json(); const h = b.game.homeTeam; console.log(h.teamTricode, h.inBonus, h.timeoutsRemaining, JSON.stringify(h.periods), JSON.stringify(h.statistics?.foulsPersonal), h.players?.[0]?.name, JSON.stringify(h.players?.[0]?.statistics).slice(0,120)); }
