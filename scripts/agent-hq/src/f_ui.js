/* ================= page UI + main loop ================= */
const stageEl=$('#stage');
const avatar=(a,sz)=>{
  const hat=({cap:a.fit==='ref'?'#0b0b0d':a.fit==='coverall'?'#4b5563':a.col,beanie:a.col,hardhat:'#facc15',police:'#22305a',fedora:'#6f5334',beret:'#b91c1c',flatcap:'#5b6472',visor:'#0b0b0d'})[a.hat]||a.hairC;
  const body=({suit:'#26262c',ref:'#f3f0e8',coverall:'#6b7585',guard:'#22305a',coat:'#9a7850'})[a.fit]||a.col;
  return `<svg viewBox="0 0 36 36" width="${sz||36}" height="${sz||36}" aria-hidden="true"><rect x="5" y="26" width="26" height="14" rx="5" fill="${body}"/><rect x="8" y="6" width="20" height="21" rx="6" fill="${a.skin}"/><path d="M8 14v-3a6 6 0 0 1 6-6h8a6 6 0 0 1 6 6v3z" fill="${hat}"/>${a.shades?'<rect x="10" y="16" width="16" height="4" rx="1.5" fill="#050506"/>':'<rect x="13" y="16" width="3" height="5" rx="1.2" fill="#16161a"/><rect x="20" y="16" width="3" height="5" rx="1.2" fill="#16161a"/>'}</svg>`;
};
const taskLine=a=>onBreak(a)?breakLine(a):a.state==='walk'||a.state==='report'?(a.why==='flag'?'Flag: '+a.task:'Last: '+a.task):a.state==='alarm'?'Flag: '+a.task:a.task||'';
/* inside the app the line under an agent's name is its real status, except while it is carrying something to the GM */
const liveLine=a=>onBreak(a)?breakLine(a):a.state==='alarm'||(a.why==='flag'&&(a.state==='report'||(a.state==='walk'&&a.dest==='gm')))?'Found a problem: '+a.task
  :a.state==='report'||(a.state==='walk'&&a.dest==='gm')?'Reporting to the GM: '+a.task:a.live.line;
const nowLine=a=>APP&&a.live?liveLine(a):onBreak(a)?breakLine(a):a.state==='alarm'||(a.why==='flag'&&(a.state==='report'||(a.state==='walk'&&a.dest==='gm')))?'Found a problem: '+a.task:a.state==='walk'||a.state==='report'?'Just finished: '+low(a.task):'Right now: '+low(a.task||'');

{const free=ROOMS.reduce((n,r)=>n+(r.open?0:r.desks.length-r.who.length),0),lots=ROOMS.filter(r=>r.open).length,g=$('#grow');if(g)g.textContent=`Room to grow: ${free} open desks in the offices and ${lots} open lots for new ones.`}
/* roster on the page */
const rosterEl=$('#roster');
const GROUPS=[[null,'Running the show'],['Speed','Speed'],['Data','Data'],['League','League'],['AI','On call: button only, never on a timer'],['Extra','Extras']];
const rcard=a=>`<button class="ag" data-id="${a.id}">${avatar(a)}<span class="top"><b>${esc(a.name)}</b><span class="chip"></span></span><span class="room">${esc(a.r.name)}${a.first?' <em class="first">build first</em>':''}</span><p class="task"></p><span class="bar"><i></i></span></button>`;
rosterEl.innerHTML=GROUPS.map(([g,t])=>`<h3 class="grp">${esc(t)}</h3>`+AG.filter(a=>(a.group||null)===g).map(rcard).join('')).join('');
const cards={};rosterEl.querySelectorAll('.ag').forEach(el=>cards[el.dataset.id]=el);

