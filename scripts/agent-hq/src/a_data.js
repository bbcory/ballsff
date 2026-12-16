/* ================= data + simulation (no drawing here) ================= */
const $=s=>document.querySelector(s),PI=Math.PI;
const rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)];
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const REDUCED=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
/* APP = this page is running inside the BB Sports app. Real data then arrives from the screen that frames it (the bridge at the end of f_ui.js)
   and no sample activity is ever shown. LIVE is the latest state it was handed; STALE means the last refresh failed. */
const APP=document.body.dataset.app==='1';
let LIVE=null,STALE=false,liveT=0;

const FW=7.2,FL=15.2,FY=.1;
const TRX=5.6,TRZ=9.6;            // outer edge of the running track round the field
const RW=9.6,RD=7,PITCH=11.4;     // every lot on the campus is the same size, so a new office drops into any open one
const CX1=9,CZ1=16.2,ALLEY=2.8;   // the concourse reaches CX1 either side; the side offices run to CZ1; an alley then separates them from the end rows
const CX2=CX1+.2+RD,CZ2=CZ1+ALLEY; // outer edge of the side offices, and the line the end rows front onto
const PLX=17.8,PLZ=CZ2+RD+1.8,GY=-.7;   // half size of the slab the campus stands on, and the lawn level around it
const RX=7.45,RZ=15.6,RR=2.6;     // the loop people walk
const DZ=1.15;                    // desks stand in one row, this far toward the door from the middle of the room
/* twelve lots round the concourse: three on each side */
const LOT={n:i=>({cx:(i-1)*PITCH,cz:-(CZ2+RD/2),rot:0}),s:i=>({cx:(i-1)*PITCH,cz:CZ2+RD/2,rot:PI}),
           w:i=>({cx:-(CX1+.2+RD/2),cz:(i-1)*PITCH,rot:PI/2}),e:i=>({cx:CX1+.2+RD/2,cz:(i-1)*PITCH,rot:-PI/2})};
/* w0,d0,desks0 = the size and desk spots each room's furniture was laid out for; seats = where desks stand now (extra ones are open seats).
   To add an office: give an open lot an id, a name and seats. With no builder of its own it gets the standard fit-out. */
const ROOMS=[
 {id:'press',name:'Press Box',lot:'n0',w0:7.2,d0:5.6,desks0:[[-1.75,.55],[1.75,.55]],seats:[-1.55,1.55,-3.45,3.45],lamp:'#bcd2ff',acc:'#3b82f6'},
 {id:'gm',name:'GM Office',lot:'n1',w0:7.2,d0:5.6,desks0:[[0,.1]],desks:[[0,.2],[-2.75,.2]],lamp:'#ffd9a0',acc:'#d6b25e'},   // the second desk is the GM’s Assistant’s
 {id:'print',name:'Card Print Shop',lot:'n2',w0:7.2,d0:5.6,desks0:[[-1.75,.55]],seats:[-1.55,-3.45],lamp:'#fff0d8',acc:'#ec4899'},
 {id:'trainer',name:'Trainer’s Room',lot:'w0',w0:7.6,d0:5.2,desks0:[[-1.9,.5],[1.9,.5]],seats:[-1.55,1.55,-3.45,3.45],lamp:'#d6fff0',acc:'#2dd4bf'},
 {id:'cafe',name:'Coffee Corner',lot:'w1',open:true,lamp:'#ffd9a0',acc:'#d6b25e',what:'Open lot with room for a new office. Until then it’s where agents grab a coffee between tasks.'},
 {id:'comm',name:'Commish Office',lot:'w2',w0:7.6,d0:5.2,desks0:[[-1.9,.5],[1.9,.5]],seats:[-1.55,1.55,-3.45,3.45],lamp:'#ffe0aa',acc:'#f59e0b'},
 {id:'film',name:'Film Room',lot:'e0',w0:7.6,d0:5.2,desks0:[[-1.9,.5],[1.9,.5]],seats:[-1.55,1.55,-3.45,3.45],lamp:'#c8b6ff',acc:'#8b5cf6'},
 {id:'draft',name:'Draft Room',lot:'e1',w0:7.6,d0:5.2,desks0:[[-1.9,.5],[1.9,.5]],seats:[-1.55,1.55,-3.45,3.45],lamp:'#ffe7b0',acc:'#d6b25e'},
 {id:'ticket',name:'Ticket Office',lot:'e2',w0:7.6,d0:5.2,desks0:[[-1.9,.5]],seats:[-1.55,1.55,-3.45,3.45],lamp:'#ffe9c2',acc:'#22c55e'},
 {id:'equip',name:'Equipment Room',lot:'s0',w0:7.2,d0:5.6,desks0:[[-1.75,.55],[1.75,.55]],seats:[-1.55,1.55,-3.45,3.45],lamp:'#fff0d8',acc:'#f97316'},
 {id:'lock',name:'Locker Room',lot:'s1',w0:7.2,d0:5.6,desks0:[[-1.75,.55],[1.75,.55]],seats:[-1.55,1.55,-3.45,3.45],lamp:'#e6f0ff',acc:'#38bdf8'},
 {id:'sec',name:'Security',lot:'s2',w0:7.2,d0:5.6,desks0:[[-1.75,.55],[1.75,.55]],seats:[-1.55,1.55,3.45],lamp:'#ffc4bc',acc:'#ef4444'}
];
const RM={};
const toW=(r,lx,lz)=>({x:r.cx+lx*Math.cos(r.rot)+lz*Math.sin(r.rot),z:r.cz-lx*Math.sin(r.rot)+lz*Math.cos(r.rot)});
for(const r of ROOMS){RM[r.id]=r;r.who=[];Object.assign(r,LOT[r.lot[0]](+r.lot[1]));r.w=RW;r.d=RD;
  if(!r.desks)r.desks=(r.seats||[]).map(x=>[x,DZ]);
  r.inL=toW(r,-.45,RD/2-.7);r.outL=toW(r,-.45,RD/2+.6);     // lane for leaving (everyone keeps right)
  r.inE=toW(r,.45,RD/2-.7);r.outE=toW(r,.45,RD/2+.6);       // lane for coming in
  r.gate=toW(r,0,RD/2+.6);
  /* the corner offices open onto an alley, so their people walk along it to the concourse and back, keeping right */
  if(r.rot%PI===0&&Math.abs(r.cx)>1){const sx=Math.sign(r.cx),x=sx*(CX1-1),z=Math.sign(r.cz)*(CZ1+ALLEY/2);r.wayL={x,z:z-sx*.5};r.wayE={x,z:z+sx*.5}}}
