import puppeteer from 'puppeteer-core';
const [,, ...routes] = process.argv;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage();
const errs = [];
p.on('pageerror', e => errs.push(e.message));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
for (const r of routes) {
  const [route, w = 1400, h = 900] = r.split('@')[0] ? [r.split('@')[0], ...(r.split('@')[1] || '').split('x').filter(Boolean).map(Number)] : [r];
  await p.setViewport({ width: w, height: h });
  await p.goto('http://localhost:8765/' + route, { waitUntil: 'load', timeout: 60000 });
  await new Promise(r => setTimeout(r, +process.env.WAIT || 6000));
  const name = route.replace(/[^a-z0-9]+/gi, '_') + `_${w}.jpg`;
  await p.screenshot({ path: 'shots/' + name, type: 'jpeg', quality: 70 });
  console.log('shot', name);
}
console.log('errors:', errs.length ? errs : 'none');
await b.close();