/* agent bar and info card inside the stadium view */
const strip=$('#strip'),cardEl=$('#card'),tickEl=$('#tick');
/* the name to show in tight spots: "The GM" stays, everyone else as named */
const short=a=>a.name;
strip.innerHTML=`<button class="all sel" data-id="">All</button><button class="all" data-id="field">Field</button>`+AG.map(a=>`<button data-id="${a.id}" aria-label="${esc(a.name)}">${avatar(a,30)}<span>${esc(short(a))}</span><i></i></button>`).join('');
const chips={};strip.querySelectorAll('button').forEach(b=>chips[b.dataset.id]=b);
strip.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;closePeople();if(b.dataset.id==='field'){if(V)V.pickRoom(V.fieldRoom)}else if(b.dataset.id)select(b.dataset.id,false,true);else if(V)V.overview();else{sel=null;syncUI()}});
/* order in the bar (and for the card's arrows): anyone with a problem first, then the roster order */
let stripOrder=AG.slice(),stripKey='';
const isHot=a=>status(a)[1]==='flag';
function orderStrip(){
  const hot=AG.filter(isHot),key=hot.map(a=>a.id).join();if(key===stripKey)return;stripKey=key;
  stripOrder=[...hot,...AG.filter(a=>!isHot(a))];
  const keep=strip.scrollLeft,after=chips.field;let prev=after;
  for(const a of stripOrder){const b=chips[a.id];b.classList.toggle('hot',isHot(a));if(prev.nextSibling!==b)prev.after(b);prev=b}
  strip.scrollLeft=keep;
}
const stepAg=(id,d)=>{const i=stripOrder.findIndex(a=>a.id===id),n=stripOrder.length;return stripOrder[((i<0?0:i)+d+n)%n].id};

/* ---- People: everyone in one list, problems first, then office by office, with a search box ---- */
const pplEl=$('#ppl'),pplL=$('#pplL'),pplQ=$('#pplQ'),pplB=$('#bPpl');
let pplRows={};
function pplRow(a){return`<button class="pr" data-ag="${a.id}">${avatar(a,34)}<b>${esc(a.name)}</b><span class="chip"></span><em></em></button>`}
function buildPeople(){
  const q=pplQ.value.trim().toLowerCase(),hit=a=>!q||(a.name+' '+a.r.name+' '+(a.task||'')+' '+(a.live&&a.live.what||'')).toLowerCase().includes(q);
  const hot=AG.filter(a=>isHot(a)&&hit(a)),parts=[];
  if(hot.length)parts.push(`<h4 class="bad">Needs you (${hot.length})</h4>`+hot.map(pplRow).join(''));
  for(const r of ROOMS){const who=r.who.filter(a=>!isHot(a)&&hit(a));if(!who.length)continue;
    parts.push(`<h4><span>${esc(r.name)}</span><button data-room="${r.id}">Go there</button></h4>`+who.map(pplRow).join(''))}
  pplL.innerHTML=parts.join('')||`<p class="none">Nobody matches “${esc(pplQ.value.trim())}”.</p>`;
  pplRows={};pplL.querySelectorAll('.pr').forEach(el=>{pplRows[el.dataset.ag]=el});pplL.dataset.k=stripKey;fillPeople();
}
function fillPeople(){
  if(pplEl.hidden)return;if(pplL.dataset.k!==stripKey){buildPeople();return}   // someone's problem started or cleared: regroup
  for(const id in pplRows){const a=byId[id],el=pplRows[id],[lab,cls]=status(a),ch=el.querySelector('.chip'),em=el.querySelector('em'),line=nowLine(a);
    if(ch.textContent!==lab){ch.textContent=lab;ch.className='chip '+cls}if(em.textContent!==line)em.textContent=line;el.classList.toggle('sel',sel===id)}
}
function openPeople(){if(!pplEl.hidden)return;pplEl.hidden=false;pplB.setAttribute('aria-expanded','true');pplQ.value='';buildPeople();pplL.scrollTop=0;
  if(sel&&pplRows[sel])pplRows[sel].scrollIntoView({block:'center'});if(!matchMedia('(pointer:coarse)').matches)pplQ.focus()}   // phones: no keyboard until they tap the box
function closePeople(){if(pplEl.hidden)return;pplEl.hidden=true;pplB.setAttribute('aria-expanded','false');pplQ.blur()}
pplB.addEventListener('click',()=>{pplEl.hidden?openPeople():closePeople()});
$('#pplX').addEventListener('click',closePeople);
pplQ.addEventListener('input',buildPeople);
pplQ.addEventListener('keydown',e=>{if(e.key==='Enter'){const f=pplL.querySelector('.pr');if(f)f.click()}});
pplL.addEventListener('click',e=>{
  const r=e.target.closest('[data-room]');if(r&&V){closePeople();V.pickRoom(RM[r.dataset.room]);return}
  const g=e.target.closest('[data-ag]');if(g){closePeople();select(g.dataset.ag,false,true)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pplEl.hidden){closePeople();e.stopImmediatePropagation()}},true);

