// One dunk or lay-up as the real app draws it: bun scripts/gameday/onemove.ts d_clutch [arcade 1|0]. Every finish is made that one,
// the computers play each other, and the first two are laid out frame by frame (the ball's gap to the nearest palm under each).
import { mkdirSync, writeFileSync } from "node:fs";
import { browser, OUT, sleep } from "./drive";
const [id = "d_clutch", arc = "1"] = process.argv.slice(2);
process.argv[3] = arc;
const { start, press, scene } = await import("./modes");
const b = await browser();
try {
  const g = await b.page(id);
  await start(g);
  await g.go("/rebuild?at=gameday&sport=nba", 600);
  await press(g, "Tip off");
  if (await scene(g, "nba")) {
    await sleep(6000);
    await g.eval(`(async()=>{const F=await import('/src/components/rebuild/nba/gameday/finishes.ts');for(const l of [F.DUNKS,F.LAYUPS])for(const r of l)r.w=()=>r.id===${JSON.stringify(id)}?50:0;
      __sim.human=[false,false];for(const e of __sim.ents)Object.assign(e.pl.a,{ins:97,ath:97});
      const C=__court.constructor.prototype,f=C.frame;const W=230,H=300,N=12;const c=document.createElement('canvas');c.width=W*N;c.height=H*2;const x=c.getContext('2d');let row=-1,last=-1,on=-1,rows=0;window.__sheet=null;window.__gaps=[];
      C.frame=function(s,...a){const r=f.call(this,s,...a);const i=this.rigs.findIndex((g,k)=>g.ath?.playing===${JSON.stringify(id)}&&s.ents[k].shot);
        if(i<0){if(on>=0){on=-1;if(rows===1)__sheet??=c.toDataURL('image/jpeg',.85)}return r}
        const e=s.ents[i],t=Math.round(e.shot.t);if(on<0&&rows<2){on=i;row=rows++;last=-9}
        if(on===i&&t-last>=3&&rows<=2){const n=Math.floor(t/3);if(n<N){const cv=this.renderer.domElement,k=cv.width/cv.clientWidth,h=this.headOf(e);if(h){last=t;const V=this.tmp.constructor,rig=this.rigs[i];const p=[0,1].map(q=>rig.ath.palm(q,new V()).distanceTo(this.ball.position)*12-4.7);const gap=Math.min(...p).toFixed(0);__gaps.push([row,t,+gap,s.ball.state]);
          x.drawImage(cv,(h[0]-55)*k,(h[1]-35)*k,110*k,143*k,n*W,row*H,W,H);x.fillStyle='#fff';x.font='16px sans-serif';x.fillText('t'+t+'  '+gap+' in '+s.ball.state,n*W+6,row*H+18)}}}
        return r}})()`);
    await g.eval("window.__fast=1");
    await g.until("window.__sheet", 70000, 500);
    mkdirSync(OUT, { recursive: true });
    const d = await g.eval<string | null>("window.__sheet");
    console.log(id, "arcade", arc, d ? "" : "never seen twice", JSON.stringify(await g.eval("__gaps")), g.problems().filter((q) => !q.startsWith("warning")));
    if (d) writeFileSync(`${OUT}/one-${id}-${arc}.jpg`, Buffer.from(d.split(",")[1]!, "base64"));
  }
} finally {
  await b.close();
}
