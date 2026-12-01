const { chromium } = require('playwright-core');
const path = require('path');
const URL = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage();
  p.on('pageerror', e => console.log('PAGEERROR:', e.stack));
  await p.goto(URL);
  await p.evaluate(() => { localStorage.clear(); window.DB.reset(); window.App.go('notifications'); });
  console.log('before tabs:', await p.evaluate(() => [...document.querySelectorAll('[data-tab]')].map(x=>x.getAttribute('data-tab'))));
  await p.evaluate(() => document.querySelector('[data-tab="subs"]').click());
  await p.waitForTimeout(200);
  console.log('active tab:', await p.evaluate(() => document.querySelector('.tab.active')?.getAttribute('data-tab')));
  console.log('content head:', (await p.evaluate(() => document.getElementById('content').innerText)).slice(0,400));
  console.log('cb count:', await p.evaluate(() => document.querySelectorAll('[data-sub]').length));
  await b.close();
})();