cardEl.addEventListener('click',e=>{
  const nv=e.target.closest('[data-step]');if(nv&&sel){select(stepAg(sel,+nv.dataset.step),false,true);return}
  if(e.target.closest('.x')){if(V)V.overview();else{sel=null;syncUI()}return}
  const r=e.target.closest('[data-room]');if(r&&V){V.pickRoom(RM[r.dataset.room]);return}
  const g=e.target.closest('[data-ag]');if(g){select(g.dataset.ag,false,true);return}
  const go=e.target.closest('[data-go]');if(go){const l=cardLinks[+go.dataset.go];if(l)toApp({type:'hq:open',to:l.to,find:l.find||'',...(l.search?{search:l.search}:{})});return}
  const pl=e.target.closest('[data-plink]');if(pl){const p=LIVE&&LIVE.packs[+pl.dataset.plink];if(p&&p.link)toApp({type:'hq:open',to:p.link.to,find:p.link.find||'',...(p.link.search?{search:p.link.search}:{})});return}
  if(e.target.closest('[data-more]')){cardAll=!cardAll;cardEl.dataset.k='';renderCard();return}
  const ak=e.target.closest('[data-ack]');if(ak){ak.disabled=true;ak.textContent='Saving…';toApp({type:'hq:ack',key:ak.dataset.ack,on:ak.dataset.on==='1'});return}
  const fa=e.target.closest('[data-fxall]');if(fa){if(fixBusy)return;const can=(LIVE&&LIVE.fixes||[]).filter(f=>f.kind);const all=fixSel.size===can.length;fixSel=new Set(all?[]:can.map(f=>f.key));
    cardEl.querySelectorAll('[data-fx]').forEach(el=>{el.checked=fixSel.has(el.dataset.fx)});fa.textContent=all?'Tick all':'Untick all';const g=cardEl.querySelector('[data-fxgo]');if(g){g.textContent=fixGo();g.disabled=fixBusy||!fixSel.size}return}
  const fg=e.target.closest('[data-fxgo]');if(fg){if(fixBusy||!fixSel.size)return;fixBusy=true;fg.disabled=true;fg.textContent=fixGo();cardEl.querySelectorAll('[data-fx]').forEach(el=>{el.disabled=true});toApp({type:'hq:fix',keys:[...fixSel]});return}
  const rn=e.target.closest('[data-run]');if(rn){rn.disabled=true;rn.textContent='Starting…';toApp({type:'hq:run',job:rn.dataset.run});return}
  const pk=e.target.closest('[data-pack]');if(pk){const p=LIVE&&LIVE.packs[+pk.dataset.pack];if(!p)return;
    const done=ok=>{pk.textContent=ok?(p.verb?'Copied':'Copied. Paste it into a Claude chat'):'Couldn’t copy on this device'};
    try{navigator.clipboard.writeText(p.text).then(()=>done(true),()=>done(false))}catch(err){done(false)}}
});
cardEl.addEventListener('change',e=>{const c=e.target.closest('[data-fx]');if(!c)return;if(fixBusy){c.checked=fixSel.has(c.dataset.fx);return}if(c.checked)fixSel.add(c.dataset.fx);else fixSel.delete(c.dataset.fx);
  const can=(LIVE&&LIVE.fixes||[]).filter(f=>f.kind),fa=cardEl.querySelector('[data-fxall]');if(fa)fa.textContent=fixSel.size===can.length?'Untick all':'Tick all';
  const g=cardEl.querySelector('[data-fxgo]');if(g){g.textContent=fixGo();g.disabled=fixBusy||!fixSel.size}});
