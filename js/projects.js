/* ============================================================
 * M6 项目协作 — 立项/成员角色/里程碑/进度看板/结项归档
 * ============================================================ */
(function () {
  'use strict';
  var A = window.APP, esc = A.esc;
  var MOD = { id: 'projects', num: 'M6', title: '项目协作', sub: '立项 · 分组 · 里程碑 · 进度看板 · 结项归档' };
  var tab = 'active';

  function milestoneRate(p) {
    return p.milestones.length ? Math.round(p.milestones.filter(function (m) { return m.done; }).length / p.milestones.length * 100) : 0;
  }

  MOD.render = function (el) {
    var D = window.DB.data;
    var list = D.projects.filter(function (p) {
      if (tab === 'active') return p.status === 'active';
      if (tab === 'archived') return p.status === 'archived';
      return true;
    });
    var active = D.projects.filter(function (p) { return p.status === 'active'; });
    var doneMs = D.projects.reduce(function (s, p) { return s + p.milestones.filter(function (m) { return m.done; }).length; }, 0);
    var allMs = D.projects.reduce(function (s, p) { return s + p.milestones.length; }, 0);

    el.innerHTML =
      window.UI.pageHead('项目协作', '每个项目必须有负责人与交付物清单；结项后归档保留全部记录。',
        '<button class="btn btn-primary" id="j-add">+ 项目立项</button>') +
      '<div class="grid grid-4 mb16">' +
        window.UI.statCard('进行中项目', active.length, '在推进', '◈', '#2563eb', 'up') +
        window.UI.statCard('已归档', D.projects.filter(function (p) { return p.status === 'archived'; }).length, '结项保留', '▣', '#7c3aed') +
        window.UI.statCard('里程碑完成', doneMs + '/' + allMs, '全部项目', '✓', '#059669') +
        window.UI.statCard('参与人次', D.projects.reduce(function (s, p) { return s + p.members.length; }, 0), '含重复参与', '●', '#d97706') +
      '</div>' +
      '<div class="tabs">' + [
        ['active', '进行中'], ['archived', '已归档'], ['all', '全部项目']
      ].map(function (t) { return '<div class="tab' + (tab === t[0] ? ' active' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</div>'; }).join('') + '</div>' +
      '<div class="grid grid-2">' + (list.length ? list.map(function (p) {
        var r = milestoneRate(p);
        return '<div class="card card-pad">' +
          '<div class="flex wrap"><h3 style="font-size:14px;margin:0">' + esc(p.name) + '</h3><div class="spacer"></div>' +
          '<span class="badge ' + (p.status === 'active' ? 'green' : 'gray') + '">' + (p.status === 'active' ? '进行中' : '已归档') + '</span></div>' +
          '<div class="hint" style="margin:8px 0">负责人：<b style="color:var(--text)">' + esc(window.DB.member(p.leaderId).name) + '</b>　|　成员 ' + p.members.length + ' 人　|　交付物 ' + p.deliverables.length + ' 项</div>' +
          '<div class="flex wrap" style="margin-bottom:10px">' + p.members.map(function (mm) {
            return '<span class="badge ' + (mm.role === '负责人' ? 'blue' : 'gray') + '">' + esc(window.DB.member(mm.id).name) + ' · ' + esc(mm.role) + '</span>';
          }).join('') + '</div>' +
          '<div class="flex" style="justify-content:space-between;font-size:11px"><span class="hint">里程碑进度</span><b>' + r + '%</b></div>' +
          '<div class="progress ' + (r === 100 ? 'green' : '') + '"><i style="width:' + r + '%"></i></div>' +
          '<div class="hint" style="margin-top:8px">下一步：' + esc((p.milestones.find(function (m) { return !m.done; }) || { name: '全部完成' }).name) + '</div>' +
          '<div class="divider"></div><div class="flex"><button class="btn btn-sm btn-primary" data-detail="' + p.id + '">查看看板</button>' +
          (p.status === 'active' ? '<button class="btn btn-sm" data-archive="' + p.id + '">结项归档</button>' : '') + '</div></div>';
      }).join('') : '<div class="card">' + window.UI.empty('暂无项目') + '</div>') + '</div>';

    window.UI.on(el, 'click', '[data-tab]', function (e, t) { tab = t.getAttribute('data-tab'); MOD.render(el); });
    el.querySelector('#j-add').addEventListener('click', function () { if (window.DB.require('project.manage')) addForm(); });
    window.UI.on(el, 'click', '[data-detail]', function (e, t) { detail(t.getAttribute('data-detail')); });
    window.UI.on(el, 'click', '[data-archive]', function (e, t) {
      if (window.DB.require('project.manage')) archive(t.getAttribute('data-archive'));
    });
  };

  function addForm() {
    var D = window.DB.data;
    window.UI.modal({
      title: '项目立项',
      wide: true,
      body: '<div class="hint-box">立项时必须指定负责人，并填写交付物清单。</div>' +
        window.UI.field('项目名称', '<input class="input" id="p-name" placeholder="如：校园助手小程序 2.0">') +
        '<div class="form-grid">' +
          window.UI.field('负责人', '<select class="select" id="p-leader">' + D.members.filter(function (m) { return m.status === 'active'; }).map(function (m) {
            return '<option value="' + m.id + '">' + esc(m.name) + '</option>'; }).join('') + '</select>') +
          window.UI.field('计划里程碑（逗号分隔）', '<input class="input" id="p-ms" placeholder="需求评审，原型定稿，开发联调，上线">') +
        '</div>' +
        window.UI.field('成员与角色（每行：成员ID 角色；可从成员管理查看学号）',
          '<textarea class="textarea" id="p-members" placeholder="m6 前端&#10;m7 设计"></textarea>') +
        window.UI.field('交付物清单（逗号分隔，必填）', '<input class="input" id="p-deliver" placeholder="APK 安装包，接口文档，部署手册">'),
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="p-ok">立项</button>',
      onOpen: function (m, close) {
        m.querySelector('#p-ok').addEventListener('click', function () {
          var name = m.querySelector('#p-name').value.trim();
          var deliver = m.querySelector('#p-deliver').value.trim();
          if (!name) { window.UI.toast('请填写项目名称', 'warn'); return; }
          if (!deliver) { window.UI.toast('必须填写交付物清单', 'error'); return; }
          var leader = m.querySelector('#p-leader').value;
          var members = [{ id: leader, role: '负责人' }];
          m.querySelector('#p-members').value.split(/\r?\n/).filter(function (x) { return x.trim(); }).forEach(function (ln) {
            var pr = ln.trim().split(/\s+/);
            if (pr.length >= 2 && D.members.some(function (x) { return x.id === pr[0]; })) members.push({ id: pr[0], role: pr.slice(1).join(' ') });
          });
          var ms = m.querySelector('#p-ms').value.split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean).map(function (n) {
            return { name: n, done: false, date: A.d(30) };
          });
          D.projects.push({ id: A.uid('p'), name: name, leaderId: leader, members: members, milestones: ms,
            board: { todo: [], doing: [], done: [] }, deliverables: deliver.split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean), status: 'active' });
          window.DB.save(); window.DB.audit('项目协作', '项目立项', name, '负责人 ' + window.DB.member(leader).name);
          window.UI.toast('项目已立项', 'success'); close(); window.App.refresh();
        });
      }
    });
  }

  function detail(id) {
    var p = window.DB.data.projects.find(function (x) { return x.id === id; });
    window.UI.modal({
      title: '项目看板 · ' + p.name,
      wide: true,
      body: '<div class="flex wrap mb16"><span class="badge ' + (p.status === 'active' ? 'green' : 'gray') + '">' + (p.status === 'active' ? '进行中' : '已归档') + '</span>' +
        '<span class="badge blue">负责人 ' + esc(window.DB.member(p.leaderId).name) + '</span><div class="spacer"></div><span class="hint">里程碑 ' + milestoneRate(p) + '%</span></div>' +
        '<div class="grid grid-2">' +
          '<div><div class="section-title" style="margin-top:0">里程碑</div>' +
            (p.milestones.length ? '<div class="timeline">' + p.milestones.map(function (ms, i) {
              return '<div class="tl-item"><div class="t">' + esc(ms.date) + ' · ' + (ms.done ? '已完成' : '待完成') + '</div>' +
                '<div class="c"><b>' + esc(ms.name) + '</b> ' + (p.status === 'active' ?
                  '<button class="btn btn-sm ' + (ms.done ? '' : 'btn-success') + '" data-ms="' + i + '">' + (ms.done ? '撤销' : '完成') + '</button>' : '') + '</div></div>';
            }).join('') + '</div>' : '<div class="hint">暂无里程碑</div>') +
            '<div class="section-title">交付物清单</div><div class="flex wrap">' +
            p.deliverables.map(function (d) { return '<span class="badge teal">' + esc(d) + '</span>'; }).join('') + '</div></div>' +
          '<div><div class="section-title" style="margin-top:0">成员与角色</div>' +
            '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>成员</th><th>角色</th></tr></thead><tbody>' +
            p.members.map(function (mm) { return '<tr><td>' + esc(window.DB.member(mm.id).name) + '</td><td><span class="badge blue">' + esc(mm.role) + '</span></td></tr>'; }).join('') +
            '</tbody></table></div></div></div>' +
        '</div>' +
        '<div class="section-title">进度看板' + (p.status === 'active' ? '（点击卡片可移动）' : '（只读）') + '</div>' +
        '<div class="kanban">' + [['todo', '待办', 'amber'], ['doing', '进行中', 'blue'], ['done', '已完成', 'green']].map(function (col) {
          return '<div class="kanban-col"><h4>' + col[1] + ' <span class="badge ' + col[2] + '">' + (p.board[col[0]] || []).length + '</span></h4>' +
            (p.board[col[0]] || []).map(function (item, i) {
              return '<div class="kanban-card" ' + (p.status === 'active' ? 'data-card="' + col[0] + ':' + i + '" style="cursor:pointer"' : '') + '>' + esc(item) + '</div>';
            }).join('') + (p.status === 'active' ? '<button class="btn btn-sm" data-addcard="' + col[0] + '" style="width:100%;margin-top:4px">+ 添加</button>' : '') + '</div>';
        }).join('') + '</div>',
      foot: (p.status === 'active' && window.DB.has('project.manage') ? '<button class="btn btn-success" id="d-archive">结项归档</button>' : '') +
        '<button class="btn" data-close>关闭</button>',
      onOpen: function (m, close) {
        window.UI.on(m, 'click', '[data-ms]', function (e, t) {
          if (!window.DB.require('project.manage')) return;
          var i = +t.getAttribute('data-ms');
          p.milestones[i].done = !p.milestones[i].done;
          window.DB.save(); window.DB.audit('项目协作', '里程碑更新', p.name, p.milestones[i].name + ' → ' + (p.milestones[i].done ? '完成' : '待完成'));
          window.UI.toast('里程碑已更新', 'success'); close(); detail(id);
        });
        window.UI.on(m, 'click', '[data-card]', function (e, t) {
          if (!window.DB.require('project.manage')) return;
          var parts = t.getAttribute('data-card').split(':');
          var from = parts[0], i = +parts[1];
          var order = ['todo', 'doing', 'done'];
          var next = order[(order.indexOf(from) + 1) % 3];
          var item = p.board[from].splice(i, 1)[0];
          p.board[next].push(item);
          window.DB.save(); close(); detail(id);
        });
        window.UI.on(m, 'click', '[data-addcard]', function (e, t) {
          if (!window.DB.require('project.manage')) return;
          var col = t.getAttribute('data-addcard');
          window.UI.modal({
            title: '添加看板任务',
            body: window.UI.field('任务名称', '<input class="input" id="k-name">'),
            foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="k-ok">添加</button>',
            onOpen: function (m2, c2) {
              m2.querySelector('#k-ok').addEventListener('click', function () {
                var v = m2.querySelector('#k-name').value.trim();
                if (!v) return;
                p.board[col].push(v);
                window.DB.save(); c2(); close(); detail(id);
              });
            }
          });
        });
        var ar = m.querySelector('#d-archive');
        if (ar) ar.addEventListener('click', function () { close(); archive(id); });
      }
    });
  }

  function archive(id) {
    var p = window.DB.data.projects.find(function (x) { return x.id === id; });
    window.UI.confirm('结项归档', '归档后项目转为只读，保留里程碑与看板历史。确认继续？', function () {
      p.status = 'archived';
      window.DB.save(); window.DB.audit('项目协作', '结项归档', p.name, '只读归档');
      window.UI.toast('项目已归档', 'success'); window.App.refresh();
    });
  }

  window.MODULES = window.MODULES || {};
  window.MODULES.projects = MOD;
})();