/* where a spot in a room's old, smaller layout lands in the roomier one: walls move out, the desk row moves to DZ */
const FACE=v=>v/2-.26;
function zmap(r,z){const f0=FACE(r.d0),f1=FACE(r.d),a=r.desks0[0][1],b=r.desks[0][1],e0=f0-.45,e1=f1-.45;
  return z<=-e0?z-(f1-f0):z>=e0?z+(f1-f0):z<a?-e1+(z+e0)*(b+e1)/(a+e0):b+(z-a)*(e1-b)/(e0-a)}
function xmap(r,x){const f0=FACE(r.w0),f1=FACE(r.w);return Math.abs(x)>=f0-.45?x+Math.sign(x)*(f1-f0):x*(f1-.7)/(f0-.7)}
const SLOTX=[0,-1.2,1.2,-2.4,2.4];
{const g=RM.gm,z=zmap(g,1.6);g.slots=SLOTX.map(x=>toW(g,x,z));g.app=SLOTX.map(x=>toW(g,x,z+.75))}
const STC={work:'#2fe07f',rpt:'#ffc530',flag:'#ff3a2c','':'#9fb0c4'};

/* ai:true = runs only from a button, never on a timer.  first:true = build these first. */
const AG=[
 {id:'gm',name:'The GM',room:'gm',col:'#d6b25e',fit:'suit',hat:'none',hair:'slick',role:'Boss. Hands out work and reads every report.',
  tasks:['Planning today’s work','Sorting the to-do board','Checking who’s behind','Reviewing yesterday’s reports']},
 {id:'assistant',name:'GM’s Assistant',room:'gm',col:'#5ccb9b',fit:'vest',hat:'none',hair:'bun',glasses:true,role:'Goes through the GM’s open flags and says what he’d do about each one. You pick which ones; he only acts on your tap.',
  tasks:['Sorting the GM’s inbox','Lining up what he can fix','Filing news that needs nothing','Re-running a stopped job']},
 {id:'speed',name:'Speed Scout',room:'lock',col:'#22d3ee',first:true,group:'Speed',fit:'jersey',hat:'headband',hair:'short',role:'Reads the app’s speed timings and flags any screen that got slower this week.',
  tasks:['Timing the My Team screen','Timing the week switch','Comparing load times to last week','Timing pack opening'],
  flags:['My Team week switch went 0.4s → 2.1s since Tuesday','Standings screen is 3x slower than last week']},
 {id:'cache',name:'Cache Warmer',room:'equip',col:'#fb923c',group:'Speed',fit:'hoodie',hat:'beanie',hair:'short',role:'Before big moments (Sunday kickoff, the Tuesday rollover, draft nights) builds the screens everyone is about to open.',
  tasks:['Warming screens before Sunday kickoff','Warming screens after the Tuesday rollover','Prepping draft night screens','Refreshing saved standings']},
 {id:'errors',name:'Error Watcher',room:'sec',col:'#fb7185',first:true,group:'Speed',fit:'vest',hat:'hardhat',hair:'short',role:'Collects crashes and “Couldn’t load” errors from real phones, groups them by screen and shows the top 3.',
  tasks:['Grouping new crash reports','Counting “Couldn’t load” errors by screen','Updating the top 3 errors'],
  flags:['“Couldn’t load” spiking on the Trades screen','New crash on pack opening (iPhone)']},
 {id:'stat',name:'Stat Checker',room:'press',col:'#3b82f6',first:true,group:'Data',fit:'jersey',hat:'visor',hair:'short',glasses:1,role:'Every night compares last week’s scores with ESPN, team by team and then player by player, and hands out an evidence pack for any gap.',
  tasks:['Comparing team scores with ESPN','Comparing each starter with ESPN','Packing up the score gaps'],
  flags:['Week 14: a tight end is 2 points off ESPN']},
 {id:'race',name:'Race Auditor',room:'comm',col:'#fbbf24',group:'Data',fit:'vest',hat:'none',hair:'bun',glasses:1,role:'Re-adds the Race to the 1.01, projections and standings a second way and flags any difference.',
  tasks:['Re-adding the Race to the 1.01','Recomputing projections','Recomputing standings'],
  flags:['Standings don’t match the second count']},
 {id:'feed',name:'Feed Health',room:'press',col:'#7dd3fc',group:'Data',fit:'jersey',hat:'headset',hair:'long',role:'Watches the live score, injury and news feeds and alerts if one goes quiet during games.',
  tasks:['Watching the live score feed','Watching the injury feed','Checking news feed freshness'],
  flags:['Injury feed quiet for 20 minutes during games']},
 {id:'commish',name:'Commish Assistant',room:'comm',col:'#e5e7eb',group:'League',fit:'ref',hat:'cap',hair:'short',role:'Reminds about unset lineups, trades waiting on review and when settings like the trade deadline kick in.',
  tasks:['Finding lineups nobody set','Checking trades waiting on review','Checking when the trade deadline kicks in','Reminding about waivers']},
 {id:'release',name:'Release Checker',room:'trainer',col:'#4ade80',group:'League',fit:'jersey',hat:'cap',hair:'short',role:'After each push to main, reports whether the tests and type check passed and how big the launch code is.',
  tasks:['Reading the latest test run','Checking the type check','Measuring the launch code','Comparing with the last push'],
  flags:['Launch code grew 8% on the last push']},
 {id:'bug',name:'Bug Detective',room:'trainer',col:'#c084fc',ai:true,group:'AI',fit:'coat',hat:'fedora',hair:'short',role:'Builds a one-tap evidence pack for any error, ready to paste into a Claude chat. Runs only from a button.',
  tasks:['Building an evidence pack','Pulling the error, the screen and the device','Lining up the error with the last push']},
 {id:'injury',name:'Injury Desk',room:'film',col:'#e879f9',group:'Data',fit:'jersey',hat:'flatcap',hair:'short',glasses:1,role:'Pulls news and injury reports every minute, and on game days writes a ready post for each starter ruled out.',
  tasks:['Reading the injury report','Checking game-day inactives','Matching a headline to a player'],
  flags:['A news call has waited 30 minutes during games']},
 {id:'cards',name:'Card Desk',room:'print',col:'#f472b6',group:'Extra',fit:'apron',hat:'beret',hair:'long',role:'Settles finished games: card XP, Moment drops and pack numbers.',
  tasks:['Adding card XP from last night','Dropping tonight’s Moments','Counting packs opened today','Checking the set rotation']},
 {id:'content',name:'Content Studio',room:'film',col:'#a78bfa',group:'Extra',fit:'hoodie',hat:'phones',hair:'curly',role:'Makes Shorts and TikToks that show off the app.',
  tasks:['Writing a Short about big pack pulls','Cutting a 30 second app demo','Drafting TikTok captions','Picking this week’s best pulls']},
 {id:'feedback',name:'Feedback Desk',room:'ticket',col:'#facc15',group:'Extra',fit:'jersey',hat:'headset',hair:'pony',role:'Reads what users report and drafts a reply for each open request.',
  tasks:['Reading new user reports','Grouping complaints by feature','Drafting replies to users','Tagging bug reports']},
 {id:'janitor',name:'Data Janitor',room:'equip',col:'#94a3b8',group:'Extra',fit:'coverall',hat:'cap',hair:'short',role:'Backs up the database and clears out junk.',
  tasks:['Backing up the database','Clearing old test accounts','Removing orphaned cards','Compressing card images']},
 {id:'notes',name:'Patch Notes',room:'lock',col:'#2dd4bf',group:'Extra',fit:'jersey',hat:'none',hair:'bun',pencil:1,role:'Writes a What’s New draft every week from the newest features no note has covered.',
  tasks:['Writing patch notes','Updating the changelog','Summing up this week’s commits','Drafting the in-app news post']},
 {id:'sec',name:'Security',room:'sec',col:'#ef4444',group:'Extra',fit:'guard',hat:'police',hair:'short',shades:1,role:'Sweeps each night for new admin or creator grants and anyone hammering a rate limit.',
  tasks:['Checking new admin grants','Checking new creator grants','Counting rate-limit hits'],
  flags:['A new admin grant appeared overnight']},
 {id:'audit',name:'League Auditor',room:'comm',col:'#fde68a',group:'League',fit:'ref',hat:'visor',hair:'short',glasses:1,role:'Adds up every football league each night: no finished game missing a score, old weeks locked, no team booked twice, no player on two rosters.',
  tasks:['Adding up the standings','Checking every finished game has both scores','Checking old weeks are locked','Looking for players on two rosters'],
  flags:['A finished game is missing a team score']},
 {id:'economy',name:'Card Economist',room:'print',col:'#f9a8d4',group:'Extra',fit:'suit',hat:'none',hair:'bun',glasses:1,role:'Watches BB Points paid out, big single-account days, balances below zero, numbered cards past their print run and pulls against the shown odds.',
  tasks:['Totting up today’s BB Points','Checking numbered print runs','Comparing pulls with the shown odds','Looking for balances below zero'],
  flags:['BB Points payouts spiked overnight']},
 {id:'rankings',name:'Rankings Desk',room:'draft',col:'#fcd34d',group:'League',fit:'suit',hat:'none',hair:'slick',glasses:1,role:'Rebuilds the weekly, rest-of-season and dynasty boards every Tuesday and writes a ready post for each.',
  tasks:['Rebuilding the weekly board','Re-ranking rest of season','Updating dynasty superflex','Writing the rankings posts'],
  flags:['A board came back empty']},
 {id:'broker',name:'Trade Broker',room:'draft',col:'#86efac',group:'League',fit:'suit',hat:'none',hair:'short',role:'Scans your dynasty league for trades that fit both sides and fills each offer in on Trades.',
  tasks:['Reading every team’s window','Pricing picks and young players','Building offers that fit both sides'],
  flags:['A contender is thin at RB']},
 {id:'pickrace',name:'Pick Race Agent',room:'draft',col:'#c4b5fd',group:'League',fit:'vest',hat:'cap',hair:'short',role:'Tracks where your first-round pick projects in the race to the 1.01.',
  tasks:['Re-running the pick race','Checking who is around you','Updating the 1.01 odds'],
  flags:['Your projected pick slid two spots']},
 {id:'rookies',name:'Rookie Scout',room:'draft',col:'#fda4af',group:'League',fit:'hoodie',hat:'cap',hair:'curly',role:'Logs the latest college games of the top prospects and the board’s risers and fallers.',
  tasks:['Reading Saturday’s box scores','Checking board risers','Logging prospect games'],
  flags:['A top-10 prospect fell five spots']},
 {id:'playoffs',name:'Playoff Planner',room:'comm',col:'#fbbf24',group:'League',fit:'ref',hat:'cap',hair:'short',role:'Weeks 15 to 18: gets every league’s Playoff League started and checks it is ready.',
  tasks:['Checking which leagues started one','Counting who joined','Checking the playoff field'],
  flags:['A league hasn’t started its Playoff League']},
 {id:'activity',name:'Manager Watch',room:'lock',col:'#a5b4fc',group:'League',fit:'jersey',hat:'none',hair:'short',role:'Flags managers who have gone quiet, with a friendly check-in ready to send.',
  tasks:['Checking who set a lineup','Checking who made a move','Writing check-ins'],
  flags:['A manager hasn’t set a lineup in two weeks']},
 {id:'orphan',name:'Orphan Manager',room:'lock',col:'#cbd5e1',group:'League',fit:'coverall',hat:'cap',hair:'short',role:'Sets the best legal lineup for teams nobody manages before Sunday’s games.',
  tasks:['Finding teams with no manager','Benching players ruled out','Setting the best lineup'],
  flags:['An open team had an Out starter']},
 {id:'stream',name:'Stream Producer',room:'film',col:'#f0abfc',group:'Extra',fit:'hoodie',hat:'phones',hair:'long',role:'Builds the run sheet for your TikTok lives: tough calls, adds and trade questions with numbers.',
  tasks:['Finding the closest start/sit calls','Picking the waiver adds','Writing the run sheet'],
  flags:['No live slot planned this week']},
 {id:'posts',name:'Post Desk',room:'film',col:'#93c5fd',group:'Extra',fit:'vest',hat:'none',hair:'pony',role:'Skips posts whose time passed and lines up what’s waiting for your approval.',
  tasks:['Clearing old posts','Lining up today’s posts','Counting what needs approval'],
  flags:['Today’s posts are waiting for approval']},
 {id:'ratings',name:'Ratings Asker',room:'ticket',col:'#fde047',group:'Extra',fit:'jersey',hat:'visor',hair:'bun',role:'Asks happy members to rate the app at the right moment.',
  tasks:['Waiting for a good moment','Counting who was asked','Checking nobody is asked twice'],
  flags:['Nobody was asked this week']},
 {id:'welcome',name:'Welcome Agent',room:'ticket',col:'#6ee7b7',group:'Extra',fit:'jersey',hat:'cap',hair:'curly',role:'Makes sure new members join a league and open a pack, and tells you who stuck.',
  tasks:['Checking new sign-ups','Nudging new members','Counting who stuck'],
  flags:['Three new members haven’t joined a league']},
 {id:'recap',name:'Recap Writer',room:'ticket',col:'#fdba74',group:'Extra',fit:'coat',hat:'fedora',hair:'short',pencil:1,role:'Writes each league’s weekly recap from the app’s own numbers, ready to post.',
  tasks:['Reading last week’s scores','Picking the story of the week','Writing the recap'],
  flags:['A recap is ready to post']},
 {id:'projgrade',name:'Projection Grader',room:'press',col:'#60a5fa',group:'Data',fit:'jersey',hat:'visor',hair:'short',glasses:1,role:'Grades last week’s projections against what happened, next to Sleeper’s.',
  tasks:['Comparing projections with results','Grading by position','Checking against Sleeper'],
  flags:['RB projections missed by more than Sleeper’s']},
 {id:'depth',name:'Depth Chart Keeper',room:'press',col:'#5eead4',group:'Data',fit:'vest',hat:'headset',hair:'short',role:'Rebuilds every team’s depth chart from snaps and touches each week.',
  tasks:['Reading snap counts','Ordering each backfield','Flagging new starters'],
  flags:['A new RB1 in Pittsburgh']},
 {id:'balance',name:'Jump In Tester',room:'trainer',col:'#bef264',group:'Speed',fit:'jersey',hat:'headband',hair:'short',role:'After each push to main, plays a batch of bot Jump In downs and checks the numbers stay realistic.',
  tasks:['Playing bot games','Checking points per game','Checking sacks and picks'],
  flags:['Completion rate drifted high']}
];
const SKIN=['#f0c8a0','#c98d5e','#8a5a38','#e5b287','#f6d9bf','#a9713f','#6f4628'];
const HAIR=['#1b1411','#3a2416','#0d0d10','#6a4322','#c9a45c','#8f3d1f','#d8d8de'];
const byId={};
AG.forEach((a,i)=>{
  byId[a.id]=a;a.r=RM[a.room];a.i=i;a.di=a.r.who.length;a.r.who.push(a);
  const d=a.r.desks[a.di];a.desk=d;a.desk0=(a.r.desks0||a.r.desks)[a.di]||d;a.seat=toW(a.r,d[0],d[1]-.95);
  a.rowP=toW(a.r,d[0],d[1]-1.72);a.aisleL=toW(a.r,-.45,d[1]-1.72);a.aisleE=toW(a.r,.45,d[1]-1.72);   // stand up, step back behind the chairs, then along to the middle aisle
  a.lane=rnd(-.22,.22);a.spot=null;
  a.x=a.seat.x;a.z=a.seat.z;a.h=a.r.rot;a.skin=SKIN[(i*3+1)%SKIN.length];a.hairC=HAIR[(i*5+2)%HAIR.length];
  a.path=[];a.state='work';a.prog=0;a.flag=false;a.bub=null;a.bubT=0;a.cheer=0;a.spd=0;a.queue=[];a.why='';a.dest='';a.t=0;
  a.px=a.x;a.pz=a.z;a.v=0;a.ox=0;a.oz=0;a.sf=1;a.greet=0;a.greetCd=rnd(0,4);a.lookAt=null;a.pace=rnd(2.0,2.45);
  a.live=null;a.todo=[];a.fail=false;a.mark=false;a.idle=false;
});
const gm=AG[0];gm.skin='#e5b287';gm.hairC='#2a2a30';
let done=0,flags=0,sel=null;
const hooks=[];const emit=(type,a,msg)=>{for(const f of hooks)f(type,a,msg)};

