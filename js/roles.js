/* ============================================================
 * M3 职务与分工 — 七类职务 / 权限点绑定 / 越权拦截 / 变更审批留痕
 * ============================================================ */
(function () {
  'use strict';
  var A = window.APP, esc = A.esc;
  var MOD = { id: 'roles', num: 'M3', title: '职务与分工', sub: '七类职务 · 角色权限绑定 · 变更审批' };
  var tab = 'matrix';

  function roleName(id) {
    var r = A.ROLE_DEFS.find(function (x) { return x.id === id; });
    return r ? r.name : id;
  }

  MOD.render = function (el) {
    var D = window.DB.data;
    var pend = D.roleRequests.filter(function (r) { return r.status === 'pending'; });

    el.innerHTML =
      window.UI.pageHead('职务与分工', '七类职务可设置与调整；角色—权限点绑定；职务变更须审批并留痕。',
        '<button class="btn" id="p-doc">权限说明</button>' +
        '<button class="btn btn-primary" id="p-add">发起职务变更</button>') +
      '<div class="grid grid-4 mb16">' +
        window.UI.statCard('职务类别', A.ROLE_DEFS.length, '固定七类', '◈', '#2563eb') +
        window.UI.statCard('权限点', A.PERMISSIONS.length, '可绑定', '⚿', '#7c3aed') +
        window.UI.statCard('已授权记录', D.roleBindings.filter(function (r) { return r.status === 'approved'; }).length, '生效中', '✓', '#059669', 'up') +
        window.UI.statCard('待审批', pend.length, '需管理员处理', '◷', '#d97706') +
      '</div>' +
      '<div class="hint-box">硬性规则：<b>同一人不得兼任「财务专员」与「财务监督专员」</b>；所有职务变更须经审批，审批结果与操作人写入审计日志，日志只增不改。</div>' +
      '<div class="tabs">' + [
        ['matrix', '角色—权限矩阵'], ['holders', '成员任职'], ['approval', '变更审批'], ['logs', '变更留痕']
      ].map(function (t) {
        return '<div class="tab' + (tab === t[0] ? ' active' : '') + '" data-tab="' + t[0] + '">' + t[1] +
          (t[0] === 'approval' && pend.length ? ' <span class="badge amber">' + pend.length + '</span>' : '') + '</div>';
      }).join('') + '</div>' +
      (tab === 'matrix' ? matrixView() : tab === 'holders' ? holdersView() : tab === 'approval' ? approvalView() : logsView());

    window.UI.on(el, 'click', '[data-tab]', function (e, t) { tab = t.getAttribute('data-tab'); MOD.render(el); });
    el.querySelector('#p-add').addEventListener('click', function () { if (window.DB.require('role.view')) changeForm(); });
    el.querySelector('#p-doc').addEventListener('click', function () {
      window.UI.modal({
        title: '权限点说明',
        wide: true,
        body: '<div class="hint-box">越权操作会被系统拦截，并记录一次「越权拦截尝试」到审计日志。可在左侧切换当前登录成员体验不同权限。</div>' +
          '<div class="grid grid-2">' + A.ROLE_DEFS.map(function (r) {
            return '<div class="card card-pad"><div class="flex"><span class="badge" style="color:' + r.color + ';border-color:' + r.color + '55">' + r.name + '</span>' +
              '<span class="hint">' + r.perms.length + ' 项权限</span></div><div style="margin-top:8px">' +
              r.perms.map(function (p) {
                var x = A.PERMISSIONS.find(function (q) { return q.id === p; });
                return '<span class="tag">' + esc(x ? x.name : p) + '</span>';
              }).join('') + '</div></div>';
          }).join('') + '</div>'
      });
    });
    window.UI.on(el, 'click', '[data-approve]', function (e, t) {
      if (window.DB.require('role.change')) approve(t.getAttribute('data-approve'), true);
    });
    window.UI.on(el, 'click', '[data-reject]', function (e, t) {
      if (window.DB.require('role.change')) approve(t.getAttribute('data-reject'), false);
    });
    window.UI.on(el, 'click', '[data-adjust]', function (e, t) {
      if (window.DB.require('role.view')) changeForm(t.getAttribute('data-adjust'));
    });
  };

  function matrixView() {
    var roles = A.ROLE_DEFS;
    return '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th style="min-width:150px">权限点</th>' +
      roles.map(function (r) { return '<th style="text-align:center;min-width:82px"><span class="badge" style="color:' + r.color + '">' + r.name + '</span></th>'; }).join('') + '</tr></thead><tbody>' +
      A.PERMISSIONS.map(function (p) {
        return '<tr><td><b>' + esc(p.name) + '</b><div class="hint mono">' + p.id + '</div></td>' +
          roles.map(function (r) {
            var has = r.perms.indexOf(p.id) >= 0;
            return '<td style="text-align:center">' + (has ? '<span style="color:var(--success);font-weight:800">✓</span>' : '<span style="color:var(--border-strong)">—</span>') + '</td>';
          }).join('') + '</tr>';
      }).join('') + '</tbody></table></div></div>';
  }

  function holdersView() {
    var D = window.DB.data;
    return '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>成员</th><th>当前职务</th><th>授权时间</th><th>授权人</th><th>状态</th><th>操作</th></tr></thead><tbody>' +
      D.roleBindings.map(function (b, i) {
        return '<tr><td><div class="flex">' + window.UI.avatar(window.DB.member(b.memberId), 26) + '<b>' + esc(window.DB.member(b.memberId).name) + '</b></div></td>' +
          '<td><span class="badge blue">' + roleName(b.roleId) + '</span></td><td class="muted">' + esc(b.time) + '</td><td class="muted">' + esc(b.by === '系统' ? '系统' : window.DB.member(b.by).name) + '</td>' +
          '<td>' + window.UI.statusBadge(b.status) + '</td><td>' + (b.status === 'approved' ? '<button class="btn btn-sm" data-adjust="' + i + '">调整 / 撤销</button>' : '<span class="hint">待审批</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
  }

  function approvalView() {
    var D = window.DB.data;
    var list = D.roleRequests.filter(function (r) { return r.status === 'pending'; });
    if (!list.length) return '<div class="card">' + window.UI.empty('暂无待审批的职务变更') + '</div>';
    return '<div class="grid grid-2">' + list.map(function (r) {
      return '<div class="card card-pad"><div class="flex"><b>' + esc(window.DB.member(r.memberId).name) + '</b>' +
        '<span class="badge amber">待审批</span><div class="spacer"></div><span class="hint">' + esc(r.time) + '</span></div>' +
        '<div style="margin:12px 0;font-size:13px">' + esc(r.from ? roleName(r.from) + ' → ' : '新增 ') + '<b style="color:var(--primary)">' + roleName(r.roleId) + '</b></div>' +
        '<div class="hint">申请人：' + esc(window.DB.member(r.by).name) + '　|　理由：' + esc(r.reason) + '</div>' +
        (r.conflict ? '<div class="badge red" style="margin-top:8px">冲突：' + esc(r.conflict) + '</div>' : '') +
        '<div class="divider"></div><div class="flex"><button class="btn btn-success btn-sm" data-approve="' + r.id + '">批准</button>' +
        '<button class="btn btn-danger btn-sm" data-reject="' + r.id + '">驳回</button></div></div>';
    }).join('') + '</div>';
  }

  function logsView() {
    var list = window.DB.data.auditLog.filter(function (l) { return l.module === '职务与分工' || l.module === '权限'; });
    if (!list.length) return '<div class="card">' + window.UI.empty('暂无变更记录') + '</div>';
    return '<div class="card card-pad"><div class="timeline">' + list.map(function (l) {
      return '<div class="tl-item"><div class="t">' + esc(l.time) + ' · ' + esc(window.DB.member(l.actor).name) + '</div>' +
        '<div class="c"><b>' + esc(l.action) + '</b> · ' + esc(l.target) + '　<span class="hint">' + esc(l.detail) + '</span></div></div>';
    }).join('') + '</div></div>';
  }

  function changeForm(memberId) {
    var D = window.DB.data;
    var mId = memberId || '';
    window.UI.modal({
      title: '发起职务变更',
      body: '<div class="hint-box">提交后进入审批流程，经批准后生效并写入审计日志。系统会拦截财务专员与财务监督专员兼任。</div>' +
        window.UI.field('成员', '<select class="select" id="r-member"><option value="">请选择成员</option>' +
          D.members.map(function (m) { return '<option value="' + m.id + '"' + (m.id === mId ? ' selected' : '') + '>' + esc(m.name) + '（' + esc(m.studentId) + '）</option>'; }).join('') + '</select>') +
        '<div class="form-grid">' +
          window.UI.field('变更类型', '<select class="select" id="r-type"><option value="add">新增职务</option><option value="remove">撤销职务</option></select>') +
          window.UI.field('目标职务', '<select class="select" id="r-role">' + A.ROLE_DEFS.map(function (r) { return '<option value="' + r.id + '">' + r.name + '</option>'; }).join('') + '</select>') +
        '</div>' +
        window.UI.field('变更理由', '<textarea class="textarea" id="r-reason" placeholder="请说明变更原因"></textarea>'),
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="r-ok">提交审批</button>',
      onOpen: function (m, close) {
        m.querySelector('#r-ok').addEventListener('click', function () {
          var mid = m.querySelector('#r-member').value;
          var type = m.querySelector('#r-type').value;
          var roleId = m.querySelector('#r-role').value;
          var reason = m.querySelector('#r-reason').value.trim() || '职务调整';
          if (!mid) { window.UI.toast('请选择成员', 'warn'); return; }
          // 冲突校验
          var current = window.DB.rolesOf(mid);
          var conflict = '';
          if (type === 'add') {
            if (roleId === 'finance' && current.indexOf('finance_audit') >= 0) conflict = '该成员已担任财务监督专员';
            if (roleId === 'finance_audit' && current.indexOf('finance') >= 0) conflict = '该成员已担任财务专员';
          }
          var from = current.indexOf(roleId) >= 0 ? roleId : (current.length ? current[0] : '');
          D.roleRequests.push({ id: A.uid('rq'), memberId: mid, roleId: roleId, from: from, type: type,
            reason: reason, by: D.currentUser, time: A.ts(), status: 'pending', conflict: conflict });
          window.DB.save(); window.DB.audit('职务与分工', '发起职务变更', window.DB.member(mid).name + ' → ' + roleName(roleId), reason);
          window.DB.notify('职务变更申请待审批：' + window.DB.member(mid).name, '审批', 'm1');
          close(); window.UI.toast(conflict ? '已提交，但存在兼任冲突：' + conflict : '已提交审批', conflict ? 'warn' : 'success');
          tab = 'approval'; window.App.refresh();
        });
      }
    });
  }

  function approve(id, ok) {
    var D = window.DB.data;
    var req = D.roleRequests.find(function (r) { return r.id === id; });
    if (!req) return;
    window.UI.modal({
      title: ok ? '批准职务变更' : '驳回职务变更',
      body: '<div class="hint-box">申请人：' + esc(window.DB.member(req.memberId).name) + ' → ' + roleName(req.roleId) + '</div>' +
        window.UI.field(ok ? '批准说明' : '驳回理由', '<textarea class="textarea" id="a-note" placeholder="请填写说明"></textarea>'),
      foot: '<button class="btn" data-close>取消</button><button class="btn ' + (ok ? 'btn-success' : 'btn-danger') + '" id="a-ok">确认' + (ok ? '批准' : '驳回') + '</button>',
      onOpen: function (m, close) {
        m.querySelector('#a-ok').addEventListener('click', function () {
          var note = m.querySelector('#a-note').value.trim() || (ok ? '审批通过' : '审批驳回');
          req.status = ok ? 'approved' : 'rejected'; req.reviewNote = note; req.reviewer = D.currentUser; req.reviewTime = A.ts();
          if (ok) {
            if (req.conflict) { window.UI.toast('存在兼任冲突，无法批准', 'error'); return; }
            if (req.type === 'remove') {
              D.roleBindings = D.roleBindings.filter(function (b) { return !(b.memberId === req.memberId && b.roleId === req.roleId); });
            } else {
              D.roleBindings.push({ memberId: req.memberId, roleId: req.roleId, status: 'approved', time: A.d(0), by: D.currentUser });
            }
          }
          window.DB.save();
          window.DB.audit('职务与分工', ok ? '审批通过' : '审批驳回', window.DB.member(req.memberId).name + ' → ' + roleName(req.roleId), note);
          window.DB.notify('职务变更申请已' + (ok ? '批准' : '驳回'), '审批', req.memberId);
          close(); window.UI.toast('已' + (ok ? '批准' : '驳回'), 'success'); window.App.refresh();
        });
      }
    });
  }

  window.MODULES = window.MODULES || {};
  window.MODULES.roles = MOD;
})();
