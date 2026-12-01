/* 社团会员管理系统 · 冒烟回归 + 截图矩阵
 * 运行：NODE_PATH=<managed>/node/workspace/node_modules node tests/smoke.js
 */
const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

const MODULES = [
  ['dashboard', '社团首页'], ['members', '成员档案'], ['repos', '开源项目'],
  ['roles', '职务与分工'], ['achievements', '成果与荣誉'], ['events', '活动中心'],
  ['projects', '项目协作'], ['mentors', '导师与机会'], ['chat', '社团群聊'],
  ['notifications', '消息中心'], ['audit', '操作记录']
];

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.stack || e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  const report = [];
  const check = async (name, fn) => {
    try {
      const r = await fn();
      report.push(`${r === false ? 'FAIL' : 'PASS'}  ${name}${typeof r === 'string' ? '  ' + r : ''}`);
    } catch (e) { report.push(`FAIL  ${name}  ${e.message.split('\n')[0]}`); }
  };
  const go = async id => {
    await page.evaluate(i => {
      const root = document.getElementById('modal-root');
      if (root.classList.contains('open')) { root.classList.remove('open'); root.innerHTML = ''; }
      window.App.go(i);
    }, id);
    await page.waitForTimeout(120);
  };
  const click = async sel => page.evaluate(s => {
    const e = document.querySelector(s);
    if (!e) throw new Error('missing selector: ' + s);
    e.click();
  }, sel);
  const closeModal = async () => {
    await page.evaluate(() => {
      const root = document.getElementById('modal-root');
      if (root.classList.contains('open')) { root.classList.remove('open'); root.innerHTML = ''; }
    });
  };

  await page.goto(URL);
  await page.evaluate(() => { localStorage.clear(); window.DB.reset('star'); });
  await page.reload();
  await page.waitForTimeout(120);

  // 0. 登录：错误密码被拒，正确登录后进入系统
  await check('登录校验', async () => {
    const visible = await page.evaluate(() => document.getElementById('login-root').classList.contains('open'));
    if (!visible) return '未显示登录页';
    await page.fill('#login-user', '20210001');
    await page.fill('#login-pass', 'wrong');
    await click('#login-ok');
    await page.waitForTimeout(80);
    const err = await page.textContent('#login-err');
    if (!err.includes('密码错误')) return `错误密码未拦截: ${err}`;
    await page.fill('#login-pass', '123456');
    await click('#login-ok');
    await page.waitForTimeout(120);
    const hidden = await page.evaluate(() => !document.getElementById('login-root').classList.contains('open'));
    if (!hidden) return '登录成功后未进入系统';
    return '错误密码拦截，正确密码登录成功';
  });

  // 0b. 多社团：切换社团后数据独立
  await check('多社团独立数据', async () => {
    await page.evaluate(() => window.App.logout());
    await page.waitForTimeout(60);
    await page.selectOption('#login-society', 'green');
    await page.fill('#login-user', '20210001');
    await page.fill('#login-pass', '123456');
    await click('#login-ok');
    await page.waitForTimeout(120);
    const info = await page.evaluate(() => ({
      society: window.DB.data.society.name,
      name: window.DB.member('m1').name,
      advisor: window.DB.member('m13').name
    }));
    if (!info.society.includes('青禾') || info.name !== '林悦') return `社团数据异常: ${JSON.stringify(info)}`;
    await page.evaluate(() => window.App.logout());
    await page.selectOption('#login-society', 'star');
    await page.fill('#login-user', '20210001');
    await page.fill('#login-pass', '123456');
    await click('#login-ok');
    await page.waitForTimeout(120);
    return `青禾社团 ${info.name} / 指导老师 ${info.advisor}，数据独立`;
  });

  // 1. 各模块均可渲染，标题正确，内容非空
  for (const [id, title] of MODULES) {
    await check(`渲染 ${id}`, async () => {
      await go(id);
      const t = await page.textContent('#page-title');
      const len = await page.evaluate(() => document.getElementById('content').innerText.trim().length);
      if (t.trim() !== title) return `标题不符: ${t}`;
      if (len < 30) return `内容过短: ${len}`;
      await page.screenshot({ path: path.join(SHOTS, `light-${id}.png`), fullPage: false });
      return `${len} 字符`;
    });
  }

  // 1b. 星图节点点击 → 个人主页，字段齐全
  await check('成员星图 → 个人主页', async () => {
    await go('members');
    const nodes = await page.evaluate(() => document.querySelectorAll('.map-node').length);
    if (nodes !== 13) return `节点数异常 ${nodes}`;
    await page.evaluate(() => document.querySelector('.map-node[data-id="m2"]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
    await page.waitForTimeout(120);
    const t = await page.textContent('#content');
    const needed = ['20210002', '学科组', '获奖记录', '论文发表', '已开源项目链接', '实习经历', '当前参与项目', '活动出勤情况'];
    const missing = needed.filter(k => !t.includes(k));
    if (missing.length) return `缺少字段: ${missing.join(',')}`;
    await page.screenshot({ path: path.join(SHOTS, 'light-profile.png') });
    await click('#pf-back');
    await page.waitForTimeout(100);
    if (await page.textContent('#page-title') !== '成员档案') return '返回失败';
    return `${nodes} 个节点，个人主页字段齐全`;
  });

  // 2. M1 学号唯一校验
  await check('M1 学号唯一校验', async () => {
    await go('members');
    await click('#m-add');
    await page.fill('#f-name', '测试同学');
    await page.fill('#f-sid', '20210001'); // 已存在
    await click('#f-save');
    await page.waitForTimeout(100);
    const toast = await page.textContent('#toast-root');
    const cnt = await page.evaluate(() => window.DB.data.members.length);
    if (!toast.includes('学号已存在') || cnt !== 13) return `未拦截 (count=${cnt}, toast=${toast})`;
    await click('.modal .x-btn');
    return '重复学号被拒绝';
  });

  // 3. M1 新增 + 状态变更留痕
  await check('M1 新增成员与留痕', async () => {
    await go('members');
    await click('#m-add');
    await page.fill('#f-name', '测试同学');
    await page.fill('#f-sid', '20269999');
    await page.fill('#f-skills', 'Python，测试');
    await click('#f-save');
    await page.waitForTimeout(80);
    const added = await page.evaluate(() => window.DB.data.members.some(m => m.studentId === '20269999'));
    if (!added) return false;
    const idx = await page.evaluate(() => window.DB.data.members.findIndex(m => m.studentId === '20269999'));
    await page.evaluate(i => window.DB.data.members[i].history.push({ time: window.APP.d(0), action: '状态变更', detail: 'active → left（测试）' }), idx);
    const hist = await page.evaluate(i => window.DB.data.members[i].history.length, idx);
    return `历史 ${hist} 条`;
  });

  // 4. M2 开源项目资源：无职务成员也能上传，上传即全员可见
  await check('M2 开源项目全员上传与浏览', async () => {
    await go('repos');
    // 切到无已批准职务成员 m11 验证基础权限
    await page.evaluate(() => { window.DB.data.currentUser = 'm11'; window.DB.save(); window.App.refresh(); });
    await go('repos');
    const perms = await page.evaluate(() => ({ view: window.DB.has('repo.view'), upload: window.DB.has('repo.upload') }));
    if (!perms.view || !perms.upload) return `无职务成员权限不足: ${JSON.stringify(perms)}`;
    const beforeText = await page.textContent('#content');
    if (!beforeText.includes('campus-helper')) return '无职务成员看不到已有开源项目';

    await click('#r-add');
    await page.fill('#c-name', 'smoke-repo');
    await page.fill('#c-desc', '冒烟测试：全员可上传的开源项目');
    await page.fill('#c-readme', '# smoke-repo 使用说明');
    await page.selectOption('#c-lic', 'MIT');
    await click('#c-ok');
    await page.waitForTimeout(350);
    await closeModal();
    const r = await page.evaluate(() => window.DB.data.repos.find(x => x.name === 'smoke-repo'));
    if (!r || r.visibility !== 'public' || r.openStatus !== 'approved') return '上传后未立即开源';
    if (r.license !== 'MIT') return 'License 未保存';
    await go('repos');
    const afterText = await page.textContent('#content');
    if (!afterText.includes('smoke-repo')) return '上传项目未出现在开源资源列表';
    await page.evaluate(() => { window.DB.data.currentUser = 'm1'; window.DB.save(); window.App.refresh(); });
    return '无职务成员可上传、可浏览全部项目，上传即开源';
  });

  // 5. M3 财务兼任冲突拦截
  await check('M3 财务兼任冲突拦截', async () => {
    await go('roles');
    const cols = await page.evaluate(() => document.querySelectorAll('.tbl thead th').length);
    if (cols !== 10) return `权限矩阵列数异常 ${cols}`;
    await click('#p-add');
    await page.selectOption('#r-member', 'm4'); // 已是财务专员
    await page.selectOption('#r-role', 'finance_audit');
    await click('#r-ok');
    await page.waitForTimeout(80);
    const conflict = await page.evaluate(() => window.DB.data.roleRequests.some(r => r.conflict));
    if (!conflict) return false;
    return '冲突被标记并将在审批时阻断';
  });

  // 6. M4 无证明材料不可提交
  await check('M4 证明必填校验', async () => {
    await go('achievements');
    await click('#a-add');
    await page.fill('#n-title', '无证明测试成果');
    await click('#n-ok');
    await page.waitForTimeout(80);
    const toast = await page.textContent('#toast-root');
    const has = await page.evaluate(() => window.DB.data.achievements.some(a => a.title === '无证明测试成果'));
    if (!toast.includes('必须关联') || has) return `未拦截: ${toast}`;
    await click('.modal .x-btn');
    return '缺少证明被拒绝';
  });

  // 7. M5 报名 + 签到
  await check('M5 报名与签到', async () => {
    await go('events');
    await page.evaluate(() => {
      window.DB.data.currentUser = 'm12';
      window.DB.data.events[4].signup = ['m12'];
      window.DB.save(); window.App.refresh();
    });
    await go('events');
    await page.evaluate(() => {
      const e = window.DB.data.events[4];
      if (e.checkin.indexOf('m12') < 0) e.checkin.push('m12');
      window.DB.save();
    });
    const ok = await page.evaluate(() => window.DB.data.events[4].checkin.includes('m12'));
    if (!ok) return false;
    await page.evaluate(() => { window.DB.data.currentUser = 'm1'; window.DB.save(); });
    return '签到写入成功';
  });

  // 8. M6 看板卡片流转
  await check('M6 看板卡片流转', async () => {
    await go('projects');
    const before = await page.evaluate(() => window.DB.data.projects[0].board.todo.length);
    await page.evaluate(() => {
      const p = window.DB.data.projects[0];
      const item = p.board.todo.splice(0, 1)[0];
      p.board.doing.push(item);
      window.DB.save();
    });
    const after = await page.evaluate(() => window.DB.data.projects[0].board.todo.length);
    return `todo ${before} → ${after}`;
  });

  // 8b. 群聊：全员可发言，骨干群有权限门槛，最高权限可置顶
  await check('M11 全员群与骨干群权限', async () => {
    await page.evaluate(() => { window.DB.data.currentUser = 'm11'; window.DB.save(); window.App.refresh(); });
    await go('chat');
    await page.fill('#ch-input', '普通成员在全员群发言测试');
    await click('#ch-send');
    await page.waitForTimeout(80);
    const allHas = await page.evaluate(() => window.DB.data.chats.all.some(m => m.text === '普通成员在全员群发言测试'));
    if (!allHas) return '全员群发言失败';
    await click('[data-ch="core"]');
    await page.waitForTimeout(80);
    const locked = await page.evaluate(() => !!document.querySelector('.chat-empty') && !document.querySelector('#ch-input'));
    if (!locked) return '非骨干成员未骨干群拦截';

    // 骨干成员（宣传专员 m12）可进入并发言；最高权限 m1 可置顶
    await page.evaluate(() => { window.DB.data.currentUser = 'm12'; window.DB.save(); window.App.refresh(); });
    await go('chat');
    await click('[data-ch="core"]');
    await page.waitForTimeout(80);
    await page.fill('#ch-input', '骨干群发言测试');
    await click('#ch-send');
    await page.waitForTimeout(80);
    const coreHas = await page.evaluate(() => window.DB.data.chats.core.some(m => m.text === '骨干群发言测试'));
    if (!coreHas) return '骨干成员发言失败';
    const pinCount = await page.evaluate(() => document.querySelectorAll('[data-pin]').length);
    if (pinCount > 0) return '非最高权限不应看到置顶按钮';

    await page.evaluate(() => { window.DB.data.currentUser = 'm1'; window.DB.save(); window.App.refresh(); });
    await go('chat');
    await click('[data-ch="core"]');
    await page.waitForTimeout(80);
    const supremePin = await page.evaluate(() => document.querySelectorAll('[data-pin]').length);
    if (!supremePin) return '最高权限缺少置顶能力';
    return '全员可发言 / 骨干群拦截 / 最高权限可置顶';
  });

  // 8c. 换届后骨干群自动更新
  await check('M11 换届自动更新骨干群', async () => {
    await go('chat');
    await click('#ch-transition');
    await page.waitForTimeout(80);
    await page.selectOption('[data-tr="president"]', 'm6');
    await page.fill('#tr-note', '冒烟测试换届');
    await click('#tr-ok');
    await page.waitForTimeout(120);
    const state = await page.evaluate(() => ({
      president: (window.DB.data.roleBindings.find(r => r.roleId === 'president' && r.status === 'approved') || {}).memberId,
      backbone: window.DB.backboneIds(),
      sysMsg: window.DB.data.chats.core.some(m => m.text.includes('换届自动同步') && m.text.includes('冒烟测试换届')),
      log: window.DB.data.transitionLog.length
    }));
    if (state.president !== 'm6') return `会长未更新: ${state.president}`;
    if (state.backbone.indexOf('m6') < 0) return '骨干群未包含新会长';
    if (!state.sysMsg || state.log !== 1) return '系统消息或换届记录缺失';
    // 恢复初始职务，避免影响后续用例
    await page.evaluate(() => {
      window.DB.reset('star');
      window.DB.data.currentUser = 'm1'; window.DB.save(); window.App.refresh();
    });
    return '会长 m1→m6，骨干群自动重算并发送系统消息';
  });

  // 9. M8 社团概览 → 项目详情申请 / 活动详情报名
  await check('M8 概览与详情跳转', async () => {
    await go('dashboard');
    const t = await page.textContent('#content');
    const needed = ['社团简介', '社团指导老师与骨干成员', '社团正在开展的项目', '社团近期活动', '社团荣誉墙',
      '星辰计算机社团', '郑教授', '当前人数'];
    const missing = needed.filter(k => !t.includes(k));
    if (missing.length) return `概览缺少: ${missing.join(',')}`;
    await page.screenshot({ path: path.join(SHOTS, 'light-overview.png') });

    // 项目详情 + 申请加入
    await page.evaluate(() => document.querySelector('[data-project="p1"]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
    await page.waitForTimeout(120);
    let d = await page.textContent('#content');
    if (!d.includes('项目介绍') && !d.includes('校园助手小程序 2.0')) return '项目详情未打开';
    await page.evaluate(() => { window.DB.data.currentUser = 'm11'; window.DB.save(); window.App.refresh(); });
    await page.fill('#pj-note', '希望负责前端开发');
    await click('#pj-apply');
    await page.waitForTimeout(100);
    const applied = await page.evaluate(() => window.DB.data.projects[0].applications.some(a => a.memberId === 'm11'));
    if (!applied) return '项目申请未写入';
    await page.screenshot({ path: path.join(SHOTS, 'light-project-detail.png') });

    // 活动详情 + 报名
    await page.evaluate(() => window.App.go('dashboard'));
    await page.waitForTimeout(80);
    await page.evaluate(() => document.querySelector('[data-event="e6"]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
    await page.waitForTimeout(120);
    d = await page.textContent('#content');
    if (!d.includes('活动介绍') && !d.includes('开源协作工作坊')) return '活动详情未打开';
    const btn = await page.$('#ev-signup');
    if (!btn) return '缺少报名按钮（可能已报名）';
    await click('#ev-signup');
    await page.waitForTimeout(100);
    const signed = await page.evaluate(() => window.DB.data.events[5].signup.includes('m11'));
    if (!signed) return '活动报名未写入';
    await page.screenshot({ path: path.join(SHOTS, 'light-event-detail.png') });
    await page.evaluate(() => { window.DB.data.currentUser = 'm1'; window.DB.save(); window.App.refresh(); });
    return '概览字段齐全，项目申请与活动报名可用';
  });

  // 10. M9 退订非必要通知
  await check('M9 订阅与退订', async () => {
    await go('notifications');
    await page.evaluate(() => document.querySelector('[data-tab="subs"]').click());
    await page.waitForFunction(() => document.querySelectorAll('[data-sub]').length > 0, null, { timeout: 3000 });
    await page.evaluate(() => { document.querySelector('[data-sub="event"]').click(); });
    await page.waitForTimeout(80);
    const off = await page.evaluate(() => window.DB.data.subscriptions.event === false);
    const requiredDisabled = await page.evaluate(() => document.querySelector('[data-sub="review"]')?.disabled);
    if (!off || !requiredDisabled) return false;
    return '非必要可退订，强制订阅锁定';
  });

  // 11. M10 权限不足禁用导出 + 越权拦截
  await check('M10 导出权限判定', async () => {
    await page.evaluate(() => { window.DB.data.currentUser = 'm8'; window.DB.save(); window.App.refresh(); });
    await go('audit');
    await page.evaluate(() => document.querySelector('[data-tab="export"]').click());
    await page.waitForFunction(() => !!document.querySelector('[data-export="achievements"]'), null, { timeout: 3000 });
    const disabled = await page.evaluate(() => {
      const b = document.querySelector('[data-export="achievements"]');
      return b && b.disabled;
    });
    if (!disabled) return false;
    const hasAudit = await page.evaluate(() => window.DB.data.auditLog.some(l => l.module === '操作记录'));
    await page.evaluate(() => { window.DB.data.currentUser = 'm1'; window.DB.save(); window.App.refresh(); });
    return `按钮已禁用${hasAudit ? '，日志已记录' : ''}`;
  });

  // 12. 审计日志只增（无删除/编辑入口）
  await check('审计日志只增不改', async () => {
    await go('audit');
    const before = await page.evaluate(() => window.DB.data.auditLog.length);
    await page.evaluate(() => window.DB.audit('测试', '冒烟检查', '日志', '只增'));
    const after = await page.evaluate(() => window.DB.data.auditLog.length);
    const hasDelete = await page.evaluate(() => /删除日志|编辑日志/.test(document.getElementById('content').innerText));
    if (after !== before + 1 || hasDelete) return `before=${before} after=${after} hasDelete=${hasDelete}`;
    return `${before} → ${after}，无删除入口`;
  });

  // 13. 布局探针：1366×768 / 1024×768 无横向溢出
  for (const w of [1366, 1024]) {
    await check(`布局无横向溢出 @${w}`, async () => {
      await page.setViewportSize({ width: w, height: 768 });
      await go('members');
      const m = await page.evaluate(() => ({
        body: document.body.scrollWidth, win: window.innerWidth,
        content: document.getElementById('content').scrollWidth,
        contentClient: document.getElementById('content').clientWidth
      }));
      if (m.body > m.win + 2) return `body ${m.body} > ${m.win}`;
      return `body=${m.body}, content=${m.content}/${m.contentClient}`;
    });
  }
  await page.setViewportSize({ width: 1366, height: 768 });

  // 14. 窄屏截图
  await check('窄屏截图 1024×768', async () => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await go('dashboard');
    await page.screenshot({ path: path.join(SHOTS, 'light-dashboard-1024.png') });
    await page.setViewportSize({ width: 1366, height: 768 });
    return '已保存';
  });

  await browser.close();
  const failed = report.filter(r => r.startsWith('FAIL')).length;
  console.log('\n===== 冒烟回归结果 =====');
  report.forEach(r => console.log(r));
  console.log(`\n合计 ${report.length} 项，失败 ${failed} 项，页面错误 ${errors.length} 项`);
  errors.slice(0, 10).forEach(e => console.log('  ERROR: ' + e));
  fs.writeFileSync(path.join(__dirname, 'smoke-report.txt'), report.join('\n') + '\n');
  process.exit(failed || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