/* points round a rounded rectangle, clockwise from the north-west, with the outward direction at each */
function rrPts(hx,hz,r,ds){
  const sx=hx-r,sz=hz-r,q=PI/2*r,L=[2*sx,q,2*sz,q,2*sx,q,2*sz,q],P=L.reduce((a,b)=>a+b),n=Math.round(P/ds),out=[];
  for(let i=0;i<n;i++){let u=i*P/n,k=0;while(u>L[k]){u-=L[k];k++}const a=u/L[k]*PI/2,s=Math.sin(a),c=Math.cos(a);let x,z,nx,nz;
    if(k===0){x=-sx+u;z=-hz;nx=0;nz=-1}else if(k===1){nx=s;nz=-c;x=sx+r*nx;z=-sz+r*nz}
    else if(k===2){x=hx;z=-sz+u;nx=1;nz=0}else if(k===3){nx=c;nz=s;x=sx+r*nx;z=sz+r*nz}
    else if(k===4){x=sx-u;z=hz;nx=0;nz=1}else if(k===5){nx=-s;nz=c;x=-sx+r*nx;z=sz+r*nz}
    else if(k===6){x=-hx;z=sz-u;nx=-1;nz=0}else{nx=-c;nz=-s;x=-sx+r*nx;z=-sz+r*nz}
    out.push({x,z,nx,nz})}
  return out;
}
/* ---- the walking loop round the concourse, sampled every half step ---- */
const RS=rrPts(RX,RZ,RR,.5);
function ringNear(p){let b=0,bd=1e9;for(let i=0;i<RS.length;i++){const d=(RS[i].x-p.x)**2+(RS[i].z-p.z)**2;if(d<bd){bd=d;b=i}}return b}
/* the shorter way round from A to B. Clockwise walkers take the inside lane, the others the outside, so everyone keeps right. */
function ringPath(A,B,a){
  const n=RS.length,ia=ringNear(A),ib=ringNear(B),fw=(ib-ia+n)%n,dir=fw<=n/2?1:-1,cnt=dir>0?fw:n-fw,off=(dir>0?-1:1)*.74+(a?a.lane:0),lead=Math.min(3,cnt>>1),out=[];
  for(let k=lead;k<=cnt-lead;k+=2){const s=RS[((ia+dir*k)%n+n)%n];out.push({x:s.x+s.nx*off,z:s.z+s.nz*off})}
  return out;
}
/* ---- places to take a break: the two open lots and the rail along the track ---- */
const SPOTS=[];
{const add=(r,lx,lz,fx,fz,kind)=>{const p=toW(r,lx,lz);SPOTS.push({x:p.x,z:p.z,h:r.rot+Math.atan2(fx,fz),kind,via:r.gate,r,who:null})};
  for(const[id,kind]of[['cafe','coffee'],['yard','snack']]){const r=RM[id];if(!r||!r.open)continue;   // a lot that has been built on is no longer a break spot
    add(r,-.8,-.15,0,-1,kind);add(r,.8,-.15,0,-1,kind);
    for(const tx of[-3,3]){add(r,tx-.74,1.25,1,0,kind);add(r,tx+.74,1.25,-1,0,kind)}}
  for(const s of[-1,1])for(const z of[-6.6,-4.6,-2.6,2.6,4.6,6.6])SPOTS.push({x:s*(TRX+.5),z,h:s>0?-PI/2:PI/2,kind:'watch',via:null,who:null})}
