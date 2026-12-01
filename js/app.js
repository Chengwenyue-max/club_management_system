/* ============================================================
 * app.js — 应用外壳：登录 / 导航 / 路由 / 用户切换 / 学期切换
 * ============================================================ */
(function () {
  'use strict';
  var A = window.APP;

  var NAV = [
    { id: 'dashboard', num: 'M8', label: '社团首页', group: 'main' },
    { id: 'members', num: 'M1', label: '成员档案', group: 'modules' },
    { id: 'repos', num: 'M2', label: '开源项目', group: 'modules' },
    { id: 'roles', num: 'M3', label: '职务与分工', group: 'modules' },
    { id: 'achievements', num: 'M4', label: '成果与荣誉', group: 'modules' },
    { id: 'events', num: 'M5', label: '活动中心', group: 'modules' },
    { id: 'projects', num: 'M6', label: '项目协作', group: 'modules' },
    { id: 'mentors', num: 'M7', label: '导师与机会', group: 'modules' },
    { id: 'chat', num: 'M11', label: '社团群聊', group: 'modules' },
    { id: 'notifications', num: 'M9', label: '消息中心', group: 'system' },
    { id: 'audit', num: 'M10', label: '操作记录', group: 'system' }
  ];

  var ICONS = {
    dashboard: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    members: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 11a3 3 0 1 0 0-6M17 20c0-2.2-.8-4.2-2-5.7"/>',
    repos: '<path d="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9z"/><path d="M8 3v6h11M12 13h5M12 17h5"/>',
    roles: '<circle cx="12" cy="8" r="3"/><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7M3 7l3-3 3 3M15 17l2 2 4-4"/>',
    achievements: '<path d="M8 3h8v5a4 4 0 0 1-8 0z"/><path d="M8 5H5v2a3 3 0 0 0 3 3M16 5h3v2a3 3 0 0 1-3 3M12 12v5M8 20h8"/>',
    events: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18M8 14h3M8 18h7"/>',
    projects: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    mentors: '<circle cx="12" cy="7" r="3"/><path d="M6 21c0-3.3 2.7-6 6-6s6 2.7 6 6M19 8h3M20.5 6.5v3"/>',
    chat: '<path d="M21 12a8 8 0 0 1-8 8H7l-4 3 1.2-4.4A8 8 0 1 1 21 12z"/><path d="M8 11h8M8 15h5"/>',
    notifications: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
    audit: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/>'
  };
  function navIcon(id) {
    return '<span class="nav-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      (ICONS[id] || ICONS.dashboard) + '</svg></span>';
  }

  var App = {};
  var current = 'dashboard';
  App.profileId = null;

  App.go = function (id) {
    if (!window.MODULES[id]) id = 'dashboard';
    current = id;
    App.profileId = null;
    location.hash = '#' + id;
    renderNav();
    renderPage();
    document.getElementById('sidebar').classList.remove('open');
  };
  App.goProfile = function (id) {
    current = 'profile';
    App.profileId = id;
    location.hash = '#profile-' + id;
    renderNav();
    renderPage();
    document.getElementById('sidebar').classList.remove('open');
  };
  App.refresh = function () { renderPage(); renderUser(); renderBell(); };
  App.current = function () { return current; };
  App.goProject = function (id) { App.goDetail('project', id); };
  App.goEvent = function (id) { App.goDetail('event', id); };
  App.goDetail = function (kind, id) {
    current = kind + '-detail';
    App.detailId = id;
    location.hash = '#' + kind + '-' + id;
    renderNav();
    renderPage();
    document.getElementById('sidebar').classList.remove('open');
  };

  /* ---------- 登录 ---------- */
  function showLogin(message) {
    var root = document.getElementById('login-root');
    var sel = document.getElementById('login-society');
    sel.innerHTML = A.SOCIETIES.map(function (s) {
      return '<option value="' + s.id + '">' + s.name + '</option>';
    }).join('');
    document.getElementById('login-err').textContent = message || '';
    root.classList.add('open');
    setTimeout(function () { document.getElementById('login-user').focus(); }, 50);
  }
  function hideLogin() { document.getElementById('login-root').classList.remove('open'); }

  App.doLogin = async function (sid, user, pwd) {
    var res = await window.DB.login(sid, user, pwd);
    if (!res.ok) { showLogin(res.message); return false; }
    start();
    return true;
  };
  App.login = async function () {
    return App.doLogin(
      document.getElementById('login-society').value,
      document.getElementById('login-user').value,
      document.getElementById('login-pass').value
    );
  };
  App.onRemoteChange = function () {
    var modal = document.getElementById('modal-root');
    if (modal && modal.classList.contains('open')) return; // 避免打断正在填写的表单
    if (window.UI && window.UI.toast) window.UI.toast('其他成员更新了数据，界面已同步', 'success');
    renderNav(); renderPage(); renderUser(); renderBell();
  };
  App.logout = function () {
    window.DB.logout();
    hideLogin();
    showLogin('');
  };

  /* ---------- 渲染 ---------- */
  function renderNav() {
    var D = window.DB.data;
    var pendingRepo = D.repos.filter(function (r) { return r.openStatus === 'pending'; }).length;
    var unread = D.notifications.filter(function (n) { return !n.read && (n.target === 'all' || n.target === D.currentUser); }).length;
    var badges = { repos: pendingRepo, roles: D.roleRequests.filter(function (r) { return r.status === 'pending'; }).length,
      achievements: D.achievements.filter(function (a) { return a.status === 'pending'; }).length, notifications: unread };
    ['main', 'modules', 'system'].forEach(function (g) {
      var host = document.getElementById('nav-' + g);
      host.innerHTML = NAV.filter(function (n) { return n.group === g; }).map(function (n) {
        return '<div class="nav-item' + ((current === n.id || (current === 'profile' && n.id === 'members')) ? ' active' : '') + '" data-nav="' + n.id + '">' +
          navIcon(n.id) + '<span class="nav-label">' + n.label + '</span>' +
          (badges[n.id] ? '<span class="nav-badge">' + badges[n.id] + '</span>' : '') + '</div>';
      }).join('');
    });
    document.querySelectorAll('[data-nav]').forEach(function (el) {
      el.addEventListener('click', function () { App.go(el.getAttribute('data-nav')); });
    });
    var societyLabel = document.getElementById('society-label');
    if (societyLabel) societyLabel.textContent = window.DB.currentSociety().name;
    var mode = document.getElementById('mode-badge');
    if (!mode) {
      mode = document.createElement('span');
      mode.id = 'mode-badge';
      mode.className = 'badge';
      var bar = document.querySelector('.topbar-right');
      if (bar) bar.insertBefore(mode, bar.firstChild);
    }
    mode.className = 'badge ' + (window.DB.isRemote() ? 'green' : 'gray');
    mode.textContent = window.DB.isRemote() ? '共享数据' : '本地模式';
  }

  function renderPage() {
    var content = document.getElementById('content');
    if (current === 'project-detail') {
      var p = window.DB.data.projects.find(function (x) { return x.id === App.detailId; });
      document.getElementById('page-title').textContent = p ? p.name : '项目详情';
      document.getElementById('page-subtitle').textContent = '项目介绍与加入申请';
      window.MODULES.dashboard.renderProjectDetail(content, App.detailId);
      return;
    }
    if (current === 'event-detail') {
      var e = window.DB.data.events.find(function (x) { return x.id === App.detailId; });
      document.getElementById('page-title').textContent = e ? e.title : '活动详情';
      document.getElementById('page-subtitle').textContent = '活动介绍与报名';
      window.MODULES.dashboard.renderEventDetail(content, App.detailId);
      return;
    }
    if (current === 'profile') {
      var m = window.DB.member(App.profileId);
      document.getElementById('page-title').textContent = '个人主页 · ' + m.name;
      document.getElementById('page-subtitle').textContent = m.group + ' · ' + m.grade + ' · ' + m.studentId;
      window.MODULES.members.renderProfile(content, App.profileId);
      return;
    }
    var mod = window.MODULES[current];
    document.getElementById('page-title').textContent = mod.title;
    document.getElementById('page-subtitle').textContent = mod.sub;
    mod.render(content);
  }

  function renderUser() {
    var me = window.DB.me();
    var roles = window.DB.rolesOf(me.id).map(function (rid) {
      var r = A.ROLE_DEFS.find(function (x) { return x.id === rid; });
      return r ? r.name : rid;
    }).join(' / ') || '普通会员';
    var sup = window.DB.isSupreme(me.id);
    document.getElementById('user-card').innerHTML =
      window.UI.avatar(me, 34) + '<div class="u-info"><strong>' + escName(me.name) + (sup ? ' <span class="badge supreme-badge" style="font-size:9px">最高权限</span>' : '') +
      '</strong><span>' + escName(roles) + ' · ' + escName(window.DB.currentSociety().name) + '</span></div>';
    document.getElementById('top-avatar').innerHTML = me.name.slice(-2);
    document.getElementById('top-avatar').title = me.name + ' · ' + window.DB.currentSociety().name + ' · 点击切换身份';
  }
  function escName(s) { return window.APP.esc(s); }

  function renderBell() {
    var D = window.DB.data;
    var unread = D.notifications.some(function (n) { return !n.read && (n.target === 'all' || n.target === D.currentUser); });
    document.getElementById('bell-dot').classList.toggle('show', unread);
  }

  function renderSemester() {
    var sel = document.getElementById('semester-select');
    sel.innerHTML = A.SEMESTERS.map(function (s) {
      return '<option value="' + s.key + '"' + (window.DB.data.semester === s.key ? ' selected' : '') + '>' + s.name + '</option>';
    }).join('');
    sel.onchange = function (e) {
      window.DB.data.semester = e.target.value;
      window.DB.save();
      window.UI.toast('已切换至 ' + A.SEMESTERS.find(function (s) { return s.key === e.target.value; }).name, 'success');
      App.refresh();
    };
  }

  function switchUser() {
    var D = window.DB.data;
    window.UI.modal({
      title: '切换当前身份（演示权限）',
      body: '<div class="hint-box">仅可在当前社团内切换。不同职务权限不同，可验证越权拦截与骨干群访问权限；切换会写入审计日志。</div>' +
        '<div class="grid grid-2">' + D.members.filter(function (m) { return m.status === 'active'; }).map(function (m) {
          var roles = window.DB.rolesOf(m.id).map(function (rid) {
            var r = A.ROLE_DEFS.find(function (x) { return x.id === rid; });
            return r ? r.name : rid;
          }).join(' / ') || '普通会员';
          var sup = window.DB.isSupreme(m.id);
          return '<div class="card card-pad flex" style="cursor:pointer" data-user="' + m.id + '">' + window.UI.avatar(m, 32) +
            '<div style="flex:1"><b>' + escName(m.name) + '</b><div class="hint">' + escName(roles) + '</div></div>' +
            (sup ? '<span class="badge supreme-badge" style="font-size:9px">最高权限</span>' : '') +
            (m.id === D.currentUser ? '<span class="badge green" style="font-size:9px">当前</span>' : '') + '</div>';
        }).join('') + '</div>',
      onOpen: function (m, close) {
        window.UI.on(m, 'click', '[data-user]', function (e, t) {
          var id = t.getAttribute('data-user');
          D.currentUser = id;
          window.DB.save();
          window.DB.audit('系统', '切换登录身份', window.DB.member(id).name, '演示权限切换');
          close(); App.refresh(); window.UI.toast('已切换为 ' + window.DB.member(id).name, 'success');
        });
      }
    });
  }

  function bindStatic() {
    document.getElementById('login-ok').addEventListener('click', App.login);
    document.getElementById('login-pass').addEventListener('keydown', function (e) { if (e.key === 'Enter') App.login(); });
    document.getElementById('user-card').addEventListener('click', switchUser);
    document.getElementById('top-avatar').addEventListener('click', switchUser);
    document.getElementById('btn-bell').addEventListener('click', function () { App.go('notifications'); });
    document.getElementById('btn-menu').addEventListener('click', function () {
      document.getElementById('sidebar').classList.toggle('open');
    });
    document.getElementById('btn-logout').addEventListener('click', function () {
      window.UI.confirm('退出登录', '确定要退出当前社团账号吗？', function () { App.logout(); }, false);
    });
    document.getElementById('btn-reset').addEventListener('click', function () {
      window.UI.confirm('重置演示数据', '将清空当前社团的本地改动并恢复初始演示数据。确认继续？', function () {
        window.DB.reset(window.DB.societyId); renderSemester(); App.refresh(); window.UI.toast('当前社团演示数据已恢复', 'success');
      }, true);
    });
    window.addEventListener('hashchange', function () {
      if (!window.DB.hasSession()) return;
      var id = location.hash.replace('#', '');
      if (id.indexOf('profile-') === 0 && window.DB.data.members.some(function (m) { return m.id === id.slice(8); })) {
        if (current !== 'profile' || App.profileId !== id.slice(8)) {
          current = 'profile'; App.profileId = id.slice(8); renderNav(); renderPage();
        }
      } else if (id.indexOf('project-') === 0 && window.DB.data.projects.some(function (p) { return p.id === id.slice(8); })) {
        current = 'project-detail'; App.detailId = id.slice(8); renderNav(); renderPage();
      } else if (id.indexOf('event-') === 0 && window.DB.data.events.some(function (e) { return e.id === id.slice(6); })) {
        current = 'event-detail'; App.detailId = id.slice(6); renderNav(); renderPage();
      } else if (window.MODULES[id] && (id !== current || current === 'profile' || current.indexOf('-detail') > 0)) {
        current = id; App.profileId = null; App.detailId = null; renderNav(); renderPage();
      }
    });
  }

  function start() {
    hideLogin();
    var hash = location.hash.replace('#', '');
    if (hash.indexOf('profile-') === 0 && window.DB.data.members.some(function (m) { return m.id === hash.slice(8); })) {
      current = 'profile'; App.profileId = hash.slice(8);
    } else if (hash.indexOf('project-') === 0 && window.DB.data.projects.some(function (p) { return p.id === hash.slice(8); })) {
      current = 'project-detail'; App.detailId = hash.slice(8);
    } else if (hash.indexOf('event-') === 0 && window.DB.data.events.some(function (e) { return e.id === hash.slice(6); })) {
      current = 'event-detail'; App.detailId = hash.slice(6);
    } else {
      current = window.MODULES[hash] ? hash : 'dashboard';
    }
    renderSemester();
    renderNav();
    renderPage();
    renderUser();
    renderBell();
  }

  App.init = async function () {
    await window.DB.init();
    await window.DB.load();
    bindStatic();
    if (window.DB.remoteExpired) { showLogin('登录已失效，请重新登录'); return; }
    if (window.DB.hasSession()) start(); else showLogin('');
  };

  window.App = App;
  document.addEventListener('DOMContentLoaded', App.init);
})();
