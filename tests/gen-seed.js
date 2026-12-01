const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');
const URL = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage();
  await p.goto(URL);
  await p.waitForTimeout(200);
  const out = await p.evaluate(() => {
    window.DB.reset('star');
    return { rev: 1, data: window.DB.data };
  });
  fs.writeFileSync(path.join(__dirname, '..', 'server', 'data', 'star.json'), JSON.stringify(out), 'utf8');
  await b.close();
  console.log('star.json 已生成', JSON.stringify(out).length);
})();