const BREAK={coffee:'grabbing a coffee',snack:'getting a bite at the food truck',watch:'watching practice'};
const onBreak=a=>a.state==='break'||(a.state==='walk'&&a.dest==='break'),breakLine=a=>(APP?'Nothing due: ':'On a break: ')+BREAK[a.spot?a.spot.kind:'coffee'];
const SLOTS=[null,null,null,null,null];

function newTask(a){
  if(APP){liveDesk(a);return}
  a.flag=false;a.state='work';a.prog=0;a.h=a.r.rot;
  if(a.queue.length){a.task=a.queue.shift();a.dur=rnd(6,9);return}
  if(a.ai){a.state='oncall';a.t=rnd(16,36);a.task='Waiting for someone to press Run';return}
  if(a.flags&&Math.random()<.13){a.flag=true;a.task=pick(a.flags);a.dur=rnd(3,5)}
  else{a.task=pick(a.tasks);a.dur=rnd(7,16)}
}
const leave=a=>[a.rowP,a.aisleL,a.r.inL,a.r.outL,...(a.r.wayL?[a.r.wayL]:[])];
function goGM(a,why){
  let s=SLOTS.findIndex(v=>!v);if(s<0)s=Math.floor(Math.random()*SLOTS.length);SLOTS[s]=a.id;a.slot=s;
  const g=RM.gm;
  a.path=[...leave(a),...ringPath(a.r.wayL||a.r.outL,g.outE,a),g.outE,g.inE,g.app[s],g.slots[s]];
  a.state='walk';a.dest='gm';a.why=why;a.spd=why==="flag"?3.8:a.pace;a.px=a.x;a.pz=a.z;
}
function goBreak(a){
  const free=SPOTS.filter(s=>!s.who);if(!free.length)return false;
  const s=pick(free);s.who=a.id;a.spot=s;
  a.path=[...leave(a),...ringPath(a.r.wayL||a.r.outL,s.via||s,a),...(s.via?[s.via]:[]),{x:s.x,z:s.z}];
  a.state='walk';a.dest='break';a.why='';a.spd=a.pace*.9;a.px=a.x;a.pz=a.z;return true;
}
function goHome(a){
  let pre;
  const home=a.r.wayE||a.r.outE;
  if(a.spot){const s=a.spot;s.who=null;a.spot=null;pre=[...(s.via?[s.via]:[]),...ringPath(s.via||s,home,a)]}
  else{if(SLOTS[a.slot]===a.id)SLOTS[a.slot]=null;const g=RM.gm;pre=[g.app[a.slot],g.inL,g.outL,...ringPath(g.outL,home,a)]}
  a.path=[...pre,...(a.r.wayE?[a.r.wayE]:[]),a.r.outE,a.r.inE,a.aisleE,a.rowP,a.seat];
  a.state='walk';a.dest='home';a.spd=a.pace;a.px=a.x;a.pz=a.z;
}
/* people on their feet steer round each other, queue behind slower walkers and say hi when they pass */
function steer(dt){
  const up=AG.filter(a=>a.state==='walk'||a.state==='report'||a.state==='alarm'||a.state==='break');
  for(const a of AG){
    if(a.greet>0)a.greet-=dt;if(a.greetCd>0)a.greetCd-=dt;
    if(a.state!=='walk'){a.ox*=Math.exp(-dt*6);a.oz*=Math.exp(-dt*6);continue}
    const fx=Math.sin(a.h),fz=Math.cos(a.h),rx=-fz,rz=fx,run=a.spd>3.2;let sf=1,push=0,look=null,ld=9;
    for(const b of up){
      if(b===a)continue;const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d>2.8||d<1e-4)continue;
      const ahead=dx*fx+dz*fz,lat=dx*rx+dz*rz,same=b.state==='walk'?Math.sin(b.h)*fx+Math.cos(b.h)*fz:0;
      if(d<1.3&&ahead>-.25){
        const w=(1.3-d)/1.3;let dir=Math.abs(lat)>.1?-Math.sign(lat):(b.state==='walk'&&same>.3?-1:1);
        if(Math.abs(lat)<=.1&&b.state==='walk'&&same<-.3)dir=1;   // head-on: both keep right
        push+=dir*w;
      }
      if(!run&&b.state==='walk'&&same>.3&&ahead>0&&ahead<1.25&&Math.abs(lat)<.42)sf=Math.min(sf,cl((ahead-.6)/.6,.12,1));
      if(b.state==='walk'&&same<-.2&&ahead>.2&&d<ld){ld=d;look=Math.atan2(-lat,ahead)}
    }
    a.sf=sf;a.lookAt=look;
    if(look!==null&&ld<1.9&&a.greetCd<=0){a.greetCd=rnd(5,10);if(Math.random()<.6)a.greet=.95}
    const k=Math.exp(-dt*(a.path.length?2.2:7));a.ox=a.ox*k+rx*push*dt*3.4;a.oz=a.oz*k+rz*push*dt*3.4;
    const m=Math.hypot(a.ox,a.oz);if(m>.85){a.ox*=.85/m;a.oz*=.85/m}
  }
}