/* ---- inside the app: a card shows what the agent really did, and links to the screen that fixes it ---- */
let cardAll=false,cardLinks=[],toApp=()=>{};
const rel=(iso,fut)=>{
  const d=(Date.parse(iso)-nowMs())/1000*(fut?1:-1);if(!isFinite(d))return'';const s=Math.max(0,Math.round(d));
  if(fut&&s>72000)return new Date(iso).toLocaleString([], {weekday:'short',hour:'numeric',minute:'2-digit'});
  const w=s<60?s+'s':s<5400?Math.round(s/60)+' min':s<172800?Math.round(s/3600)+' h':Math.round(s/86400)+' d';
  return fut?'in '+w:w+' ago';
};
const tm=(iso,fut)=>iso?`<time data-t="${esc(iso)}"${fut?' data-f="1"':''}>${esc(rel(iso,fut))}</time>`:'';
const JOBW={failed:0,late:1,running:2,ok:3,waiting:4,norecord:5};
const jobLine=j=>{const nx=j.next?' · next '+tm(j.next,1):'';
  return j.state==='running'?'running now':j.state==='failed'?'failed '+tm(j.lastRun):j.state==='late'?'stopped · last ran '+tm(j.lastRun)
    :j.state==='waiting'?'no run recorded yet'+nx:j.state==='norecord'?'keeps no run record yet'+nx:'ran '+tm(j.lastRun)+nx};
