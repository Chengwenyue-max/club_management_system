/* ============================================================
 * M10 操作记录 — 操作日志只增不改，导出按权限判定
 * ============================================================ */
(function () {
  'use strict';
  var A = window.APP, esc = A.esc;
  var MOD = { id: 'audit', num: 'M10', title: '操作记录', sub: '操作日志 · 权限变更 · 一键导出' };
  var tab = 'logs', modFilter = '';

  MOD.render = function (el) {
    var D = window.DB.data;
    var permLogs = D.auditLog.filter(function (l) { return l.module === '职务与权限' || l.module === '权限'; });
    var logs = D.auditLog.filter(function (l) { return !modFilter || l.module === modFilter; });
    var mods = [];
    D.auditLog.forEach(function (l) { if (mods.indexOf(l.module) < 0) mods.push(l.module); });
    var exports = D.auditLog.filter(function (l) { return l.action.indexOf('导出') >= 0; }).length;

    el.innerHTML =
      window.UI.pageHead('操作记录', '日志只增不改；所有导出操作按当前角色权限判定并记录。',
        '<span class="badge green">日志只增不改</span>') +
      '<div class="grid grid-4 mb16">' +
        window.UI.statCard('操作日志', D.auditLog.length, '自动记录', '▤', '#2563eb') +
        window.UI.statCard('权限变更', permLogs.length, '含审批', '⚿', '#7c3aed') +
        window.UI.statCard('导出次数', exports, '按权限判定', '↧', '#059669', 'up') +
        window.UI.statCard('当前角色', window.DB.permsOf(D.currentUser).length + ' 项权限', window.DB.me().name, '◈', '#d97706') +
      '</div>' +
      '<div class="tabs">' + [
        ['logs', '操作日志'], ['perms', '权限变更记录'], ['export', '数据导出']
      ].map(function (t) { return '<div class="tab' + (tab === t[0] ? ' active' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</div>'; }).join('') + '</div>' +
      (tab === 'logs' ? logsView(logs, mods) : tab === 'perms' ? permsView(permLogs) : exportView());

    window.UI.on(el, 'click', '[data-tab]', function (e, t) { tab = t.getAttribute('data-tab'); MOD.render(el); });
    var modSel = el.querySelector('#au-mod');
    if (modSel) modSel.addEventListener('change', function (e) { modFilter = e.target.value; MOD.render(el); });
    window.UI.on(el, 'click', '[data-export]', function (e, t) { doExport(t.getAttribute('data-export')); });
  };

  function logsView(logs, mods) {
    return '<div class="filter-bar">' +
      '<div class="field"><label>模块</label><select class="select" id="au-mod"><option value="">全部模块</option>' +
        mods.map(function (m) { return '<option value="' + esc(m) + '"' + (modFilter === m ? ' selected' : '') + '>' + esc(m) + '</option>'; }).join('') + '</select></div>' +
      '<div class="spacer"></div><span class="hint">共 ' + logs.length + ' 条 · 按时间倒序</span></div>' +
      '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>时间</th><th>操作人</th><th>模块</th><th>动作</th><th>对象</th><th>详情</th></tr></thead><tbody>' +
      (logs.length ? logs.map(function (l) {
        return '<tr><td class="mono muted">' + esc(l.time) + '</td><td><b>' + esc(window.DB.member(l.actor).name) + '</b></td>' +
          '<td><span class="badge gray">' + esc(l.module) + '</span></td><td>' + esc(l.action) + '</td>' +
          '<td>' + esc(l.target) + '</td><td class="hint">' + esc(l.detail) + '</td></tr>';
      }).join('') : '<tr><td colspan="6">' + window.UI.empty('暂无日志') + '</td></tr>') +
      '</tbody></table></div></div>';
  }

  function permsView(list) {
    if (!list.length) return '<div class="card">' + window.UI.empty('暂无权限变更记录') + '</div>';
    return '<div class="card card-pad"><div class="timeline">' + list.map(function (l) {
      return '<div class="tl-item"><div class="t">' + esc(l.time) + ' · ' + esc(window.DB.member(l.actor).name) + '</div>' +
        '<div class="c"><b>' + esc(l.action) + '</b> · ' + esc(l.target) + '　<span class="hint">' + esc(l.detail) + '</span></div></div>';
    }).join('') + '</div></div>';
  }

  function exportView() {
    var items = [
      { key: 'members', title: '成员档案清单', desc: '姓名、学号、年级、方向、技能、加入时间、状态与留痕次数', perm: 'member.import', icon: '◈', color: '#2563eb' },
      { key: 'achievements', title: '成员成果清单', desc: '全部成果及审核状态，Excel（CSV）格式', perm: 'data.export', icon: '★', color: '#7c3aed' },
      { key: 'achievements_pdf', title: '成员成果清单（PDF）', desc: '按成员分组的成果汇总，可打印归档', perm: 'data.export', icon: '▤', color: '#059669' },
      { key: 'repos', title: '开源仓库清单', desc: '仓库、负责人、开源状态、License 与版本记录', perm: 'repo.view', icon: '◉', color: '#d97706' },
      { key: 'report', title: '全量数据快照（PDF）', desc: '成员、成果、项目、仓库综合简报', perm: 'data.export', icon: '▣', color: '#0d9488' }
    ];
    return '<div class="hint-box">导出行为将写入审计日志。无对应权限的按钮已禁用，点击会被系统拦截。</div>' +
      '<div class="grid grid-2">' + items.map(function (it) {
        var ok = window.DB.has(it.perm);
        return '<div class="card card-pad"><div class="flex">' +
          '<div class="stat-icon" style="position:static;background:' + it.color + '22;color:' + it.color + '">' + it.icon + '</div>' +
          '<div style="flex:1"><b>' + it.title + '</b><div class="hint">' + it.desc + '</div>' +
          '<div class="hint mono" style="margin-top:4px">所需权限：' + it.perm + '</div></div></div>' +
          '<div class="divider"></div><button class="btn btn-sm ' + (ok ? 'btn-primary' : '') + '" data-export="' + it.key + '"' + (ok ? '' : ' disabled') + '>' +
          (ok ? '立即导出' : '权限不足') + '</button></div>';
      }).join('') + '</div>';
  }

  function doExport(key) {
    var D = window.DB.data;
    var map = {
      members: 'member.import', achievements: 'data.export', achievements_pdf: 'data.export', repos: 'repo.view', report: 'data.export'
    };
    if (!window.DB.require(map[key])) return;
    if (key === 'members') {
      window.UI.exportCSV('社团成员档案_' + A.d(0) + '.csv', ['姓名', '学号', '年级', '方向', '技能', '加入时间', '状态', '留痕数'],
        D.members.map(function (m) { return [m.name, m.studentId, m.grade, m.direction, m.skills.join('/'), m.joinDate, m.status, (m.history || []).length]; }));
    } else if (key === 'achievements') {
      window.UI.exportCSV('成员成果清单_' + A.d(0) + '.csv', ['成员', '类型', '成果名称', '日期', '证明材料', '审核状态', '审核意见'],
        D.achievements.map(function (a) { return [window.DB.member(a.memberId).name, a.type, a.title, a.date, a.proof, a.status, a.reviewComment || '']; }));
    } else if (key === 'achievements_pdf') {
      var by = {};
      D.achievements.filter(function (a) { return a.status === 'approved'; }).forEach(function (a) {
        (by[a.memberId] = by[a.memberId] || []).push(a);
      });
      var html = Object.keys(by).map(function (mid) {
        return '<h3>' + esc(window.DB.member(mid).name) + '</h3><table><tr><th>类型</th><th>成果</th><th>日期</th><th>证明</th></tr>' +
          by[mid].map(function (a) { return '<tr><td>' + a.type + '</td><td>' + esc(a.title) + '</td><td>' + a.date + '</td><td>' + esc(a.proof) + '</td></tr>'; }).join('') + '</table>';
      }).join('');
      window.UI.exportPDF('社团成员成果清单', html || '<p>暂无已认证成果</p>');
    } else if (key === 'repos') {
      window.UI.exportCSV('开源仓库清单_' + A.d(0) + '.csv', ['仓库', '负责人', '语言', '技术栈', '开源状态', 'License', '版本数', '更新时间', '归档'],
        D.repos.map(function (r) { return [r.name, window.DB.member(r.ownerId).name, r.language, r.tech.join('/'), r.openStatus, r.license, (r.versions || []).length, r.updatedAt, r.archived ? '是' : '否']; }));
    } else if (key === 'report') {
      window.UI.exportPDF('社团数据全量快照',
        '<h3>成员概况</h3><table><tr><th>指标</th><th>数值</th></tr><tr><td>在册</td><td>' + D.members.filter(function (m) { return m.status === 'active'; }).length + '</td></tr>' +
        '<tr><td>总档案</td><td>' + D.members.length + '</td></tr></table>' +
        '<h3>项目</h3><table><tr><th>项目</th><th>负责人</th><th>状态</th></tr>' + D.projects.map(function (p) {
          return '<tr><td>' + esc(p.name) + '</td><td>' + esc(window.DB.member(p.leaderId).name) + '</td><td>' + p.status + '</td></tr>'; }).join('') + '</table>' +
        '<h3>开源仓库</h3><table><tr><th>仓库</th><th>负责人</th><th>状态</th></tr>' + D.repos.map(function (r) {
          return '<tr><td>' + esc(r.name) + '</td><td>' + esc(window.DB.member(r.ownerId).name) + '</td><td>' + r.openStatus + '</td></tr>'; }).join('') + '</table>');
    }
    window.DB.audit('操作记录', '导出数据', key, '导出格式 ' + (key.indexOf('pdf') >= 0 || key === 'report' ? 'PDF' : 'CSV'));
    window.UI.toast('导出已开始', 'success');
    setTimeout(function () { MOD.render(document.getElementById('content')); }, 100);
  }

  window.MODULES = window.MODULES || {};
  window.MODULES.audit = MOD;
})();
