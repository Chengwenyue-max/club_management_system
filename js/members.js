/* ============================================================
 * M1 成员管理 — 可点击的成员档案 + 个人主页 + 列表视图 / CRUD
 * ============================================================ */
(function () {
  'use strict';
  var A = window.APP, esc = A.esc;
  var MOD = { id: 'members', num: 'M1', title: '成员档案', sub: '点击任意成员节点，进入个人主页' };
  var view = 'map', filter = { q: '', status: '', direction: '' }, groupFilter = '';

  var GROUPS = [
    { name: '竞赛组', color: '#183E5C', cx: 260, cy: 185 },
    { name: '学科组', color: '#E8765B', cx: 780, cy: 185 },
    { name: '就业组', color: '#2E7D8B', cx: 260, cy: 525 },
    { name: '宣传组', color: '#6B5AA8', cx: 780, cy: 525 }
  ];
  function groupInfo(name) {
    return GROUPS.find(function (g) { return g.name === name; }) || GROUPS[0];
  }
  function roleNames(mid) {
    return window.DB.rolesOf(mid).map(function (rid) {
      var r = A.ROLE_DEFS.find(function (x) { return x.id === rid; });
      return r ? r.name : rid;
    });
  }
  function attendance(mid) {
    var es = window.DB.data.events.filter(function (e) { return e.signup.indexOf(mid) >= 0; });
    var checked = es.filter(function (e) { return e.checkin.indexOf(mid) >= 0; }).length;
    return { signup: es.length, checkin: checked, rate: es.length ? Math.round(checked / es.length * 100) : 0, events: es };
  }

  MOD.render = function (el) {
    var D = window.DB.data;
    el.innerHTML =
      window.UI.pageHead('成员档案', '点击任意成员节点即可进入个人主页；按社团组别聚簇显示。',
        '<button class="btn" id="m-view">' + (view === 'map' ? '列表视图' : '星图视图') + '</button>' +
        '<button class="btn" id="m-import">批量导入</button>' +
        '<button class="btn" id="m-export">导出 Excel</button>' +
        '<button class="btn btn-primary" id="m-add">+ 新增成员</button>') +
      (view === 'map' ? mapView() : listView());

    el.querySelector('#m-view').addEventListener('click', function () { view = view === 'map' ? 'list' : 'map'; MOD.render(el); });
    el.querySelector('#m-add').addEventListener('click', function () { if (window.DB.require('member.edit')) editForm(null); });
    el.querySelector('#m-import').addEventListener('click', function () { if (window.DB.require('member.import')) importForm(); });
    el.querySelector('#m-export').addEventListener('click', function () { if (window.DB.require('member.import')) exportData(); });

    if (view === 'map') bindMap(el); else bindList(el);
  };

  /* ---------- 星图：花朵式分区 ---------- */
  var CLUSTERS = [
    { x: 20,  y: 20,  w: 480, h: 330, cx: 260, cy: 185 },
    { x: 540, y: 20,  w: 480, h: 330, cx: 780, cy: 185 },
    { x: 20,  y: 360, w: 480, h: 330, cx: 260, cy: 525 },
    { x: 540, y: 360, w: 480, h: 330, cx: 780, cy: 525 }
  ];
  function petalPositions(count, cx, cy) {
    if (count >= 4) return [
      { key: 'top',   x: cx,      y: cy - 95 },
      { key: 'right', x: cx + 115, y: cy },
      { key: 'bottom',x: cx,      y: cy + 95 },
      { key: 'left',  x: cx - 115, y: cy }
    ];
    if (count === 3) return [
      { key: 'top',   x: cx,      y: cy - 95 },
      { key: 'left',  x: cx - 105, y: cy + 65 },
      { key: 'right', x: cx + 105, y: cy + 65 }
    ];
    if (count === 2) return [
      { key: 'top',    x: cx, y: cy - 86 },
      { key: 'bottom', x: cx, y: cy + 86 }
    ];
    return [{ key: 'top', x: cx, y: cy - 90 }];
  }

  function mapView() {
    var D = window.DB.data;
    var members = D.members.filter(function (m) { return !groupFilter || m.group === groupFilter; });
    var nodes = [], decorations = '', groupLabels = '';

    GROUPS.forEach(function (g, gi) {
      var box = CLUSTERS[gi];
      var list = members.filter(function (m) { return m.group === g.name; });
      var pts = petalPositions(list.length, box.cx, box.cy);

      decorations += '<g class="group-cluster">' +
        '<rect x="' + box.x + '" y="' + box.y + '" width="' + box.w + '" height="' + box.h + '" rx="18" fill="#fffdf9" stroke="#e6ded2"/>' +
        '<path d="M' + (box.x + box.w - 46) + ' ' + (box.y + 20) + ' q22 -12 32 8 q-24 14 -32 -8z" fill="' + g.color + '" opacity=".10"/>' +
        '<path d="M' + (box.x + 18) + ' ' + (box.y + box.h - 26) + ' q-14 -20 8 -32 q14 20 -8 32z" fill="' + g.color + '" opacity=".08"/>' +
        '</g>';

      pts.forEach(function (pos, i) {
        var m = list[i];
        if (!m) return;
        var at = attendance(m.id);
        var score = (m.awards || []).length * 2 + (m.openLinks || []).length * 1.5 +
          (m.papers || []).length * 2 + (m.internships || []).length + at.rate / 25;
        var r = Math.round(23 + Math.min(7, score));
        var dx = pos.x - box.cx, dy = pos.y - box.cy;
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        var angle = Math.atan2(dy, dx) * 180 / Math.PI;
        var mx = box.cx + dx / 2, my = box.cy + dy / 2;
        var petalLen = Math.round(len / 2 + 12);

        decorations += '<ellipse cx="' + mx + '" cy="' + my + '" rx="' + petalLen + '" ry="29" ' +
          'transform="rotate(' + angle.toFixed(1) + ' ' + mx + ' ' + my + ')" fill="' + g.color + '" opacity=".10" stroke="' + g.color + '" stroke-opacity=".18"/>' +
          '<line x1="' + box.cx + '" y1="' + box.cy + '" x2="' + pos.x + '" y2="' + pos.y + '" stroke="' + g.color + '" stroke-width="1.4" opacity=".28"/>';

        var above = pos.key === 'top';
        var nameY = above ? pos.y - r - 18 : pos.y + r + 18;
        var roleY = above ? pos.y - r - 31 : pos.y + r + 31;
        var roles = roleNames(m.id);
        nodes.push({ m: m, x: pos.x, y: pos.y, r: r, color: g.color, nameY: nameY, roleY: roleY, role: roles[0] || m.group });
      });

      var total = D.members.filter(function (m) { return m.group === g.name; }).length;
      groupLabels += '<g class="grp-filter" data-group="' + g.name + '" style="cursor:pointer">' +
        '<circle cx="' + box.cx + '" cy="' + box.cy + '" r="49" fill="' + g.color + '" opacity=".12"/>' +
        '<circle cx="' + box.cx + '" cy="' + box.cy + '" r="42" fill="' + g.color + '" stroke="#fff" stroke-width="3"/>' +
        '<text x="' + box.cx + '" y="' + (box.cy + 2) + '" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">' + g.name + '</text>' +
        '<text x="' + box.cx + '" y="' + (box.cy + 18) + '" text-anchor="middle" font-size="10" fill="#fff" opacity=".9">' + total + ' 人</text>' +
        '</g>';
    });

    return '<div class="filter-bar">' +
        '<div class="field"><label>组别</label><select class="select" id="map-group"><option value="">全部组别</option>' +
        GROUPS.map(function (g) { return '<option value="' + g.name + '"' + (groupFilter === g.name ? ' selected' : '') + '>' + g.name + '</option>'; }).join('') +
        '</select></div>' +
        '<span class="hint">共 ' + nodes.length + ' 位成员 · 花瓣越靠外表示成员活跃度越高</span>' +
        '<div class="spacer"></div><span class="badge gray" id="map-hint">单击节点进入个人主页</span>' +
      '</div>' +
      '<div class="card" style="padding:10px;position:relative">' +
        '<svg id="member-map" viewBox="0 0 1040 710" style="width:100%;height:auto;display:block;background:linear-gradient(180deg,#f6f3ed,#fffdf9);border-radius:10px">' +
          '<defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%">' +
          '<feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#b4762f" flood-opacity=".28"/></filter></defs>' +
          decorations + groupLabels +
          nodes.map(function (n) {
            return '<g class="map-node" data-id="' + n.m.id + '" style="cursor:pointer">' +
              '<title>' + esc(n.m.name) + ' · ' + esc(n.m.studentId) + ' · ' + esc(n.m.group) + '</title>' +
              '<circle cx="' + n.x + '" cy="' + n.y + '" r="' + (n.r + 8) + '" fill="' + n.color + '" opacity=".12"/>' +
              '<circle class="node-circle" cx="' + n.x + '" cy="' + n.y + '" r="' + n.r + '" fill="' + n.color + '" stroke="#fff" stroke-width="3" filter="url(#glow)"/>' +
              '<text x="' + n.x + '" y="' + (n.y + 4) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">' + esc(n.m.name.slice(-2)) + '</text>' +
              '<text x="' + n.x + '" y="' + n.nameY + '" text-anchor="middle" font-size="12" font-weight="700" fill="#302a23">' + esc(n.m.name) + '</text>' +
              '<text x="' + n.x + '" y="' + n.roleY + '" text-anchor="middle" font-size="10" fill="#918779">' + esc(n.role) + '</text>' +
              '</g>';
          }).join('') +
        '</svg>' +
      '</div>' +
      '<div class="grid grid-4 mt16">' + GROUPS.map(function (g) {
        var list = D.members.filter(function (m) { return m.group === g.name; });
        var awards = list.reduce(function (s, m) { return s + (m.awards || []).length; }, 0);
        return '<div class="card card-pad"><div class="flex"><span class="badge" style="background:' + g.color + '22;color:' + g.color + ';border-color:' + g.color + '44">' + g.name + '</span>' +
          '<div class="spacer"></div><b style="font-size:18px">' + list.length + '</b></div>' +
          '<div class="hint" style="margin-top:8px">获奖 ' + awards + ' 项 · 开源 ' + list.reduce(function (s, m) { return s + (m.openLinks || []).length; }, 0) + ' 个 · 论文 ' +
          list.reduce(function (s, m) { return s + (m.papers || []).length; }, 0) + ' 篇</div></div>';
      }).join('') + '</div>';
  }

  function bindMap(el) {
    var sel = el.querySelector('#map-group');
    if (sel) sel.addEventListener('change', function (e) { groupFilter = e.target.value; MOD.render(el); });
    window.UI.on(el, 'click', '[data-group]', function (e, t) {
      groupFilter = groupFilter === t.getAttribute('data-group') ? '' : t.getAttribute('data-group');
      MOD.render(el);
    });
    window.UI.on(el, 'click', '[data-id]', function (e, t) {
      window.App.goProfile(t.getAttribute('data-id'));
    });
    window.UI.on(el, 'mouseover', '[data-id]', function (e, t) {
      var m = window.DB.member(t.getAttribute('data-id'));
      var at = attendance(m.id);
      var hint = el.querySelector('#map-hint');
      if (hint) hint.innerHTML = '<b style="color:var(--text)">' + esc(m.name) + '</b> · ' + esc(m.studentId) +
        ' · ' + esc(m.group) + ' · 职务：' + esc(roleNames(m.id).join('/') || '会员') +
        ' · 出勤 ' + at.checkin + '/' + at.signup + '（' + at.rate + '%） · 点击查看详情';
      var c = t.querySelector('.node-circle');
      if (c) { c.setAttribute('stroke', '#f59e0b'); c.setAttribute('stroke-width', '5'); }
    });
    window.UI.on(el, 'mouseout', '[data-id]', function (e, t) {
      var hint = el.querySelector('#map-hint');
      if (hint) hint.innerHTML = '把鼠标移到节点上查看简要信息，单击进入个人主页';
      var c = t.querySelector('.node-circle');
      if (c) { c.setAttribute('stroke', '#fff'); c.setAttribute('stroke-width', '3'); }
    });
  }

  /* ---------- 列表视图 ---------- */
  function listView() {
    var D = window.DB.data;
    var list = D.members.filter(function (m) {
      if (filter.q && (m.name + m.studentId + (m.skills || []).join('')).toLowerCase().indexOf(filter.q.toLowerCase()) < 0) return false;
      if (filter.status && m.status !== filter.status) return false;
      if (filter.direction && m.direction !== filter.direction) return false;
      return true;
    });
    var dirs = []; D.members.forEach(function (m) { if (dirs.indexOf(m.direction) < 0) dirs.push(m.direction); });
    return '<div class="filter-bar">' +
        '<div class="field"><label>搜索</label><input class="input search-input" id="f-q" placeholder="姓名 / 学号 / 技能" value="' + esc(filter.q) + '"></div>' +
        '<div class="field"><label>状态</label><select class="select" id="f-status"><option value="">全部</option>' +
          '<option value="active"' + (filter.status === 'active' ? ' selected' : '') + '>在册</option>' +
          '<option value="left"' + (filter.status === 'left' ? ' selected' : '') + '>已离会</option>' +
          '<option value="alumni"' + (filter.status === 'alumni' ? ' selected' : '') + '>已归档</option></select></div>' +
        '<div class="field"><label>方向</label><select class="select" id="f-dir"><option value="">全部方向</option>' +
          dirs.map(function (x) { return '<option' + (filter.direction === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></div>' +
        '<div class="spacer"></div><span class="hint">共 ' + list.length + ' 条</span></div>' +
      '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>姓名</th><th>学号</th><th>组别</th><th>社团职务</th><th>方向</th><th>出勤</th><th>状态</th><th>操作</th></tr></thead><tbody>' +
        (list.length ? list.map(function (m) {
          var at = attendance(m.id);
          return '<tr><td><div class="flex">' + window.UI.avatar(m, 28) + '<b class="name-cell">' + esc(m.name) + '</b></div></td>' +
            '<td class="mono">' + esc(m.studentId) + '</td>' +
            '<td><span class="badge" style="background:' + groupInfo(m.group).color + '22;color:' + groupInfo(m.group).color + '">' + esc(m.group) + '</span></td>' +
            '<td>' + (roleNames(m.id).map(function (r) { return '<span class="badge blue">' + esc(r) + '</span>'; }).join(' ') || '<span class="hint">会员</span>') + '</td>' +
            '<td>' + esc(m.direction) + '</td><td>' + at.checkin + '/' + at.signup + '（' + at.rate + '%）</td>' +
            '<td>' + window.UI.statusBadge(m.status) + '</td>' +
            '<td><div class="actions"><button class="btn btn-sm btn-primary" data-profile="' + m.id + '">个人主页</button>' +
            '<button class="btn btn-sm" data-status="' + m.id + '">状态变更</button>' +
            '<button class="btn btn-sm" data-edit="' + m.id + '">编辑</button></div></td></tr>';
        }).join('') : '<tr><td colspan="8">' + window.UI.empty('没有符合条件的成员') + '</td></tr>') +
      '</tbody></table></div></div>';
  }

  function bindList(el) {
    var $ = function (s) { return el.querySelector(s); };
    $('#f-q').addEventListener('input', function (e) { filter.q = e.target.value; MOD.render(el); $('#f-q').focus(); });
    $('#f-status').addEventListener('change', function (e) { filter.status = e.target.value; MOD.render(el); });
    $('#f-dir').addEventListener('change', function (e) { filter.direction = e.target.value; MOD.render(el); });
    window.UI.on(el, 'click', '[data-profile]', function (e, t) { window.App.goProfile(t.getAttribute('data-profile')); });
    window.UI.on(el, 'click', '[data-edit]', function (e, t) { if (window.DB.require('member.edit')) editForm(t.getAttribute('data-edit')); });
    window.UI.on(el, 'click', '[data-status]', function (e, t) { if (window.DB.require('member.edit')) statusForm(t.getAttribute('data-status')); });
  }

  /* ---------- 个人主页 ---------- */
  MOD.renderProfile = function (el, id) {
    var D = window.DB.data;
    var m = D.members.find(function (x) { return x.id === id; }) || window.DB.member(id);
    var g = groupInfo(m.group), roles = roleNames(m.id), at = attendance(m.id);
    var projects = D.projects.filter(function (p) { return p.members.some(function (x) { return x.id === m.id; }); });
    var ach = D.achievements.filter(function (a) { return a.memberId === m.id && a.status === 'approved'; });
    var openRepos = D.repos.filter(function (r) { return r.ownerId === m.id || r.contributors.indexOf(m.id) >= 0; });
    var gi = groupInfo(m.group);

    el.innerHTML =
      '<div class="page-head"><div><h2>个人主页 · ' + esc(m.name) + '</h2><p>社团成员全景档案，数据来自成员档案、活动、项目与成果模块</p></div>' +
        '<div class="head-actions"><button class="btn" id="pf-back">← 返回成员档案</button>' +
        (window.DB.has('member.edit') ? '<button class="btn btn-primary" id="pf-edit">编辑档案</button>' : '') + '</div></div>' +

      '<div class="card card-pad mb16">' +
        '<div class="flex wrap">' +
          '<div class="avatar" style="width:64px;height:64px;flex-basis:64px;font-size:24px;background:linear-gradient(135deg,' + gi.color + ',' + gi.color + '99)">' + esc(m.name.slice(-2)) + '</div>' +
          '<div style="flex:1;min-width:200px"><div class="flex wrap"><h2 style="font-size:20px;margin:0">' + esc(m.name) + '</h2>' +
            '<span class="badge" style="background:' + gi.color + '22;color:' + gi.color + ';border-color:' + gi.color + '44">' + esc(m.group) + '</span>' +
            window.UI.statusBadge(m.status) + '</div>' +
            '<div class="hint" style="margin-top:6px">' + esc(m.grade) + ' · ' + esc(m.direction) + ' · 学号 ' + esc(m.studentId) + ' · 加入于 ' + esc(m.joinDate) + '</div>' +
            '<div style="margin-top:6px">' + (roles.length ? roles.map(function (r) { return '<span class="badge blue">' + esc(r) + '</span>'; }).join(' ') : '<span class="badge gray">普通会员</span>') + '</div>' +
          '</div>' +
          '<div class="right"><div class="hint">综合成果</div><div style="font-size:28px;font-weight:800;color:' + gi.color + '">' +
            ((m.awards || []).length + (m.papers || []).length + (m.openLinks || []).length + ach.length) + '</div><div class="hint">项</div></div>' +
        '</div>' +
        '<div class="divider"></div><div class="flex wrap"><span class="hint" style="width:70px">技能标签</span>' +
          ((m.skills || []).map(function (s) { return '<span class="tag">' + esc(s) + '</span>'; }).join('') || '<span class="hint">暂无</span>') + '</div>' +
        '<div class="flex wrap" style="margin-top:8px"><span class="hint" style="width:70px">个人简介</span><span class="hint" style="color:var(--text-2)">' + esc(m.bio || '') + '</span></div>' +
      '</div>' +

      '<div class="grid grid-2 mb16">' +
        // 出勤
        '<div class="card"><div class="card-head"><h3>活动出勤情况</h3><span class="sub">报名 ' + at.signup + ' 次 · 签到 ' + at.checkin + ' 次</span></div>' +
          '<div class="card-body">' +
            '<div class="flex" style="justify-content:space-between;margin-bottom:6px"><b style="font-size:22px;color:var(--primary)">' + at.rate + '%</b><span class="hint">出勤率</span></div>' +
            '<div class="progress ' + (at.rate >= 70 ? 'green' : at.rate >= 40 ? '' : 'amber') + '"><i style="width:' + at.rate + '%"></i></div>' +
            '<div class="section-title">参与活动</div>' +
            (at.events.length ? at.events.map(function (e) {
              var checked = e.checkin.indexOf(m.id) >= 0;
              return '<div class="flex" style="padding:7px 0;border-bottom:1px solid var(--border);font-size:12px">' +
                '<span class="badge ' + (checked ? 'green' : 'gray') + '">' + (checked ? '已签到' : '报名未到') + '</span>' +
                '<span style="flex:1">' + esc(e.title) + '</span><span class="hint">' + esc(e.date) + '</span></div>';
            }).join('') : '<div class="hint">暂无活动记录</div>') +
          '</div></div>' +
        // 当前项目
        '<div class="card"><div class="card-head"><h3>当前参与项目</h3><span class="sub">' + projects.length + ' 个</span></div>' +
          '<div class="card-body">' + (projects.length ? projects.map(function (p) {
            var done = p.milestones.filter(function (x) { return x.done; }).length;
            var pct = p.milestones.length ? Math.round(done / p.milestones.length * 100) : 0;
            var role = (p.members.find(function (x) { return x.id === m.id; }) || {}).role || '成员';
            return '<div style="margin-bottom:14px"><div class="flex"><b style="font-size:12px;flex:1">' + esc(p.name) + '</b>' +
              '<span class="badge ' + (p.status === 'active' ? 'blue' : 'gray') + '">' + esc(role) + '</span></div>' +
              '<div class="hint">负责人 ' + esc(window.DB.member(p.leaderId).name) + ' · 里程碑 ' + done + '/' + p.milestones.length + ' · ' + pct + '%</div>' +
              '<div class="progress purple" style="margin-top:6px"><i style="width:' + pct + '%"></i></div></div>';
          }).join('') : '<div class="hint">暂未参与项目</div>') + '</div></div>' +
      '</div>' +

      '<div class="card mb16"><div class="card-head"><h3>个人成果</h3><span class="sub">获奖 / 论文 / 开源 / 实习</span></div>' +
        '<div class="card-body"><div class="grid grid-2">' +
          '<div><div class="section-title" style="margin-top:0">获奖记录</div>' +
            ((m.awards || []).length ? '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>获奖名称</th><th>时间</th><th>项目</th></tr></thead><tbody>' +
              m.awards.map(function (a) { return '<tr><td class="name-cell">' + esc(a.name) + '</td><td class="muted">' + esc(a.date) + '</td><td>' + esc(a.project || '-') + '</td></tr>'; }).join('') +
              '</tbody></table></div></div>' : '<div class="hint">暂无获奖记录</div>') +
            '<div class="section-title">论文发表</div>' +
            ((m.papers || []).length ? '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>论文题目</th><th>期刊</th><th>时间</th></tr></thead><tbody>' +
              m.papers.map(function (p) { return '<tr><td class="name-cell">' + esc(p.title) + '</td><td>' + esc(p.journal) + '</td><td class="muted">' + esc(p.date) + '</td></tr>'; }).join('') +
              '</tbody></table></div></div>' : '<div class="hint">暂无论文发表</div>') +
          '</div>' +
          '<div><div class="section-title" style="margin-top:0">已开源项目链接</div>' +
            ((m.openLinks || []).length ? m.openLinks.map(function (l) {
              return '<div class="flex" style="padding:9px 0;border-bottom:1px solid var(--border)">' +
                '<span class="badge green">开源</span><a href="' + esc(l.url) + '" target="_blank" rel="noopener" style="flex:1;margin-left:8px;font-size:12px">' + esc(l.name) + '</a>' +
                '<span class="hint mono">' + esc(l.url.replace(/^https?:\/\//, '').slice(0, 30)) + '</span></div>';
            }).join('') : '<div class="hint">暂无开源项目</div>') +
            (openRepos.length ? '<div class="hint" style="margin-top:8px">社内关联仓库：' + openRepos.map(function (r) { return esc(r.name); }).join('、') + '</div>' : '') +
            '<div class="section-title">实习经历</div>' +
            ((m.internships || []).length ? '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>公司</th><th>岗位</th><th>时间</th></tr></thead><tbody>' +
              m.internships.map(function (i) { return '<tr><td class="name-cell">' + esc(i.company) + '</td><td>' + esc(i.role) + '</td><td class="muted">' + esc(i.period) + '</td></tr>'; }).join('') +
              '</tbody></table></div></div>' : '<div class="hint">暂无实习经历</div>') +
          '</div>' +
        '</div>' +
        '<div class="divider"></div><div class="section-title" style="margin-top:0">审核通过的成果档案（' + ach.length + '）</div>' +
          (ach.length ? '<div class="flex wrap">' + ach.map(function (a) {
            return '<span class="badge purple">' + esc(a.type) + ' · ' + esc(a.title) + '（' + esc(a.date) + '）</span>';
          }).join('') + '</div>' : '<div class="hint">暂无已认证成果</div>') +
        '</div></div>' +

      '<div class="card card-pad"><div class="section-title" style="margin-top:0">档案变更留痕</div><div class="timeline">' +
        (m.history || []).slice().reverse().map(function (h) {
          return '<div class="tl-item"><div class="t">' + esc(h.time) + '</div><div class="c"><b>' + esc(h.action) + '</b> · ' + esc(h.detail) + '</div></div>';
        }).join('') + '</div></div>';

    el.querySelector('#pf-back').addEventListener('click', function () { window.App.go('members'); });
    var eb = el.querySelector('#pf-edit');
    if (eb) eb.addEventListener('click', function () { editForm(m.id); });
  };

  /* ---------- CRUD（沿用） ---------- */
  function editForm(id) {
    var D = window.DB.data;
    var m = id ? D.members.find(function (x) { return x.id === id; }) : null;
    window.UI.modal({
      title: m ? '编辑成员档案' : '新增成员',
      wide: true,
      body: '<div class="form-grid">' +
          window.UI.field('姓名', '<input class="input" id="f-name" value="' + esc(m ? m.name : '') + '">') +
          window.UI.field('学号（唯一）', '<input class="input" id="f-sid" value="' + esc(m ? m.studentId : '') + '">') +
          window.UI.field('年级', '<input class="input" id="f-grade" value="' + esc(m ? m.grade : '2026级') + '">') +
          window.UI.field('社团组别', '<select class="select" id="f-group">' + GROUPS.map(function (g) {
            return '<option' + (m && m.group === g.name ? ' selected' : '') + '>' + g.name + '</option>'; }).join('') + '</select>') +
          window.UI.field('方向', '<select class="select" id="f-direction">' + ['算法', 'Web开发', '嵌入式', '数据科学', '设计'].map(function (x) {
            return '<option' + (m && m.direction === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>') +
          window.UI.field('加入时间', '<input class="input" type="date" id="f-join" value="' + esc(m ? m.joinDate : A.d(0)) + '">') +
        '</div>' +
        window.UI.field('技能标签（逗号分隔）', '<input class="input" id="f-skills" value="' + esc(m ? (m.skills || []).join('，') : '') + '">') +
        window.UI.field('个人简介', '<textarea class="textarea" id="f-bio">' + esc(m ? m.bio || '' : '') + '</textarea>') +
        '<div class="divider"></div><div class="section-title" style="margin-top:0">成果信息</div>' +
        window.UI.field('获奖记录（每行：名称,时间,项目）', '<textarea class="textarea" id="f-awards">' + esc(m ? (m.awards || []).map(function (a) { return [a.name, a.date, a.project].join(','); }).join('\n') : '') + '</textarea>') +
        window.UI.field('论文发表（每行：题目,期刊,时间）', '<textarea class="textarea" id="f-papers">' + esc(m ? (m.papers || []).map(function (p) { return [p.title, p.journal, p.date].join(','); }).join('\n') : '') + '</textarea>') +
        window.UI.field('开源项目链接（每行：名称,URL）', '<textarea class="textarea" id="f-links">' + esc(m ? (m.openLinks || []).map(function (l) { return [l.name, l.url].join(','); }).join('\n') : '') + '</textarea>') +
        window.UI.field('实习经历（每行：公司,岗位,时间）', '<textarea class="textarea" id="f-interns">' + esc(m ? (m.internships || []).map(function (i) { return [i.company, i.role, i.period].join(','); }).join('\n') : '') + '</textarea>'),
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="f-save">保存</button>',
      onOpen: function (mEl, close) {
        mEl.querySelector('#f-save').addEventListener('click', function () {
          var name = mEl.querySelector('#f-name').value.trim(), sid = mEl.querySelector('#f-sid').value.trim();
          if (!name || !sid) { window.UI.toast('姓名和学号必填', 'warn'); return; }
          var dup = D.members.find(function (x) { return x.studentId === sid && (!m || x.id !== m.id); });
          if (dup) { window.UI.toast('学号已存在：' + sid + '（一人一档，学号唯一）', 'error'); return; }
          function lines(id) { return mEl.querySelector(id).value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) { return s.split(',').map(function (x) { return x.trim(); }); }); }
          var skills = mEl.querySelector('#f-skills').value.split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean);
          var data = {
            name: name, studentId: sid, grade: mEl.querySelector('#f-grade').value.trim(),
            group: mEl.querySelector('#f-group').value, direction: mEl.querySelector('#f-direction').value,
            joinDate: mEl.querySelector('#f-join').value, skills: skills, bio: mEl.querySelector('#f-bio').value.trim(),
            awards: lines('#f-awards').map(function (p) { return { name: p[0], date: p[1] || '', project: p[2] || '' }; }),
            papers: lines('#f-papers').map(function (p) { return { title: p[0], journal: p[1] || '', date: p[2] || '' }; }),
            openLinks: lines('#f-links').map(function (p) { return { name: p[0], url: p[1] || '' }; }),
            internships: lines('#f-interns').map(function (p) { return { company: p[0], role: p[1] || '', period: p[2] || '' }; })
          };
          if (m) {
            Object.keys(data).forEach(function (k) { m[k] = data[k]; });
            window.DB.audit('成员管理', '编辑档案', name, '学号 ' + sid);
          } else {
            data.id = A.uid('m'); data.status = 'active';
            data.history = [{ time: A.d(0), action: '创建档案', detail: '加入社团' }];
            D.members.push(data);
            window.DB.audit('成员管理', '新增成员', name, '学号 ' + sid);
          }
          window.DB.save(); close(); window.UI.toast('已保存', 'success');
          if (window.App.current() === 'profile') window.App.refresh(); else window.App.refresh();
        });
      }
    });
  }

  function statusForm(id) {
    var m = window.DB.data.members.find(function (x) { return x.id === id; });
    window.UI.modal({
      title: '状态变更 · ' + m.name,
      body: '<div class="hint-box">状态变更将写入个人档案留痕，离会成员转为只读归档后可保留历史贡献。</div>' +
        window.UI.field('新状态', '<select class="select" id="s-new"><option value="active">在册</option><option value="left">已离会</option><option value="alumni">已归档</option></select>') +
        window.UI.field('变更说明', '<input class="input" id="s-note" placeholder="如：毕业归档 / 主动申请离会">'),
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="s-ok">确认变更</button>',
      onOpen: function (mEl, close) {
        mEl.querySelector('#s-ok').addEventListener('click', function () {
          var nv = mEl.querySelector('#s-new').value, note = mEl.querySelector('#s-note').value.trim() || '状态调整';
          m.history.push({ time: A.ts(), action: '状态变更', detail: m.status + ' → ' + nv + '（' + note + '）' });
          m.status = nv;
          window.DB.save(); window.DB.audit('成员管理', '状态变更', m.name, m.history[m.history.length - 1].detail);
          close(); window.UI.toast('状态已更新并留痕', 'success'); window.App.refresh();
        });
      }
    });
  }

  function importForm() {
    window.UI.modal({
      title: '批量导入成员',
      body: '<div class="hint-box">每行：姓名,学号,年级,组别,方向,技能1|技能2。学号重复自动跳过。</div>' +
        window.UI.field('粘贴数据', '<textarea class="textarea" id="imp-text" style="min-height:170px"></textarea>'),
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="imp-ok">开始导入</button>',
      onOpen: function (mEl, close) {
        mEl.querySelector('#imp-ok').addEventListener('click', function () {
          var lines = mEl.querySelector('#imp-text').value.split(/\r?\n/).filter(function (x) { return x.trim(); });
          var ok = 0, fail = 0;
          lines.forEach(function (ln) {
            var p = ln.split(',').map(function (x) { return x.trim(); });
            if (p.length < 5 || !p[0] || !p[1]) { fail++; return; }
            if (window.DB.data.members.some(function (x) { return x.studentId === p[1]; })) { fail++; return; }
            window.DB.data.members.push({ id: A.uid('m'), name: p[0], studentId: p[1], grade: p[2],
              group: p[3], direction: p[4], skills: (p[5] || '').split('|').filter(Boolean),
              joinDate: A.d(0), status: 'active', awards: [], papers: [], openLinks: [], internships: [],
              history: [{ time: A.d(0), action: '批量导入', detail: '由批量导入创建' }] });
            ok++;
          });
          window.DB.save(); window.DB.audit('成员管理', '批量导入', '成员档案', '成功 ' + ok + ' / 失败 ' + fail);
          close(); window.UI.toast('导入完成：成功 ' + ok + ' 条，跳过 ' + fail + ' 条', ok ? 'success' : 'warn'); window.App.refresh();
        });
      }
    });
  }

  function exportData() {
    var rows = window.DB.data.members.map(function (m) {
      return [m.name, m.studentId, m.grade, m.group, roleNames(m.id).join('/'), m.direction, (m.skills || []).join('/'),
        m.joinDate, { active: '在册', left: '已离会', alumni: '已归档' }[m.status],
        (m.awards || []).length, (m.papers || []).length, (m.openLinks || []).length, attendance(m.id).rate + '%'];
    });
    window.UI.exportCSV('社团成员档案_' + A.d(0) + '.csv',
      ['姓名', '学号', '年级', '社团组别', '社团职务', '方向', '技能标签', '加入时间', '状态', '获奖数', '论文数', '开源数', '出勤率'], rows);
    window.DB.audit('成员管理', '导出成员档案', '全部成员', rows.length + ' 条');
    window.UI.toast('已导出 CSV', 'success');
  }

  window.MODULES = window.MODULES || {};
  window.MODULES.members = MOD;
})();
