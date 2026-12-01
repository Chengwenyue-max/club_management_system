/* 浏览器端多人共享验证：两个浏览器上下文登录同一社团，数据互通且实时同步 */
const { spawn } = require('child_process');
const { chromium } = require('playwright-core');
const path = require('path');

const PORT = 3213;
const BASE = 'http://127.0.0.1:' + PORT;
(async () => {
  const results = [];
  const check = (n, ok, d) => results.push(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? '  ' + d : ''}`);
  const child = spawn(process.execPath, [path.resolve(__dirname, '..', 'server', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' }, stdio: 'ignore'
  });
  let browser;
  try {
    for (let i = 0; i < 40; i++) {
      try { const r = await fetch(BASE + '/api/ping'); if (r.ok) break; } catch (e) {}
      await new Promise(r => setTimeout(r, 100));
    }
    browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const a = await ctxA.newPage();
    const b = await ctxB.newPage();
    const errors = [];
    a.on('pageerror', e => errors.push(e.message));
    b.on('pageerror', e => errors.push(e.message));

    async function login(page, user) {
      await page.goto(BASE);
      await page.waitForSelector('#login-root.open');
      await page.selectOption('#login-society', 'green');
      await page.fill('#login-user', user);
      await page.fill('#login-pass', '123456');
      await page.evaluate(() => document.getElementById('login-ok').click());
      await page.waitForFunction(() => !document.getElementById('login-root').classList.contains('open'), null, { timeout: 8000 });
      await page.waitForTimeout(300);
    }

    await login(a, '20210001');
    const mode = await a.textContent('#mode-badge');
    check('远程共享模式标识', mode.includes('共享数据'), mode);
    const cnt = await a.evaluate(() => window.DB.data.members.length);
    check('服务端种子数据完整', cnt === 13, cnt + ' 位成员');

    await a.evaluate(() => window.App.go('chat'));
    await a.fill('#ch-input', '来自电脑A的消息');
    await a.evaluate(() => document.getElementById('ch-send').click());
    await a.waitForTimeout(900);

    await login(b, '20210002');
    await b.evaluate(() => window.App.go('chat'));
    await b.waitForTimeout(300);
    const seen = await b.evaluate(() => window.DB.data.chats.all.some(m => m.text === '来自电脑A的消息'));
    check('另一台电脑看到A的消息', seen);

    await b.fill('#ch-input', '来自电脑B的消息');
    await b.evaluate(() => document.getElementById('ch-send').click());
    await b.waitForTimeout(1200);
    const synced = await a.evaluate(() => window.DB.data.chats.all.some(m => m.text === '来自电脑B的消息'));
    check('A 端实时收到 B 的消息', synced);

    const persisted = await b.evaluate(() => window.DB.data.chats.all.length);
    check('消息持久化', persisted >= 2, persisted + ' 条');
    check('无页面错误', errors.length === 0, errors.slice(0, 2).join(' | '));

    await page_shot(a, 'remote-shared.png');
    async function page_shot(p, name) {
      try { await p.screenshot({ path: path.join(__dirname, 'shots', name) }); } catch (e) {}
    }
  } catch (e) {
    results.push('FAIL  测试异常  ' + e.message);
  } finally {
    if (browser) await browser.close();
    child.kill('SIGTERM');
  }
  const failed = results.filter(r => r.startsWith('FAIL')).length;
  console.log('\n===== 浏览器多人共享测试 =====');
  results.forEach(r => console.log(r));
  console.log(`\n合计 ${results.length} 项，失败 ${failed} 项`);
  process.exit(failed ? 1 : 0);
})();