const logEl=$('#log');
function log(a,kind,msg,at){
  const li=document.createElement('li'),t=(at?new Date(at):new Date()).toLocaleTimeString([], {hour:'numeric',minute:'2-digit',second:'2-digit'});
  li.innerHTML=`<time>${esc(t)}</time><span class="dot" style="background:${a.col}"></span><span class="${kind==='flag'?'flag':''}"><b>${esc(a.name)}</b> ${esc(msg)}</span>`;
  logEl.prepend(li);while(logEl.children.length>40)logEl.lastChild.remove();
  emit('log',a,a.name+' '+msg);
}
const low=s=>/^[A-Z]{2}/.test(s)?s:s.charAt(0).toLowerCase()+s.slice(1);   // keep "BB Points" and "ESPN" as written

/* ---------- live mode: every movement comes from something the app really did ---------- */
const seenFlags=new Map();let lastEv='';
const nowMs=()=>LIVE?Date.parse(LIVE.at)+(performance.now()-liveT):Date.now();
/* what an agent looks like at the desk, from the latest real state */
function liveDesk(a){
  const L=a.live;a.flag=false;a.prog=0;a.h=a.r.rot;a.why='';
  a.fail=!!L&&L.state==='failed';a.mark=!!L&&(L.state==='failed'||L.state==='flag');a.idle=!!L&&L.state==='idle';
  a.state=L&&L.state==='oncall'?'oncall':'work';a.task=L?L.line:'';
  if(a.idle&&!(a.t>0))a.t=rnd(14,40);
}
/* at the desk: carry out the next real thing (a new flag, a finished report), or wander off when nothing is due */
function liveTick(a,dt){
  const q=a.todo[0];
  if(q){
    if((q.wait-=dt)>0)return;a.todo.shift();a.task=q.text;
    if(q.why==='flag'){a.state='alarm';a.t=1.15;emit('flag',a)}
    else{a.bub='ok';a.bubT=1.5;a.cheer=.9;emit('done',a);if(SLOTS.some(v=>!v))goGM(a,'report')}
    return;
  }
  if(a.idle&&a.state==='work'&&(a.t-=dt)<=0&&!goBreak(a))a.t=rnd(10,20);
}
/* a new state from the app: remember it, and queue what changed since the last one */
function applyLive(S){
  const first=!LIVE,now=Date.parse(S.at);LIVE=S;liveT=performance.now();let wait=first?1.2:0;
  /* the feed: real finished runs and checks, in the order they happened */
  const fresh=S.events.filter(e=>e.at>lastEv).sort((x,y)=>x.at<y.at?-1:1);
  for(const e of fresh)log(byId[e.agent]||gm,/^failed/.test(e.text)?'flag':'done',e.text,e.at);
  if(S.events.length&&S.events[0].at>lastEv)lastEv=S.events[0].at;
  const open=new Set();
  for(const L of S.agents){
    const a=byId[L.id];if(!a)continue;const P=a.live;a.live=L;a.name=L.name;a.role=L.what;
    const sp=L.id==='speed'&&L.stats.find(s=>s.label==='Slowest, typical');if(L.id==='speed')a.clock=sp?sp.value.split(' ').pop():'';
    if(a===gm){if(!a.busy)a.task=L.line;continue}
    const news=[];   // new problems (a failed run is one too): the agent runs each to the GM; a failed run is already in the feed
    for(const f of L.flags){open.add(f.key);if(!seenFlags.has(f.key)){seenFlags.set(f.key,[a,f.title]);news.push(f.title);if(f.kind!=='failed')log(a,'flag','flagged: '+f.title)}}
    for(const text of news){if(a.todo.length<3)a.todo.unshift({why:'flag',text,wait});wait+=2.4}
    for(const j of L.jobs){
      const p=P&&P.jobs.find(x=>x.job===j.job),moved=j.lastRun&&(p?p.lastRun!==j.lastRun:now-Date.parse(j.lastRun)<90000);
      if(!moved||j.state!=='ok')continue;
      emit('beat',a);
      if(j.report&&a.todo.length<2)a.todo.push({why:'report',text:j.label,wait:first?rnd(2,9):0});
    }
    if(a.state==='work'||a.state==='oncall')liveDesk(a);
  }
  /* a problem that went away: drop it from the queue; someone already on the way to the GM delivers the all-clear instead */
  for(const[k,[a,title]]of seenFlags)if(!open.has(k)){
    seenFlags.delete(k);log(a,'done','is clear again (was: '+title+')');a.bub='ok';a.bubT=2;a.cheer=1;
    a.todo=a.todo.filter(q=>!(q.why==='flag'&&q.text===title));
    if(a.task===title){if(a.state==='alarm')liveDesk(a);else if(a.why==='flag'){a.why='report';a.task='This cleared up: '+title}}
  }
}

