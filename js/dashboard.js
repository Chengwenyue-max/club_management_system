/* ============================================================
 * M8 社团首页 — 社团信息 / 骨干 / 项目活动 / 荣誉 + 详情跳转
 * ============================================================ */
(function () {
  'use strict';
  var A = window.APP, esc = A.esc;
  var MOD = { id: 'dashboard', num: 'M8', title: '社团首页', sub: '社团名片 · 项目与活动 · 荣誉' };
  var PROJECT_IMAGES = {
    p1: 'images/project-app.jpg', p2: 'images/project-greenhouse.jpg',
    p3: 'images/project-algo.jpg', p4: 'images/project-lab.jpg'
  };
  var EVENT_IMAGES = {
    e1: 'images/event-recruit.jpg', e2: 'images/project-lab.jpg', e3: 'images/hero-blue.jpg',
    e4: 'images/event-recruit-2.jpg', e5: 'images/project-algo.jpg', e6: 'images/event-workshop.jpg'
  };
  function projectImg(id) { return PROJECT_IMAGES[id] || 'images/project-lab.jpg'; }
  function eventImg(id) { return EVENT_IMAGES[id] || 'images/event-workshop.jpg'; }

  function roleNames(mid) {
    return window.DB.rolesOf(mid).map(function (rid) {
      var r = A.ROLE_DEFS.find(function (x) { return x.id === rid; });
      return r ? r.name : rid;
    });
  }

  function marqueeHtml(projects, events) {
    var items = [];
    projects.forEach(function (p) {
      items.push({ kind: 'project', id: p.id, title: p.name,
        meta: '在研项目 · 负责人 ' + window.DB.member(p.leaderId).name,
        img: projectImg(p.id) });
    });
    events.forEach(function (e) {
      items.push({ kind: 'event', id: e.id, title: e.title,
        meta: e.type + ' · ' + e.date + ' · ' + e.place,
        img: eventImg(e.id) });
    });
    if (!items.length) return '';
    var card = function (it) {
      return '<div class="feature-card marquee-card" data-' + it.kind + '="' + it.id + '">' +
        '<img src="' + it.img + '" alt="' + esc(it.title) + '">' +
        '<div class="feature-body"><h4 class="feature-title">' + esc(it.title) + '</h4>' +
        '<div class="hint">' + esc(it.meta) + '</div>' +
        '<div class="feature-foot"><span>动态卡片</span><span class="feature-link">点开看看 →</span></div></div></div>';
    };
    var seq = items.map(card).join('');
    return '<div class="card mb16"><div class="card-head"><h3>正在发生</h3>' +
      '<span class="sub">社团项目与活动持续更新 · 鼠标移入可暂停</span></div>' +
      '<div class="card-body marquee"><div class="marquee-viewport"><div class="marquee-track">' +
      seq + seq + '</div></div></div></div>';
  }

  MOD.render = function (el) {
    var D = window.DB.data, soc = D.society;
    var backbone = window.DB.backboneIds();
    var advisorId = (D.roleBindings.find(function (r) { return r.roleId === 'advisor' && r.status === 'approved'; }) || {}).memberId;
    var advisor = window.DB.member(advisorId || 'm13');
    var activeMembers = D.members.filter(function (m) { return m.status === 'active'; });
    var activeProjects = D.projects.filter(function (p) { return p.status === 'active'; });
    var upcoming = D.events.filter(function (e) { return !e.archived; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });

    // 荣誉汇总：已认证成果 + 成员获奖记录
    var honors = [];
    D.achievements.filter(function (a) { return a.status === 'approved'; }).forEach(function (a) {
      honors.push({ title: a.title, date: a.date, project: a.type, member: window.DB.member(a.memberId).name, source: '成果档案' });
    });
    D.members.forEach(function (m) {
      (m.awards || []).forEach(function (a) {
        honors.push({ title: a.name, date: a.date, project: a.project || m.direction, member: m.name, source: '成员档案' });
      });
    });
    honors.sort(function (a, b) { return a.date > b.date ? -1 : 1; });

    var dirCnt = {};
    activeMembers.forEach(function (m) { dirCnt[m.direction] = (dirCnt[m.direction] || 0) + 1; });
    var dirColors = { '算法': '#2f6b57', 'Web开发': '#8a5a44', '嵌入式': '#4f7c78', '数据科学': '#b4762f', '设计': '#a35f66', '指导': '#918779' };
    var dirData = Object.keys(dirCnt).map(function (k) { return { label: k, value: dirCnt[k], color: dirColors[k] || '#918779' }; });

    el.innerHTML =
      window.UI.pageHead('社团首页', '社团名片、骨干团队、在研项目、近期活动与荣誉一览。',
        '<button class="btn" id="o-export">导出社团简介</button>') +

      '<div class="card mb16 overview-hero">' +
        '<div class="flex wrap overview-hero-main">' +
          '<div style="flex:1;min-width:300px">' +
            '<div class="overview-eyebrow">SOCIETY PORTAL · 社团门户</div>' +
            '<h1 class="overview-title">' + esc(soc.name) + '</h1>' +
            '<div class="overview-meta">' +
              '<span>社团简介</span><span>成立于 ' + esc(soc.founded || '-') + '</span>' +
              '<span>指导老师 ' + esc(advisor.name) + '</span><span>' + esc(soc.motto || '') + '</span>' +
            '</div>' +
            '<p class="overview-intro">' + esc(soc.intro || '') + '</p>' +
            '<div class="overview-actions">' +
              '<button class="btn btn-primary" data-hero-action="projects">查看在研项目</button>' +
              '<button class="btn" data-hero-action="events">浏览近期活动</button>' +
              '<button class="btn" data-hero-action="chat">进入社团群聊</button>' +
            '</div>' +
          '</div>' +
          '<img class="hero-photo overview-photo" src="images/hero-blue.jpg" alt="社团项目讨论现场">' +
        '</div>' +
        '<div class="overview-stats">' +
          stat('当前人数', activeMembers.length + ' 人', '在册成员', '◈') +
          stat('骨干成员', backbone.length + ' 人', '换届自动同步', '★') +
          stat('在研项目', activeProjects.length + ' 个', '可申请加入', '◉') +
          stat('认证荣誉', honors.length + ' 项', '成果 + 获奖', '✦') +
        '</div>' +
      '</div>' +
      marqueeHtml(activeProjects, upcoming) +

      '<div class="grid grid-2 mb16">' +
        '<div class="card"><div class="card-head"><h3>社团指导老师与骨干成员</h3><span class="sub">' + backbone.length + ' 人</span></div>' +
          '<div class="card-body">' +
            '<div class="flex" style="padding:8px 0;border-bottom:1px solid var(--border)">' +
              window.UI.avatar(advisor, 36) + '<div style="flex:1"><b>' + esc(advisor.name) + '</b><div class="hint">指导老师 · ' + esc(advisor.direction) + '</div></div>' +
              '<span class="badge supreme-badge">最高权限</span></div>' +
            backbone.filter(function (id) { return id !== advisorId; }).map(function (id) {
              var m = window.DB.member(id);
              var sup = window.DB.isSupreme(id);
              return '<div class="flex" style="padding:8px 0;border-bottom:1px solid var(--border)">' +
                window.UI.avatar(m, 32) + '<div style="flex:1"><b>' + esc(m.name) + '</b><div class="hint">' + esc(roleNames(id).join(' / ') || '会员') + '</div></div>' +
                (sup ? '<span class="badge supreme-badge" style="font-size:9px">最高权限</span>' : '<span class="badge blue" style="font-size:9px">骨干</span>') + '</div>';
            }).join('') +
          '</div></div>' +
        '<div class="card"><div class="card-head"><h3>社团成员方向分布</h3><span class="sub">在册 ' + activeMembers.length + ' 人</span></div>' +
          '<div class="card-body">' + window.UI.donut(dirData, 128) + '</div></div>' +
      '</div>' +

      '<div class="card mb16"><div class="card-head"><h3>社团正在开展的项目</h3><span class="sub">点击卡片查看详情并申请加入</span></div>' +
        '<div class="card-body"><div class="grid grid-3">' +
        (activeProjects.length ? activeProjects.map(function (p) {
          var done = p.milestones.filter(function (m) { return m.done; }).length;
          var pct = p.milestones.length ? Math.round(done / p.milestones.length * 100) : 0;
          return '<div class="feature-card" data-project="' + p.id + '">' +
            '<img class="cover-img" src="' + projectImg(p.id) + '" alt="项目现场">' +
            '<div class="feature-body"><div class="feature-meta"><span class="badge purple">在研项目</span>' +
            '<span class="hint">' + p.members.length + ' 人参与</span></div>' +
            '<h3 class="feature-title">' + esc(p.name) + '</h3>' +
            '<div class="feature-desc">' + esc(p.intro || '') + '</div>' +
            '<div class="feature-foot"><span>负责人 ' + esc(window.DB.member(p.leaderId).name) + ' · ' + pct + '%</span>' +
            '<span class="feature-link">查看详情 →</span></div></div></div>';
        }).join('') : window.UI.empty('暂无在研项目')) + '</div></div></div>' +

      '<div class="card mb16"><div class="card-head"><h3>社团近期活动</h3><span class="sub">点击卡片查看介绍并报名</span></div>' +
        '<div class="card-body"><div class="grid grid-3">' +
        (upcoming.length ? upcoming.slice(0, 6).map(function (e) {
          return '<div class="feature-card" data-event="' + e.id + '">' +
            '<img class="cover-img" src="' + eventImg(e.id) + '" alt="活动照片">' +
            '<div class="feature-body"><div class="feature-meta"><span class="badge ' + (e.type === '招新' ? 'blue' : 'purple') + '">' + esc(e.type) + '</span>' +
            '<span class="hint">' + esc(e.date) + '</span></div>' +
            '<h3 class="feature-title">' + esc(e.title) + '</h3>' +
            '<div class="feature-desc">' + esc(e.place) + '　已报名 ' + e.signup.length + ' 人</div>' +
            '<div class="feature-foot"><span>活动详情</span><span class="feature-link">查看 / 报名 →</span></div></div></div>';
        }).join('') : window.UI.empty('暂无近期活动')) + '</div></div></div>' +

      '<div class="card"><div class="card-head"><h3>社团荣誉墙</h3><span class="sub">' + honors.length + ' 项 · 已认证成果与成员获奖</span></div>' +
        '<div class="honor-strip"><img src="images/honor-team.jpg" alt="竞赛获奖团队合影">' +
        '<div><b style="font-size:13px">一起拿下的荣誉</b>' +
        '<div class="hint" style="margin-top:5px;line-height:1.8">竞赛、论文、专利与开源贡献都会沉淀在这里，只有审核通过的记录才会计入社团荣誉统计。</div></div></div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr><th>荣誉名称</th><th>时间</th><th>项目 / 类别</th><th>成员</th><th>来源</th></tr></thead><tbody>' +
        (honors.length ? honors.slice(0, 15).map(function (h) {
          return '<tr><td class="name-cell">' + esc(h.title) + '</td><td class="muted">' + esc(h.date) + '</td>' +
            '<td><span class="badge purple">' + esc(h.project) + '</span></td><td>' + esc(h.member) + '</td>' +
            '<td><span class="badge gray">' + esc(h.source) + '</span></td></tr>';
        }).join('') : '<tr><td colspan="5">' + window.UI.empty('暂无荣誉记录') + '</td></tr>') +
        '</tbody></table></div></div>' +

      '<div class="card mt16"><div class="card-head"><h3>社团精彩瞬间</h3><span class="sub">不同场景的真实记录</span></div>' +
        '<div class="card-body"><div class="gallery-grid">' +
          galleryItem('images/hero-blue.jpg','项目讨论会','围坐一起，把想法讲清楚') +
          galleryItem('images/mentor-chat.jpg','导师面对面','指导老师在项目讨论中给出建议') +
          galleryItem('images/event-workshop.jpg','开源工作坊','从 Fork 到合入，走完一次协作') +
          galleryItem('images/event-recruit-2.jpg','招新现场','在林荫道遇见新同学') +
        '</div></div></div>';

    function galleryItem(src, title, caption) {
      return '<div class="gallery-item"><div class="photo-frame"><img src="' + src + '" alt="' + esc(title) + '"></div>' +
        '<b>' + esc(title) + '</b><span class="hint">' + esc(caption) + '</span></div>';
    }

    function stat(label, value, delta, emoji) {
      return '<div class="overview-stat"><div class="label">' + label + '</div>' +
        '<div class="value">' + value + '</div>' +
        '<div class="delta">' + delta + '</div>' +
        '<div class="stat-emoji">' + emoji + '</div></div>';
    }

    window.UI.on(el, 'click', '[data-hero-action]', function (e, t) {
      var target = t.getAttribute('data-hero-action');
      window.App.go(target === 'events' ? 'events' : (target === 'chat' ? 'chat' : 'projects'));
    });
    window.UI.on(el, 'click', '[data-project]', function (e, t) { window.App.goProject(t.getAttribute('data-project')); });
    window.UI.on(el, 'click', '[data-event]', function (e, t) { window.App.goEvent(t.getAttribute('data-event')); });
    el.querySelector('#o-export').addEventListener('click', function () {
      if (!window.DB.require('data.export')) return;
      var html = '<h3>社团简介</h3><p>' + esc(soc.intro) + '</p>' +
        '<h3>基本情况</h3><table><tr><th>项目</th><th>内容</th></tr>' +
        '<tr><td>社团名称</td><td>' + esc(soc.name) + '</td></tr><tr><td>成立时间</td><td>' + esc(soc.founded) + '</td></tr>' +
        '<tr><td>指导老师</td><td>' + esc(advisor.name) + '</td></tr><tr><td>当前人数</td><td>' + activeMembers.length + ' 人</td></tr>' +
        '<tr><td>骨干成员</td><td>' + backbone.map(function (id) { return window.DB.member(id).name; }).join('、') + '</td></tr></table>' +
        '<h3>社团荣誉</h3><table><tr><th>荣誉</th><th>时间</th><th>成员</th></tr>' + honors.map(function (h) {
          return '<tr><td>' + esc(h.title) + '</td><td>' + esc(h.date) + '</td><td>' + esc(h.member) + '</td></tr>'; }).join('') + '</table>';
      window.UI.exportPDF('社团简介 · ' + soc.name, html);
      window.DB.audit('社团概览', '导出社团简介', soc.name, 'PDF');
      window.UI.toast('已导出社团简介', 'success');
    });
  };

  /* ---------- 项目详情 ---------- */
  MOD.renderProjectDetail = function (el, id) {
    var D = window.DB.data;
    var p = D.projects.find(function (x) { return x.id === id; });
    if (!p) { window.UI.empty('项目不存在'); return; }
    var me = D.currentUser;
    var isMember = p.members.some(function (x) { return x.id === me; });
    var applied = (p.applications || []).some(function (a) { return a.memberId === me; });
    var canManage = p.leaderId === me || window.DB.isSupreme(me);
    var done = p.milestones.filter(function (m) { return m.done; }).length;
    var pct = p.milestones.length ? Math.round(done / p.milestones.length * 100) : 0;

    el.innerHTML =
      backBar('项目详情', 'o-back') +
      '<div class="detail-hero mb16">' +
        '<div class="detail-main">' +
          '<img class="detail-cover" src="' + projectImg(p.id) + '" alt="项目开发现场">' +
          '<div class="flex wrap"><span class="badge purple">' + (p.status === 'active' ? '在研项目' : '已归档') + '</span>' +
          '<h2 style="font-size:22px;margin:0">' + esc(p.name) + '</h2></div>' +
          '<div class="divider"></div>' +
          '<div class="section-title" style="margin-top:0">项目介绍</div>' +
          '<p style="font-size:14px;line-height:1.9;color:var(--text-2);margin:0">' + esc(p.intro || '') + '</p>' +
          '<div class="grid grid-4 mt16">' +
            mini('项目成员', p.members.length + ' 人') + mini('里程碑', done + '/' + p.milestones.length) +
            mini('交付物', p.deliverables.length + ' 项') + mini('申请中', (p.applications || []).length + ' 人') +
          '</div>' +
        '</div>' +
        '<aside class="detail-side">' +
          '<div class="side-title">项目信息与申请</div>' +
          '<div class="side-row"><span>负责人</span><b>' + esc(window.DB.member(p.leaderId).name) + '</b></div>' +
          '<div class="side-row"><span>当前状态</span><b>' + (p.status === 'active' ? '正在开展' : '已归档') + '</b></div>' +
          '<div class="side-row"><span>项目进度</span><b>' + pct + '%</b></div>' +
          '<div class="side-row"><span>参与人数</span><b>' + p.members.length + ' 人</b></div>' +
          '<div class="side-actions">' +
            (isMember ? '<div class="hint-box">你已是该项目成员。</div>' :
              applied ? '<div class="hint-box">你的申请已提交，等待项目负责人处理。</div>' :
              (p.status === 'active' ? '<div class="hint">填写理由后提交，负责人或最高权限者可审批。</div>' +
                '<input class="input" id="pj-note" placeholder="申请理由，如：负责前端页面开发">' +
                '<button class="btn btn-primary" id="pj-apply">申请加入项目</button>' :
                '<div class="hint">项目已归档，不再接受申请。</div>')) +
          '</div>' +
        '</aside>' +
      '</div>' +
      '<div class="grid grid-2 mb16">' +
        '<div class="card"><div class="card-head"><h3>项目成员与里程碑</h3></div><div class="card-body">' +
          '<div class="flex wrap mb16">' + p.members.map(function (m) {
            return '<span class="badge ' + (m.role === '负责人' ? 'blue' : 'gray') + '">' + esc(window.DB.member(m.id).name) + ' · ' + esc(m.role) + '</span>';
          }).join('') + '</div>' +
          '<div class="progress purple mb16"><i style="width:' + pct + '%"></i></div>' +
          p.milestones.map(function (m) {
            return '<div class="flex" style="padding:6px 0;border-bottom:1px solid var(--border)">' +
              '<span class="badge ' + (m.done ? 'green' : 'gray') + '">' + (m.done ? '完成' : '待办') + '</span>' +
              '<span style="flex:1;margin-left:8px;font-size:13px">' + esc(m.name) + '</span><span class="hint">' + esc(m.date) + '</span></div>';
          }).join('') +
        '</div></div>' +
        '<div class="card"><div class="card-head"><h3>交付物清单</h3></div><div class="card-body">' +
          p.deliverables.map(function (x) { return '<div class="flex" style="padding:7px 0;border-bottom:1px solid var(--border)"><span class="badge teal">交付物</span><span style="margin-left:8px;font-size:13px">' + esc(x) + '</span></div>'; }).join('') +
          '<div class="hint-box mt16">项目交付物会同步沉淀到社团成果与荣誉档案。</div>' +
        '</div></div>' +
      '</div>' +
      (canManage ? '<div class="card"><div class="card-head"><h3>加入申请（负责人 / 最高权限可见）</h3><span class="sub">' + (p.applications || []).length + ' 条</span></div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr><th>申请人</th><th>理由</th><th>时间</th><th>状态</th><th>操作</th></tr></thead><tbody>' +
        ((p.applications || []).length ? p.applications.map(function (a, i) {
          return '<tr><td><b>' + esc(window.DB.member(a.memberId).name) + '</b></td><td>' + esc(a.note) + '</td>' +
            '<td class="muted">' + esc(a.time) + '</td><td>' + window.UI.statusBadge(a.status) + '</td>' +
            '<td>' + (a.status === '待处理' ? '<div class="actions"><button class="btn btn-sm btn-success" data-pj-ok="' + i + '">批准</button>' +
              '<button class="btn btn-sm btn-danger" data-pj-no="' + i + '">驳回</button></div>' : '') + '</td></tr>';
        }).join('') : '<tr><td colspan="5">' + window.UI.empty('暂无申请') + '</td></tr>') +
        '</tbody></table></div></div>' : '');

    function mini(label, value) {
      return '<div style="padding:10px 12px;background:var(--surface-2);border:1px solid var(--border);border-radius:8px">' +
        '<div class="hint">' + label + '</div><b style="font-size:16px">' + value + '</b></div>';
    }
    bindBack(el, 'o-back');
    var apply = el.querySelector('#pj-apply');
    if (apply) apply.addEventListener('click', function () {
      var note = el.querySelector('#pj-note').value.trim() || '希望参与该项目';
      p.applications.push({ memberId: me, note: note, time: A.ts(), status: '待处理' });
      window.DB.save(); window.DB.audit('社团概览', '申请加入项目', p.name, note);
      window.DB.notify('收到项目加入申请：' + p.name + '（' + window.DB.me().name + '）', '项目', p.leaderId);
      window.UI.toast('申请已提交', 'success'); MOD.renderProjectDetail(el, id);
    });
    window.UI.on(el, 'click', '[data-pj-ok]', function (e, t) {
      var a = p.applications[+t.getAttribute('data-pj-ok')];
      a.status = 'approved';
      if (!p.members.some(function (x) { return x.id === a.memberId; })) p.members.push({ id: a.memberId, role: '成员' });
      window.DB.save(); window.DB.audit('社团概览', '批准项目申请', p.name, window.DB.member(a.memberId).name);
      window.DB.notify('你加入项目「' + p.name + '」的申请已通过', '项目', a.memberId);
      window.UI.toast('已批准', 'success'); MOD.renderProjectDetail(el, id);
    });
    window.UI.on(el, 'click', '[data-pj-no]', function (e, t) {
      var a = p.applications[+t.getAttribute('data-pj-no')];
      a.status = 'rejected';
      window.DB.save(); window.DB.audit('社团概览', '驳回项目申请', p.name, window.DB.member(a.memberId).name);
      window.UI.toast('已驳回', 'success'); MOD.renderProjectDetail(el, id);
    });
  };

  /* ---------- 活动详情 ---------- */
  MOD.renderEventDetail = function (el, id) {
    var D = window.DB.data;
    var e = D.events.find(function (x) { return x.id === id; });
    if (!e) { el.innerHTML = window.UI.empty('活动不存在'); return; }
    var me = D.currentUser;
    var signed = e.signup.indexOf(me) >= 0;
    var checked = e.checkin.indexOf(me) >= 0;

    el.innerHTML =
      backBar('活动详情', 'e-back') +
      '<div class="detail-hero mb16">' +
        '<div class="detail-main">' +
          '<img class="detail-cover" src="' + eventImg(e.id) + '" alt="活动现场">' +
          '<div class="flex wrap"><span class="badge ' + (e.type === '招新' ? 'blue' : 'purple') + '">' + esc(e.type) + '</span>' +
          '<h2 style="font-size:22px;margin:0">' + esc(e.title) + '</h2>' +
          (e.archived ? '<span class="badge gray">已归档</span>' : '<span class="badge green">报名中</span>') + '</div>' +
          '<div class="divider"></div>' +
          '<div class="section-title" style="margin-top:0">活动介绍</div>' +
          '<p style="font-size:14px;line-height:1.9;color:var(--text-2);margin:0">' + esc(e.intro || '') + '</p>' +
        '</div>' +
        '<aside class="detail-side">' +
          '<div class="side-title">活动信息与报名</div>' +
          '<div class="side-row"><span>活动时间</span><b>' + esc(e.date) + '</b></div>' +
          '<div class="side-row"><span>活动地点</span><b>' + esc(e.place) + '</b></div>' +
          '<div class="side-row"><span>报名人数</span><b>' + e.signup.length + ' 人</b></div>' +
          '<div class="side-row"><span>我的状态</span><b>' + (checked ? '已签到' : (signed ? '已报名' : '未报名')) + '</b></div>' +
          '<div class="side-actions">' +
            (e.archived ? '<div class="hint-box">活动已归档，报名通道关闭。</div>' :
              signed ? '<div class="hint-box">你已报名' + (checked ? '并完成签到' : '，到场后请签到') + '。</div>' :
                '<div class="hint">报名后可扫码签到，出勤计入个人档案。</div>') +
            (!e.archived && !signed ? '<button class="btn btn-primary" id="ev-signup">立即报名</button>' : '') +
            (!e.archived && signed && !checked ? '<button class="btn btn-success" id="ev-checkin">我到场了 · 签到</button>' : '') +
          '</div>' +
        '</aside>' +
      '</div>' +
      '<div class="grid grid-2">' +
        '<div class="card"><div class="card-head"><h3>报名名单</h3><span class="sub">' + e.signup.length + ' 人</span></div>' +
          '<div class="card-body"><div class="flex wrap">' +
          (e.signup.length ? e.signup.map(function (mid) {
            return '<span class="badge ' + (e.checkin.indexOf(mid) >= 0 ? 'green' : 'gray') + '">' + esc(window.DB.member(mid).name) + '</span>';
          }).join('') : '<span class="hint">暂无报名</span>') + '</div></div></div>' +
        '<div class="card"><div class="card-head"><h3>签到二维码</h3></div><div class="card-body center">' +
          '<img class="qr" src="' + window.UI.qr('CLUB-CHECKIN-' + e.id.toUpperCase()) + '" alt="签到二维码">' +
          '<div class="hint mono" style="margin-top:8px">CLUB-CHECKIN-' + esc(e.id.toUpperCase()) + '</div>' +
        '</div></div>' +
      '</div>';

    function mini(label, value) {
      return '<div style="padding:10px 12px;background:var(--surface-2);border:1px solid var(--border);border-radius:8px">' +
        '<div class="hint">' + label + '</div><b style="font-size:15px">' + esc(value) + '</b></div>';
    }
    bindBack(el, 'e-back');
    var sb = el.querySelector('#ev-signup');
    if (sb) sb.addEventListener('click', function () {
      e.signup.push(me);
      window.DB.save(); window.DB.audit('社团概览', '活动报名', e.title, window.DB.me().name);
      window.UI.toast('报名成功', 'success'); MOD.renderEventDetail(el, id);
    });
    var cb = el.querySelector('#ev-checkin');
    if (cb) cb.addEventListener('click', function () {
      e.checkin.push(me);
      window.DB.save(); window.DB.audit('社团概览', '活动签到', e.title, window.DB.me().name);
      window.UI.toast('签到成功', 'success'); MOD.renderEventDetail(el, id);
    });
  };

  function backBar(title, id) {
    return '<div class="page-head"><div><h2>' + title + '</h2><p>社团首页 · 点击返回可回到概览页</p></div>' +
      '<div class="head-actions"><button class="btn" id="' + id + '">← 返回社团概览</button></div></div>';
  }
  function bindBack(el, id) {
    var b = el.querySelector('#' + id);
    if (b) b.addEventListener('click', function () { window.App.go('dashboard'); });
  }

  window.MODULES = window.MODULES || {};
  window.MODULES.dashboard = MOD;
})();
