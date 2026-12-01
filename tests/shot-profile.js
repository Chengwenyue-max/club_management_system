const { chromium } = require('playwright-core');
const path = require('path');
const URL = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  await p.goto(URL);
  await p.evaluate(() => { localStorage.clear(); window.DB.reset(); window.App.goProfile('m2'); });
  await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(__dirname, 'shots', 'light-profile-full.png'), fullPage: true });
  await b.close();
})();
