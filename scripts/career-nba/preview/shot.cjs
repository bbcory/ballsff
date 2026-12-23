const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const [w, h] = (process.argv[3] || '844x390').split('x').map(Number);
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('console', m => { if (m.text().startsWith('ZZERR')) console.log(m.text()); });
  await p.goto(process.argv[2], { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(22000);
  await p.screenshot({ path: `shots/f-${w}-1.png` });
  await p.getByText('Sim the rest').click(); await p.waitForTimeout(2500); await p.screenshot({ path: `shots/f-${w}-2.png` });
  await p.getByText('Continue').click(); await p.waitForTimeout(800); console.log((await p.locator('#result').innerText()).replace(/\s+/g,' ').slice(0, 900));
  await b.close();
})();