function update(dt){
  steer(dt);
  for(const a of AG){
    if(a.bubT>0)a.bubT-=dt;if(a.cheer>0)a.cheer-=dt;
    if(a===gm){
      a.prog+=dt/(a.dur||12);
      if(a.prog>=1){a.prog=0;a.dur=rnd(9,14);if(!a.busy&&!APP)a.task=pick(a.tasks)}
      if(a.busy&&(a.busyT-=dt)<=0){a.busy=false;a.look=null;if(APP)a.task=a.live?a.live.line:''}
      continue;
    }
    if(APP&&(a.state==='oncall'||a.state==='work'))liveTick(a,dt);
    else if(a.state==='oncall'){
      if((a.t-=dt)<=0){a.task=pick(a.tasks);a.state='work';a.prog=0;a.dur=rnd(8,13);log(a,'report','was started from its Run button');a.bub='go';a.bubT=1.3;emit('run',a)}
    }else if(a.state==='work'){
      a.prog+=dt/a.dur;
      if(a.prog>=1){
        if(a.flag){flags++;log(a,'flag','flagged: '+a.task);a.state='alarm';a.t=1.15;emit('flag',a)}
        else{done++;log(a,'done','finished: '+low(a.task));a.bub='ok';a.bubT=1.5;a.cheer=.9;emit('done',a);
          if((a.ai||Math.random()<.4)&&SLOTS.some(v=>!v))goGM(a,'report');else if(!(Math.random()<.25&&goBreak(a)))newTask(a)}
      }
    }else if(a.state==='alarm'){
      if((a.t-=dt)<=0)goGM(a,'flag');
    }else if(a.state==='walk'){
      /* a point runs along the path; the body eases after it, which rounds the corners */
      let want=a.spd*a.sf;
      if(a.path.length===1)want*=cl(Math.hypot(a.path[0].x-a.px,a.path[0].z-a.pz)*1.2,.4,1);
      if(!a.path.length)want=0;
      a.v+=cl(want-a.v,-10*dt,7*dt);
      let step=Math.max(a.v,a.path.length?.5:0)*dt;
      while(step>0&&a.path.length){
        const p=a.path[0],dx=p.x-a.px,dz=p.z-a.pz,dd=Math.hypot(dx,dz);
        if(dd<=step){a.px=p.x;a.pz=p.z;a.path.shift();step-=dd}else{a.px+=dx/dd*step;a.pz+=dz/dd*step;step=0}
      }
      const k=1-Math.exp(-dt*8.5),mx=(a.px+a.ox-a.x)*k,mz=(a.pz+a.oz-a.z)*k;
      if(Math.hypot(mx,mz)>dt*.25)a.h=Math.atan2(mx,mz);
      a.x+=mx;a.z+=mz;
      a.late=a.path.length?0:(a.late||0)+dt;
      if(!a.path.length&&(Math.hypot(a.px-a.x,a.pz-a.z)<.07||a.late>1.3)){
        a.v=0;a.ox=a.oz=0;if(a.dest!=='gm'){a.x=a.px;a.z=a.pz}
        if(a.dest==='gm'){
          a.state='report';a.t=rnd(2.2,3.4);a.h=Math.atan2(gm.x-a.x,gm.z-a.z);
          if(!APP)log(a,a.why==='flag'?'flag':'report',a.why==='flag'?'is telling the GM about a problem':'is reporting to the GM');
          gm.busy=true;gm.busyT=a.t;gm.look=a;gm.task='Reading the '+a.name+' report';
        }else if(a.dest==='break'){a.state='break';a.t=APP?rnd(18,34):rnd(7,12);a.h=a.spot.h}
        else newTask(a);
      }
    }else if(a.state==='break'){
      if(APP&&a.todo.length&&a.t>.6)a.t=.6;   // something real came up: back to the desk
      if((a.t-=dt)<=0)goHome(a);
    }else if(a.state==='report'){
      if((a.t-=dt)<=0){
        if(APP){}
        else if(a.why==='flag'){
          if(a.id==='release')log(gm,'report','sent the bug to the fix list');
          else{log(gm,'report','asked Release Checker to double-check it');byId.release.queue.push('Double-checking: '+a.task)}
        }else if(Math.random()<.35)log(gm,'report','gave '+a.name+' a new task');
        goHome(a);
      }
    }
  }
}
function status(a){
  if(APP){
    if(a===gm)return a.busy?['Reading a report','rpt']:LIVE&&LIVE.totals.needs?['Flags open','flag']:['Running the office','work'];
    if(a.state==='work'||a.state==='oncall'){const L=a.live;
      return!L?['Connecting','']:L.state==='failed'?['Job failed','flag']:L.state==='flag'?['Flag open','flag']:L.state==='oncall'?['On call','']:L.pending?['Not connected','']:L.state==='idle'?['Nothing due','']:['Working','work']}
  }
  if(a===gm)return a.busy?['Reading a report','rpt']:['Running the office','work'];
  if(a.state==='break'||(a.state==='walk'&&a.dest==='break'))return['On a break',''];
  if(a.state==='walk')return a.dest==='gm'?[a.why==='flag'?'Bringing a problem':'Heading to the GM',a.why==='flag'?'flag':'rpt']:['Heading back',''];
  if(a.state==='report')return[a.why==='flag'?'Reporting a problem':'Reporting',a.why==='flag'?'flag':'rpt'];
  if(a.state==='alarm')return['Found a problem','flag'];
  if(a.state==='oncall')return['On call',''];
  return['Working','work'];
}
const flagLive=()=>AG.some(a=>a.state==='alarm'||(a.why==='flag'&&(a.state==='report'||(a.state==='walk'&&a.dest==='gm'))));
