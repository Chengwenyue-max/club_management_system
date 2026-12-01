/* 视觉检查：首页长图、项目/活动详情、登录页 */
const { chromium } = require('playwright-core');
const path = require('path');
const URL = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const OUT = path.join(__dirname, 'shots');

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL);
  await page.evaluate(() => { localStorage.clear(); window.DB.reset('star'); });
  await page.reload();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, 'check-login.png') });
  await page.fill('#login-user', '20210001');
  await page.fill('#login-pass', '123456');
  await page.evaluate(() => document.getElementById('login-ok').click());
  await page.waitForFunction(() => !document.getElementById('login-root').classList.contains('open'));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.App.go('dashboard'));
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, 'check-overview-full.png'), fullPage: true });
  await page.evaluate(() => window.App.goProject('p2'));
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, 'check-project.png'), fullPage: true });
  await page.evaluate(() => window.App.goEvent('e6'));
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, 'check-event.png'), fullPage: true });
  console.log('visual screenshots ready, errors=', errors.length);
  await browser.close();
})();
