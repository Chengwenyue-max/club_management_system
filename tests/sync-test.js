/* 社小帮 后端多人同步测试：启动服务 → 两个客户端登录 → 共享/并发/实时推送 */
const { spawn } = require('child_process');
const http = require('http');
const path = require('path');

const PORT = 3211;
const BASE = 'http://127.0.0.1:' + PORT;
const serverPath = path.resolve(__dirname, '..', 'server', 'server.js');

async function api(p, method, body, token) {
  const opt = { method: method || 'GET', headers: {} };
  if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  if (token) opt.headers.Authorization = 'Bearer ' + token;
  const r = await fetch(BASE + p, opt);
  let j = {}; try { j = await r.json(); } catch (e) { j = {}; }
  return { status: r.status, data: j };
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const results = [];
  const check = (name, ok, detail) => {
    results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
  };
  const child = spawn(process.execPath, [serverPath], {
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' },
    stdio: 'ignore'
  });

  try {
    let ready = false;
    for (let i = 0; i < 40; i++) {
      try { const r = await api('/api/ping'); if (r.data.ok) { ready = true; break; } } catch (e) {}
      await sleep(100);
    }
    check('服务启动', ready);
    if (!ready) throw new Error('服务未启动');

    // 前端首次登录遇到 404 时会自动推送种子数据，这里模拟该初始化步骤
    const seedState = await api('/api/init', 'POST', {
      societyId: 'star',
      data: {
        version: 2, society: { id: 'star', name: '星辰计算机社团' }, currentUser: 'm1',
        members: [{ id: 'm1', name: '张伟', studentId: '20210001', password: '123456', skills: [], awards: [], papers: [], openLinks: [], internships: [], history: [], group: '竞赛组' },
          { id: 'm2', name: '李娜', studentId: '20210002', password: '123456', skills: [], awards: [], papers: [], openLinks: [], internships: [], history: [], group: '学科组' }],
        chats: { all: [], core: [] }, roleBindings: [], achievements: [], events: [], projects: [],
        repos: [], notifications: [], auditLog: [], transitionLog: [], roleRequests: [], referrals: [],
        matchRequests: [], mentors: [], internships: [], subscriptions: {}
      }
    });
    check('服务端数据初始化', seedState.data.ok === true, 'rev=' + seedState.data.rev);

    let a = await api('/api/login', 'POST', { societyId: 'star', user: '20210001', password: 'wrong' });
    check('错误密码被拒', a.data.ok === false && a.data.message === '密码错误', a.data.message);

    a = await api('/api/login', 'POST', { societyId: 'star', user: '20210001', password: '123456' });
    check('客户端 A 登录', a.status === 200 && a.data.ok === true, 'token=' + String(a.data.token).slice(0, 8));
    const tokenA = a.data.token;

    let st = await api('/api/state?token=' + tokenA);
    check('读取共享状态', st.data.ok && st.data.data && st.data.data.members.length > 0,
      st.data.data ? st.data.data.members.length + ' 位成员' : '');
    const rev0 = st.data.rev;

    // A 修改数据
    const data = st.data.data;
    data.chats.all.push({ id: 'sync_1', senderId: 'm1', text: '跨电脑同步测试消息', time: '2026-11-26 18:50', pinned: false });
    let saved = await api('/api/state?token=' + tokenA, 'POST', { baseRev: rev0, data });
    check('客户端 A 保存', saved.data.ok && saved.data.rev === rev0 + 1, 'rev=' + saved.data.rev);

    // B 登录并看到 A 的修改
    const b = await api('/api/login', 'POST', { societyId: 'star', user: '20210002', password: '123456' });
    check('客户端 B 登录', b.data.ok === true);
    const tokenB = b.data.token;
    st = await api('/api/state?token=' + tokenB);
    const hasMsg = st.data.data.chats.all.some(m => m.id === 'sync_1');
    check('不同电脑看到同一份数据', hasMsg, hasMsg ? '消息已同步' : '消息丢失');

    // 并发冲突：B 用旧版本号提交应被拒绝
    const conflict = await api('/api/state?token=' + tokenB, 'POST', { baseRev: rev0, data: st.data.data });
    check('并发写入冲突拦截', conflict.status === 409, conflict.data.message || '');

    // 实时推送：SSE 收到变更通知
    const events = await new Promise(resolve => {
      const got = [];
      const req = http.get(BASE + '/api/events?societyId=star', res => {
        res.setEncoding('utf8');
        res.on('data', chunk => {
          chunk.split('\n').forEach(line => {
            if (line.startsWith('data:')) {
              try { got.push(JSON.parse(line.slice(5).trim())); } catch (e) {}
            }
          });
          if (got.length) { req.destroy(); resolve(got); }
        });
      });
      req.on('error', () => resolve(got));
      setTimeout(async () => {
        const cur = await api('/api/state?token=' + tokenB);
        cur.data.data.chats.all.push({ id: 'sync_2', senderId: 'm2', text: '实时推送测试', time: '2026-11-26 18:52', pinned: false });
        await api('/api/state?token=' + tokenB, 'POST', { baseRev: cur.data.rev, data: cur.data.data });
        setTimeout(() => { req.destroy(); resolve(got); }, 1200);
      }, 300);
    });
    check('实时变更推送', events.some(e => e.rev), events.length ? JSON.stringify(events[0]) : '未收到');

    // 会话失效拦截
    const bad = await api('/api/state?token=invalid');
    check('无效会话拦截', bad.status === 401);
  } catch (e) {
    results.push('FAIL  测试异常  ' + e.message);
  } finally {
    child.kill('SIGTERM');
  }

  const failed = results.filter(r => r.startsWith('FAIL')).length;
  console.log('\n===== 后端同步测试 =====');
  results.forEach(r => console.log(r));
  console.log(`\n合计 ${results.length} 项，失败 ${failed} 项`);
  process.exit(failed ? 1 : 0);
})();
