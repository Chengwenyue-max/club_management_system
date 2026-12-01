/* ============================================================
 * 社小帮 后端服务 — 零依赖（Node 内置模块）
 * 启动：node server/server.js
 * 功能：静态托管 / 登录鉴权 / 按社团 JSON 持久化 / SSE 实时同步
 * ============================================================ */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(__dirname, 'data');
const PORT = Number(process.env.PORT || 3210);
const HOST = process.env.HOST || '0.0.0.0';

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

/* ---------- 工具 ---------- */
function send(res, code, obj, type) {
  const body = type === 'text' ? obj : JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': type === 'text' ? 'text/event-stream; charset=utf-8' : 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
  });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let s = '';
    req.on('data', c => {
      s += c;
      if (s.length > 12 * 1024 * 1024) { reject(new Error('请求体过大')); req.destroy(); }
    });
    req.on('end', () => {
      try { resolve(s ? JSON.parse(s) : {}); } catch (e) { reject(new Error('JSON 格式错误')); }
    });
    req.on('error', reject);
  });
}
function stateFile(sid) {
  if (!/^[a-z0-9_-]{1,40}$/.test(String(sid || ''))) return null;
  return path.join(DATA_DIR, sid + '.json');
}
function loadState(sid) {
  const f = stateFile(sid);
  if (!f || !fs.existsSync(f)) return null;
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; }
}
function saveState(sid, state) {
  const f = stateFile(sid);
  if (!f) throw new Error('社团 ID 不合法');
  fs.writeFileSync(f, JSON.stringify(state), 'utf8');
}

const tokens = Object.create(null); // token -> { societyId, memberId }
const streams = Object.create(null); // societyId -> Set(res)

function notify(sid, rev) {
  (streams[sid] || []).forEach(res => {
    try { res.write('data: ' + JSON.stringify({ rev }) + '\n\n'); } catch (e) { /* 忽略断线 */ }
  });
}

/* ---------- 静态资源 ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};
function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  // 禁止访问后端数据、测试与文档目录
  if (/^\/(server|tests|docs|node_modules)(\/|$)/i.test(rel) || /\.tmp$/i.test(rel)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 Forbidden');
    return;
  }
  if (rel === '/' || rel === '/index.html') rel = '/index.html';
  const file = path.join(ROOT, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }
  const ext = path.extname(file).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
}

/* ---------- 路由 ---------- */
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const p = u.pathname;

  if (req.method === 'OPTIONS') return send(res, 204, {});

  if (p === '/api/ping') return send(res, 200, { ok: true, service: '社小帮', version: 1 });

  if (p === '/api/login' && req.method === 'POST') {
    try {
      const b = await readBody(req);
      const sid = String(b.societyId || '');
      const st = loadState(sid);
      if (!st || !st.data) return send(res, 404, { ok: false, message: '该社团尚未初始化数据' });
      const m = st.data.members.find(x => x.studentId === String(b.user || '').trim());
      if (!m) return send(res, 200, { ok: false, message: '该社团中没有找到此学号/工号' });
      if ((m.password || '123456') !== b.password) return send(res, 200, { ok: false, message: '密码错误' });
      const token = crypto.randomBytes(16).toString('hex');
      tokens[token] = { societyId: sid, memberId: m.id, time: Date.now() };
      return send(res, 200, { ok: true, token, member: { id: m.id, name: m.name }, rev: st.rev || 0 });
    } catch (e) { return send(res, 400, { ok: false, message: e.message }); }
  }

  // 首次初始化：前端把种子数据推上来（仅在服务端还没有该社团数据时允许）
  if (p === '/api/init' && req.method === 'POST') {
    try {
      const b = await readBody(req);
      const sid = String(b.societyId || '');
      if (loadState(sid)) return send(res, 200, { ok: true, rev: loadState(sid).rev, existed: true });
      saveState(sid, { rev: 1, data: b.data });
      return send(res, 200, { ok: true, rev: 1, existed: false });
    } catch (e) { return send(res, 400, { ok: false, message: e.message }); }
  }

  if (p === '/api/events' && req.method === 'GET') {
    const sid = String(u.searchParams.get('societyId') || '');
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*'
    });
    res.write(': connected\n\n');
    if (!streams[sid]) streams[sid] = new Set();
    streams[sid].add(res);
    const hb = setInterval(() => { try { res.write(': ping\n\n'); } catch (e) {} }, 25000);
    req.on('close', () => { clearInterval(hb); streams[sid] && streams[sid].delete(res); });
    return;
  }

  if (p === '/api/state') {
    const token = u.searchParams.get('token') || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const sess = tokens[token];
    if (!sess) return send(res, 401, { ok: false, message: '登录已失效，请重新登录' });
    const sid = sess.societyId;

    if (req.method === 'GET') {
      const st = loadState(sid);
      return send(res, 200, { ok: true, rev: st ? st.rev : 0, data: st ? st.data : null,
        memberId: sess.memberId, societyId: sid });
    }
    if (req.method === 'POST') {
      try {
        const b = await readBody(req);
        const st = loadState(sid);
        const rev = st ? st.rev : 0;
        if (b.baseRev && b.baseRev !== rev) {
          return send(res, 409, { ok: false, message: '数据已被其他人更新，请刷新后重试', rev });
        }
        const next = rev + 1;
        saveState(sid, { rev: next, data: b.data });
        notify(sid, next);
        return send(res, 200, { ok: true, rev: next });
      } catch (e) { return send(res, 400, { ok: false, message: e.message }); }
    }
  }

  if (p === '/api/whoami') {
    const token = u.searchParams.get('token');
    const sess = tokens[token];
    return send(res, 200, { ok: !!sess, session: sess || null });
  }

  if (p.indexOf('/api/') === 0) return send(res, 404, { ok: false, message: '接口不存在' });
  return serveStatic(req, res, p);
});

server.listen(PORT, HOST, () => {
  const nets = os.networkInterfaces();
  const ips = [];
  Object.keys(nets).forEach(n => (nets[n] || []).forEach(a => {
    if (a.family === 'IPv4' && !a.internal) ips.push(a.address);
  }));
  console.log('社小帮 已启动');
  console.log('本机访问：http://localhost:' + PORT);
  ips.forEach(ip => console.log('局域网访问：http://' + ip + ':' + PORT));
  console.log('数据目录：' + DATA_DIR);
});
