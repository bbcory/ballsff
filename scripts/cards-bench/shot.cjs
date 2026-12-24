// node scripts/cards-bench/shot.cjs <out prefix> <pack|box> <set 0-5> <best>   (bench must be running on 5210; needs playwright)
const {chromium}=require('playwright');
(async()=>{const [,,out,kind='pack',set='0',best='gold']=process.argv;
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
p.on('console',m=>{if(m.type()!='debug')console.log('C',m.text().slice(0,300))});p.on('pageerror',e=>console.log('E',e.message.slice(0,500)));
await p.goto(`http://127.0.0.1:5210/?kind=${kind}&set=${set}&best=${best}`);
await p.waitForFunction('window.B',null,{timeout:90000});await p.waitForTimeout(2500);
const step=async(n,s)=>{await p.evaluate(s=>B.stage.debugStep(s),s);await p.screenshot({path:`${out}-${n}.png`,timeout:90000});};
await p.evaluate(()=>{B.stage.debugStep(0.01)});
if(kind=='box'){await step('1sealed',2);await p.evaluate(()=>B.box.tearWrap());await step('2wrap',.35);await step('2b',.6);await p.evaluate(()=>B.box.openLid());await step('3lid',.8);await step('4packs',2)}
else{await step('1drop',.75);await step('2pack',2);await p.evaluate(()=>B.pack.debugTear(.5));await step('3tear',.05);await p.evaluate(()=>B.pack.debugTear(1));await step('4open',.35);await step('5stack',2.2);
for(let i=0;i<3;i++){await p.evaluate(()=>B.pack.debugTap());await p.evaluate(()=>B.stage.debugStep(4));}
await step('6card',.1);await p.evaluate(()=>B.pack.debugTap());await step('7tell',1.4);await step('8land',1.4);await step('9hero',1.5);await p.evaluate(()=>B.pack.debugTap());await step('10spread',2.5)}
await b.close()})().catch(e=>{console.error(e);process.exit(1)});
