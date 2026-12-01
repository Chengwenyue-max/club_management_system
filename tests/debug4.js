const { chromium } = require('playwright-core');
const path = require('path');
const URL = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage();
  p.on('pageerror', e => console.log('ERR:', e.message));
  await p.goto(URL);
  await p.evaluate(() => { localStorage.clear(); window.DB.reset(); });
  // replicate M2
  await p.evaluate(() => window.App.go('repos'));
  await p.evaluate(() => document.querySelector('#r-add').click());
  await p.fill('#c-name','smoke-repo'); await p.fill('#c-desc','desc'); await p.fill('#c-readme','readme');
  await p.evaluate(() => document.querySelector('#c-ok').click());
  await p.waitForTimeout(400);
  console.log('modal after create:', await p.evaluate(() => document.getElementById('modal-root').classList.contains('open')));
  await p.evaluate(() => { const r=document.getElementById('modal-root'); r.classList.remove('open'); r.innerHTML=''; });
  await p.evaluate(() => { const r=window.DB.data.repos.find(x=>x.name==='smoke-repo'); r.openStatus='pending'; window.DB.save(); window.App.refresh(); });
  await p.evaluate(() => window.App.go('repos'));
  console.log('review btn count:', await p.evaluate(() => document.querySelectorAll('[data-review]').length));
  await p.evaluate(() => document.querySelector('[data-review]').click());
  await p.fill('#rv-comment','ok');
  await p.evaluate(() => document.querySelector('#rv-ok').click());
  await p.waitForTimeout(200);
  console.log('modal after review:', await p.evaluate(() => document.getElementById('modal-root').classList.contains('open')));
  // now M3
  await p.evaluate(() => window.App.go('roles'));
  await p.waitForTimeout(200);
  console.log('p-add exists?', await p.evaluate(() => !!document.querySelector('#p-add')));
  console.log('modal before p-add:', await p.evaluate(() => document.getElementById('modal-root').classList.contains('open')));
  await p.evaluate(() => document.querySelector('#p-add').click());
  await p.waitForTimeout(150);
  console.log('modal after p-add:', await p.evaluate(() => document.getElementById('modal-root').classList.contains('open')));
  console.log('modal html head:', (await p.evaluate(() => document.getElementById('modal-root').innerText)).slice(0,120));
  await b.close();
})();
