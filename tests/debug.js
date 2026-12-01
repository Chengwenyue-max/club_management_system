const { chromium } = require('playwright-core');
const path = require('path');
const URL = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage();
  p.on('pageerror', e => console.log('PAGEERROR:', e.stack));
  await p.goto(URL);
  await p.evaluate(() => { localStorage.clear(); window.DB.reset(); });
  for (const id of ['dashboard','members','repos','roles','achievements','events','projects','mentors','notifications','audit']) {
    console.log('--- nav', id);
    await p.evaluate(i => window.App.go(i), id);
    await p.waitForTimeout(100);
  }
  console.log('--- roles add form');
  await p.evaluate(() => window.App.go('roles'));
  await p.click('#p-add');
  await p.waitForTimeout(100);
  console.log('modal open?', await p.evaluate(() => document.getElementById('modal-root').classList.contains('open')));
  console.log('--- subs tab');
  await p.evaluate(() => window.App.go('notifications'));
  await p.evaluate(() => document.querySelector('[data-tab="subs"]').click());
  await p.waitForTimeout(100);
  console.log('sub cbs', await p.evaluate(() => document.querySelectorAll('[data-sub]').length));
  await b.close();
})();