/* ---- the GM's Assistant: what he would do about each open flag (state.fixes, built by the app), ticked by you, done on your tap ---- */
let fixSel=new Set(),fixBusy=false,fixRound=0;   // fixRound: the app's count of finished batches; busy until it goes up
const FIXVERB={rerun:'Run again',copies:'Clear and re-check',file:'File it'};
function fixGo(){const n=fixSel.size;return fixBusy?'Working on it…':n?`Do the ${n} I ticked`:'Tick the ones you want done'}
function assistantCard(a,X){
  const F=LIVE.fixes||[],can=F.filter(f=>f.kind),yours=F.filter(f=>!f.kind),who=f=>esc((byId[f.agent]||gm).name);
  for(const k of[...fixSel])if(!can.some(f=>f.key===k))fixSel.delete(k);   // what was fixed or cleared drops off the ticks
  cardLinks=[];
  const rc=can.map(f=>`<label class="fxr"><input type="checkbox" data-fx="${esc(f.key)}"${fixSel.has(f.key)?' checked':''}${fixBusy?' disabled':''}><span><b>${esc(f.title)}</b><em>${who(f)} · ${esc(FIXVERB[f.kind]||'')}</em><span>${esc(f.says)}</span></span></label>`).join('');
  const ry=yours.map(f=>{const li=f.link?cardLinks.push(f.link)-1:-1;return`<div class="fxy"><b>${esc(f.title)}</b><em>${who(f)}</em><span>${esc(f.says)}</span><span class="fa">${li>=0?`<button data-go="${li}">Open ${esc(f.link.label)}</button>`:''}<button data-ack="${esc(f.key)}" data-on="1">Mark handled</button></span></div>`}).join('');
  return`<div class="ch">${avatar(a,40)}<div class="who"><b>${esc(a.name)}</b><span class="wl"><button class="rm" data-room="${a.room}">${esc(a.r.name)}</button><span class="chip"></span></span></div>${X}</div>`
    +`<p class="role">${esc(a.live.what)}</p><p class="now"></p>`
    +(!F.length?`<p class="fxn">The GM’s inbox is empty. Nothing for me to do.</p>`:'')
    +(can.length?`<div class="fxh"><b>I can sort these out (${can.length})</b><button data-fxall="1">${fixSel.size===can.length?'Untick all':'Tick all'}</button></div><div class="fx">${rc}</div><button class="fxgo" data-fxgo="1"${fixBusy||!fixSel.size?' disabled':''}>${fixGo()}</button>`:'')
    +(yours.length?`<div class="fxh"><b>These need you (${yours.length})</b></div><div class="fx">${ry}</div>`:'');
}
function liveCard(a,X){
  if(a.id==='assistant')return assistantCard(a,X);
  const L=a.live,isGM=a===gm;
  const stats=L.stats.length?`<div class="kv">${L.stats.map(s=>`<span><b>${esc(s.value)}</b>${esc(s.label)}${s.at?' · '+tm(s.at):''}</span>`).join('')}</div>`:'';
  /* the GM holds everyone's flags; anyone else shows their own */
  const inbox=isGM?LIVE.flags.filter(f=>f.agent!=='gm').map(f=>[f.agent,f.title,f.body]):[];
  /* an open flag can be marked handled, and a stopped or failed job that is safe to repeat can be run again from here */
  const own=L.flags.map(f=>`<p><b>${esc(f.title)}</b>${esc(f.body)}<span class="fa">${f.run?`<button data-run="${esc(f.run)}">Run it now</button>`:''}<button data-ack="${esc(f.key)}" data-on="1">Mark handled</button></span></p>`).join('')
    +(L.handled||[]).map(f=>`<p class="hd"><b>Handled: ${esc(f.title)}</b><span class="fa"><button data-ack="${esc(f.key)}" data-on="0">Undo</button></span></p>`).join('');
  const fl=(inbox.length?`<div class="fl">${inbox.map(([id,ti,bo])=>`<button data-ag="${esc(id)}"><b>${esc(ti)}</b>${esc((byId[id]||gm).name)} · ${esc(bo)}</button>`).join('')}</div>`:'')+(own?`<div class="fl">${own}</div>`:'');
  /* Evidence packs: app errors go to Error Watcher and Bug Detective; a pack naming an agent goes to that agent (and Bug Detective) */
  const mine=LIVE.packs.map((p,i)=>[p,i]).filter(([p])=>p.agent?(p.agent===a.id||(a.id==='bug'&&!p.verb)):(a.id==='errors'||a.id==='bug')).slice(0,6);
  const packs=mine.length?`<div class="go">${mine.map(([p,i])=>`<button class="more" data-pack="${i}">${esc(p.verb||'Copy evidence')}: ${esc(p.title.slice(0,44))}</button>${p.link?`<button data-plink="${i}">Open ${esc(p.link.label)}</button>`:''}`).join('')}</div>`:'';
  const js=[...L.jobs].sort((x,y)=>JOBW[x.state]-JOBW[y.state]||String(x.next||'9').localeCompare(String(y.next||'9'))),show=cardAll?js:js.slice(0,4);
  const jobs=js.length?`<ul class="jobs">${show.map(j=>`<li class="s-${j.state}"><i></i><span>${esc(j.label)}</span><em>${jobLine(j)}</em>${j.error?`<span class="er">${esc(j.error)}</span>`:''}</li>`).join('')}</ul>`:'';
  cardLinks=[];for(const l of[...L.links,...L.flags.map(f=>f.link).filter(Boolean)])if(!cardLinks.some(k=>k.to===l.to&&(k.find||'')===(l.find||'')))cardLinks.push(l);
  const go=cardLinks.map((l,i)=>`<button data-go="${i}">Open ${esc(l.label)}</button>`).join('')+(js.length>4?`<button class="more" data-more="1">${cardAll?'Show fewer jobs':'All '+js.length+' jobs'}</button>`:'');
  const nFix=isGM?(LIVE.fixes||[]).filter(f=>f.kind).length:0;
  const hand=isGM&&(LIVE.fixes||[]).length?`<div class="go"><button data-ag="assistant">${nFix?`Hand it to my assistant: ${nFix} he can sort out`:'Ask my assistant what to do'}</button></div>`:'';
  return`<div class="ch">${avatar(a,40)}<div class="who"><b>${esc(a.name)}</b><span class="wl"><button class="rm" data-room="${a.room}">${esc(a.r.name)}</button><span class="chip"></span></span></div>${X}</div>`
    +`<p class="role">${esc(L.what)}</p><p class="now"></p>${hand}${stats}${fl}${packs}${jobs}${go?`<div class="go">${go}</div>`:''}`;
}
let relT=0;
function renderCard(){
  const rm=!sel&&V&&V.roomIn,X='<button class="x" aria-label="Back to the whole stadium">&times;</button>',NX='<button class="nv" data-step="-1" aria-label="Previous agent">&#8249;</button><button class="nv" data-step="1" aria-label="Next agent">&#8250;</button>'+X;
  if(!sel&&!rm){if(!cardEl.hidden){cardEl.hidden=true;cardEl.dataset.k=''}return}
  if(rm&&rm.field){if(cardEl.dataset.k!=='rfield'){cardEl.dataset.k='rfield';cardEl.hidden=false;cardEl.className='card';cardEl.innerHTML=`<div class="ch"><div class="who"><b>Practice field</b></div>${X}</div><p class="role">Two squads and their coaches run a practice that keeps changing: 7-on-7, stations, sprints, kickoffs and more.</p><p class="now"></p>`}
    cardEl.querySelector('.now').textContent='Right now: '+rm.now;return}
  if(rm){if(cardEl.dataset.k!=='r'+rm.id){cardEl.dataset.k='r'+rm.id;cardEl.hidden=false;cardEl.className='card';
    const free=rm.desks.length-rm.who.length,names=rm.who.map(a=>`<button class="rm" data-ag="${a.id}">${esc(a.name)}</button>`),who=names.length>2?names.slice(0,-1).join(', ')+' and '+names[names.length-1]:names.join(' and ');
    cardEl.innerHTML=`<div class="ch"><div class="who"><b>${esc(rm.name)}</b></div>${X}</div><p class="role">${rm.open?esc(rm.what):'Who sits here: '+who+(free>0?`. ${free} open ${free>1?'desks':'desk'} for new agents.`:'')}</p>`}return}
  const a=byId[sel],[lab,cls]=status(a);
  if(APP&&a.live){
    const k=a.id+'|'+LIVE.at+'|'+cardAll;if(cardEl.dataset.k!==k){const same=cardEl.dataset.a===a.id,top=cardEl.scrollTop;cardEl.dataset.k=k;cardEl.dataset.a=a.id;cardEl.hidden=false;cardEl.innerHTML=liveCard(a,NX);cardEl.scrollTop=same?top:0;relT=0}   // a refresh keeps your place in a long list
    const ch=cardEl.querySelector('.chip');ch.textContent=lab;ch.className='chip '+cls;cardEl.querySelector('.now').textContent=nowLine(a);cardEl.className='card'+(cls==='flag'?' isflag':'');
    if(++relT>=4){relT=0;cardEl.querySelectorAll('time[data-t]').forEach(el=>{const s=rel(el.dataset.t,el.dataset.f==='1');if(el.textContent!==s)el.textContent=s})}   // keep "12s ago" honest between refreshes
    return;
  }
  if(cardEl.dataset.k!==a.id){cardEl.dataset.k=a.id;cardEl.hidden=false;
    cardEl.innerHTML=`<div class="ch">${avatar(a,40)}<div class="who"><b>${esc(a.name)}</b><span class="wl"><button class="rm" data-room="${a.room}">${esc(a.r.name)}</button><span class="chip"></span></span></div>${NX}</div><p class="role">${esc(a.role)}</p><p class="now"></p><span class="bar"><i></i></span>`}
  const ch=cardEl.querySelector('.chip');ch.textContent=lab;ch.className='chip '+cls;cardEl.querySelector('.now').textContent=nowLine(a);
  cardEl.querySelector('.bar i').style.width=(a.state==='work'||a===gm?Math.min(100,a.prog*100):100)+'%';cardEl.className='card'+(cls==='flag'?' isflag':'');
}
function renderRoster(){
  let working=0;
  for(const a of AG){
    const[lab,cls]=status(a),el=cards[a.id];if(cls==='work')working++;
    const ch=el.querySelector('.chip');if(ch.textContent!==lab){ch.textContent=lab;ch.className='chip '+cls;chips[a.id].lastChild.style.background=STC[cls]}
    const tl=taskLine(a),te=el.querySelector('.task');if(te.textContent!==tl)te.textContent=tl;
    el.querySelector('.bar i').style.width=(a.state==='work'||a===gm?Math.min(100,a.prog*100):100)+'%';el.classList.toggle('isflag',cls==='flag');
  }
  orderStrip();fillPeople();
  if(APP){
    const t=LIVE&&LIVE.totals;$('#nWork').textContent=t?t.working:'–';$('#nDone').textContent=t?t.jobsOnTime+'/'+t.jobsTracked:'–';$('#nFlag').textContent=t?t.needs:'–';
    const st=$('#stale'),msg=STALE?(LIVE?'Can’t reach the server. Showing the last copy from '+rel(LIVE.at)+'.':'Can’t reach the server yet. Trying again.'):LIVE&&LIVE.gaps.length?'Couldn’t read: '+LIVE.gaps.join(', ')+'.':'';
    if(st.dataset.m!==msg){st.dataset.m=msg;st.hidden=!msg;st.firstChild.textContent=msg;measure()}
  }else{$('#nWork').textContent=working;$('#nDone').textContent=done;$('#nFlag').textContent=flags}
  renderCard();
}
function syncUI(){
  for(const k in cards)cards[k].classList.toggle('sel',k===sel);
  const cur=sel||(V&&V.roomIn?(V.roomIn.field?'field':'-'):'');
  for(const k in chips){const on=k===cur;chips[k].classList.toggle('sel',on);if(on&&k)strip.scrollTo({left:chips[k].offsetLeft-strip.clientWidth/2+22,behavior:REDUCED?'auto':'smooth'})}
  $('#bTour').setAttribute('aria-pressed',V&&V.tour?'true':'false');
  const low=!!(V&&V.low);$('#bLow').setAttribute('aria-pressed',low?'true':'false');$('#bLow').textContent=low?'Above':'Ground';
  renderCard();
}
function select(id,auto,keep){
  sel=!auto&&!keep&&sel===id?null:id;if(sel)byId[sel].wave=1.6;
  if(V){V.clearRoom();V.zoom=1;if(sel)V.faceCam(byId[sel]);if(!auto)V.tourOn=false}
  syncUI();
}
rosterEl.addEventListener('click',e=>{const b=e.target.closest('.ag');if(!b)return;select(b.dataset.id);
  if(sel&&V){const r=stageEl.getBoundingClientRect();if(r.bottom<120||r.top>innerHeight-120)stageEl.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'})}});
hooks.push((ty,a,msg)=>{if(ty==='log'){tickEl.textContent=msg;tickEl.parentNode.classList.toggle('flag',/flagged|failed|problem/.test(msg))}});

/* full screen: fills the page it lives in, and the whole display where the browser allows it.
   For the app version, put data-full="1" on <body> and it starts (and stays) full screen. */
let nativeFS=false;
function setFull(on){
  stageEl.classList.toggle('full',on);document.body.classList.toggle('lock',on);$('#bFull').textContent=on?'Exit':'Full';
  if(on){try{const p=stageEl.requestFullscreen&&stageEl.requestFullscreen();if(p&&p.catch)p.catch(()=>{})}catch(e){}}
  else if(document.fullscreenElement){try{document.exitFullscreen()}catch(e){}}
}
$('#bFull').onclick=()=>setFull(!stageEl.classList.contains('full'));
document.addEventListener('fullscreenchange',()=>{if(document.fullscreenElement===stageEl)nativeFS=true;else if(nativeFS){nativeFS=false;if(stageEl.classList.contains('full'))setFull(false)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&stageEl.classList.contains('full')&&!stageEl.classList.contains('embed'))setFull(false)});
if(document.body.dataset.full==='1'){stageEl.classList.add('full','embed');document.body.classList.add('lock')}

/* how much of the view the top controls and the bottom bar cover, so the camera frames around them */
function measure(){if(!V)return;const s=stageEl.getBoundingClientRect(),t=$('.top').getBoundingClientRect(),d=$('#dock').getBoundingClientRect();V.insets(Math.max(0,t.bottom-s.top),Math.max(0,s.bottom-d.top+4))}
if('ResizeObserver'in window){const ro=new ResizeObserver(measure);ro.observe($('#dock'));ro.observe($('.top'));ro.observe(stageEl)}

/* stars behind the stadium */
{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');for(let i=0;i<150;i++){const y=Math.random()*Math.random()*512;g.fillStyle=`rgba(255,${235+Math.random()*20|0},${200+Math.random()*55|0},${.25+Math.random()*.6})`;const s=Math.random()<.12?2:1;g.fillRect(Math.random()*512,y,s,s)}
  try{$('#stars').style.backgroundImage=`url(${c.toDataURL()})`;$('#stars').style.backgroundSize='512px 512px'}catch(e){}}

/* inside the app: everyone waits at the desk for real data, and the page talks to the screen that frames it.
   It hears "hq:state" (the latest real state, plus how much room the phone's notch and home bar need) and says
   "hq:ready" once, "hq:open" when a card's Open button is tapped, "hq:back" for the back arrow, "hq:ack" to mark a flag handled
   "hq:run" to run a job again, and "hq:fix" to hand the GM's Assistant the flags you ticked. The screen checks every one of them against the state it sent. Nothing else crosses. */
if(APP){
  $('#load').textContent='Opening the front office…';$('#nDone').nextSibling.textContent='jobs ok';
  for(const a of AG)if(a!==gm)liveDesk(a);gm.dur=12;gm.task='';
  const up=window.parent,ORI=window.origin;
  if(up&&up!==window&&ORI&&ORI!=='null'){
    toApp=m=>{try{up.postMessage(m,ORI)}catch(e){}};
    window.addEventListener('message',e=>{
      if(e.source!==up||e.origin!==ORI)return;const m=e.data;if(!m||m.type!=='hq:state')return;
      if(m.frame){const s=document.documentElement.style;s.setProperty('--st',(+m.frame.top||0)+'px');s.setProperty('--sb',(+m.frame.bottom||0)+'px')}
      STALE=!!m.stale;
      if(typeof m.note==='string'&&m.note){tickEl.textContent=m.note;tickEl.parentNode.classList.remove('flag')}   // what a tap just did ("Draft clock: ran")
      if(typeof m.fixRound==='number'&&m.fixRound!==fixRound){fixRound=m.fixRound;if(fixBusy){fixBusy=false;fixSel.clear();cardEl.dataset.k=''}}   // the batch is done: free the button
      if(m.state&&typeof m.state.at==='string'&&Array.isArray(m.state.agents)&&m.state.totals&&(!LIVE||m.state.at!==LIVE.at||m.fresh)){try{applyLive(m.state)}catch(err){console.error(err)}cardEl.dataset.k=''}
      renderRoster();measure();
    });
    $('#bBack').hidden=false;$('#bBack').onclick=()=>toApp({type:'hq:back'});
    toApp({type:'hq:ready',v:1});
  }
}
/* start everyone mid-shift */
if(!APP){
for(const a of AG)if(a!==gm){newTask(a);if(a.state==='work')a.prog=rnd(0,.8)}
gm.dur=12;gm.task=pick(gm.tasks);
[['stat','finished: comparing scores with ESPN','done'],['janitor','finished: backing up the database','done'],['speed','flagged: My Team week switch went 0.4s → 2.1s since Tuesday','flag'],['gm','asked Release Checker to double-check it','report']]
  .forEach(([id,m,k])=>{log(byId[id],k,m);if(k==='done')done++;if(k==='flag')flags++});
}
renderRoster();

let last=performance.now(),acc=0,simT=0,vis=true;
if('IntersectionObserver'in window)new IntersectionObserver(es=>{vis=es[0].isIntersecting}).observe(stageEl);
function tick(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;simT+=dt;
  update(dt);
  if(V&&vis){V.frame(dt,simT);V.quality(dt)}
  if((acc+=dt)>.25){acc=0;renderRoster()}
  requestAnimationFrame(tick);
}
function startView(){
  try{
    if(typeof THREE==='undefined')throw new Error('three.js did not load');
    V=makeView();measure();
    const h=new Date().getHours();if(h>=7&&h<18){V.night=0;$('#bSky').textContent='Night'}
    if(REDUCED||window.__TEST)V.snapCam();
  }catch(e){console.error(e);V=null;$('#load').textContent=APP?'The 3D view couldn’t start on this device. Tap an agent in the bar below to see what it is doing.':'The 3D view couldn’t start on this device. The roster and activity feed below still work.'}
  if(window.__TEST||window.__DBG)window.__hq={V,AG,byId,RM,select,update,measure,setFull,step(sec){const n=Math.round(sec*30);for(let i=0;i<n;i++)update(1/30);simT+=sec;renderRoster()},draw(dt){V.frame(dt==null?.016:dt,simT)},adv(sec,n){n=n||Math.round(sec*30);for(let i=0;i<n;i++){update(sec/n);simT+=sec/n;V.frame(sec/n,simT)}renderRoster()},get t(){return simT}};
}
const fl=document.fonts&&document.fonts.load?Promise.all([document.fonts.load('60px "Bebas Neue"'),document.fonts.load('600 20px Barlow')]):Promise.resolve();
Promise.race([fl,new Promise(r=>setTimeout(r,1800))]).then(startView,startView).then(()=>{if(!window.__TEST)requestAnimationFrame(t=>{last=t;tick(t)})});
}
</script>
</body>
</html>
