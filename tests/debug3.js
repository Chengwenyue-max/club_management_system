const { chromium } = require('playwright-core');
const path = require('path');
const URL = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage();
  p.on('pageerror', e => console.log('PAGEERROR:', e.stack));
  await p.goto(URL);
  await p.evaluate(() => { localStorage.clear(); window.DB.reset(); window.DB.data.currentUser='m8'; window.App.go('audit'); });
  console.log('has data.export?', await p.evaluate(() => window.DB.has('data.export')));
  await p.evaluate(() => document.querySelector('[data-tab="export"]').click());
  await p.waitForTimeout(100);
  console.log('active', await p.evaluate(() => document.querySelector('.tab.active')?.getAttribute('data-tab')));
  console.log('btn', await p.evaluate(() => { const b=document.querySelector('[data-export="achievements"]'); return b?{disabled:b.disabled,text:b.textContent}:null; }));
  await b.close();
})();
