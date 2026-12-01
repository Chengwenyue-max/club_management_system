/* ============================================================
 * M4 成果与荣誉 — 竞赛/论文/专利/开源/实习就业，须关联证明，审核计入统计
 * ============================================================ */
(function () {
  'use strict';
  var A = window.APP, esc = A.esc;
  var MOD = { id: 'achievements', num: 'M4', title: '成果与荣誉', sub: '竞赛 · 论文 · 专利 · 开源 · 实习就业' };
  var filter = { type: '', status: '' };
  var TYPES = ['竞赛获奖', '论文', '专利', '开源仓库', '实习就业'];

  MOD.render = function (el) {
    var D = window.DB.data;
    var approved = D.achievements.filter(function (a) { return a.status === 'approved'; });
    var pending = D.achievements.filter(function (a) { return a.status === 'pending'; });
    var list = D.achievements.filter(function (a) {
      if (filter.type && a.type !== filter.type) return false;
      if (filter.status && a.status !== filter.status) return false;
      return true;
    });

    el.innerHTML =
      window.UI.pageHead('成果与荣誉', '成果须关联证明材料；审核通过后才计入统计与个人档案。',
        '<button class="btn" id="a-export">导出成果清单</button>' +
        '<button class="btn btn-primary" id="a-add">+ 登记成果</button>') +
      '<div class="grid grid-4 mb16">' +
        window.UI.statCard('已认证成果', approved.length, '审核通过计入', '★', '#059669', 'up') +
        window.UI.statCard('待审核', pending.length, '需审核', '◷', '#d97706') +
        window.UI.statCard('竞赛获奖', approved.filter(function (a) { return a.type === '竞赛获奖'; }).length, '已认证', '◆', '#2563eb') +
        window.UI.statCard('专利 / 论文', approved.filter(function (a) { return a.type === '专利' || a.type === '论文'; }).length, '已认证', '▤', '#7c3aed') +
      '</div>' +
      '<div class="grid grid-2 mb16">' +
        '<div class="card card-pad"><div class="card-head" style="padding:0 0 10px"><h3>成果类型分布</h3><span class="sub">仅统计审核通过</span></div>' +
          window.UI.donut(TYPES.map(function (t, i) {
            return { label: t, value: approved.filter(function (a) { return a.type === t; }).length,
              color: ['#2563eb', '#7c3aed', '#059669', '#d97706', '#0d9488'][i] };
          }), 124) + '</div>' +
        '<div class="card card-pad"><div class="card-head" style="padding:0 0 10px"><h3>成员产出 TOP</h3><span class="sub">已认证</span></div>' +
          window.UI.barChart((function () {
            var cnt = {};
            approved.forEach(function (a) { cnt[a.memberId] = (cnt[a.memberId] || 0) + 1; });
            return Object.keys(cnt).map(function (k) { return { label: window.DB.member(k).name, value: cnt[k], color: '#7c3aed' }; })
              .sort(function (x, y) { return y.value - x.value; }).slice(0, 6);
          })()) + '</div>' +
      '</div>' +
      '<div class="filter-bar">' +
        '<div class="field"><label>类型</label><select class="select" id="af-type"><option value="">全部</option>' +
          TYPES.map(function (t) { return '<option' + (filter.type === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>审核状态</label><select class="select" id="af-status"><option value="">全部</option>' +
          '<option value="approved"' + (filter.status === 'approved' ? ' selected' : '') + '>已通过</option>' +
          '<option value="pending"' + (filter.status === 'pending' ? ' selected' : '') + '>待审核</option>' +
          '<option value="rejected"' + (filter.status === 'rejected' ? ' selected' : '') + '>已驳回</option></select></div>' +
        '<div class="spacer"></div><span class="hint">共 ' + list.length + ' 条</span>' +
      '</div>' +
      '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>成员</th><th>类型</th><th>成果名称</th><th>日期</th><th>证明材料</th><th>审核状态</th><th>操作</th>' +
      '</tr></thead><tbody>' +
        (list.length ? list.map(function (a, i) {
          return '<tr><td><div class="flex">' + window.UI.avatar(window.DB.member(a.memberId), 26) + '<b>' + esc(window.DB.member(a.memberId).name) + '</b></div></td>' +
            '<td><span class="badge purple">' + esc(a.type) + '</span></td>' +
            '<td class="name-cell">' + esc(a.title) + '</td><td class="muted">' + esc(a.date) + '</td>' +
            '<td>' + (a.proof ? '<span class="badge blue">附件：' + esc(a.proof) + '</span>' : '<span class="badge red">缺少证明</span>') + '</td>' +
            '<td>' + window.UI.statusBadge(a.status) + '</td>' +
            '<td><div class="actions">' +
              (a.status === 'pending' && window.DB.has('ach.audit') ? '<button class="btn btn-sm btn-primary" data-audit="' + D.achievements.indexOf(a) + '">审核</button>' : '') +
              '<button class="btn btn-sm" data-detail="' + D.achievements.indexOf(a) + '">详情</button></div></td></tr>';
        }).join('') : '<tr><td colspan="7">' + window.UI.empty('暂无成果记录') + '</td></tr>') +
      '</tbody></table></div></div>';

    el.querySelector('#af-type').addEventListener('change', function (e) { filter.type = e.target.value; MOD.render(el); });
    el.querySelector('#af-status').addEventListener('change', function (e) { filter.status = e.target.value; MOD.render(el); });
    el.querySelector('#a-add').addEventListener('click', function () { addForm(); });
    el.querySelector('#a-export').addEventListener('click', function () { if (window.DB.require('data.export')) exportList(); });
    window.UI.on(el, 'click', '[data-audit]', function (e, t) {
      if (window.DB.require('ach.audit')) audit(+t.getAttribute('data-audit'));
    });
    window.UI.on(el, 'click', '[data-detail]', function (e, t) { detail(+t.getAttribute('data-detail')); });
  };

  function addForm() {
    var D = window.DB.data;
    window.UI.modal({
      title: '登记成果',
      body: '<div class="hint-box">证明材料为必填项。提交后进入审核，审核通过才计入统计。</div>' +
        '<div class="form-grid">' +
          window.UI.field('成员', '<select class="select" id="n-member">' + D.members.map(function (m) {
            return '<option value="' + m.id + '">' + esc(m.name) + '</option>'; }).join('') + '</select>') +
          window.UI.field('成果类型', '<select class="select" id="n-type">' + TYPES.map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select>') +
        '</div>' +
        window.UI.field('成果名称', '<input class="input" id="n-title" placeholder="如：蓝桥杯省一等奖">') +
        '<div class="form-grid">' +
          window.UI.field('取得日期', '<input class="input" type="date" id="n-date" value="' + A.d(0) + '">') +
          window.UI.field('证明材料（文件名或链接，必填）', '<input class="input" id="n-proof" placeholder="如：获奖证书.pdf">') +
        '</div>' +
        window.UI.field('备注', '<textarea class="textarea" id="n-note" placeholder="可选"></textarea>'),
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="n-ok">提交审核</button>',
      onOpen: function (m, close) {
        m.querySelector('#n-ok').addEventListener('click', function () {
          var title = m.querySelector('#n-title').value.trim();
          var proof = m.querySelector('#n-proof').value.trim();
          if (!title) { window.UI.toast('请填写成果名称', 'warn'); return; }
          if (!proof) { window.UI.toast('成果必须关联证明材料', 'error'); return; }
          var mid = m.querySelector('#n-member').value;
          D.achievements.push({ id: A.uid('a'), memberId: mid, type: m.querySelector('#n-type').value, title: title,
            date: m.querySelector('#n-date').value, proof: proof, note: m.querySelector('#n-note').value.trim(), status: 'pending' });
          window.DB.save(); window.DB.audit('成果与荣誉', '登记成果', window.DB.member(mid).name + ' · ' + title, '证明材料 ' + proof);
          window.DB.notify('新成果待审核：' + title, '成果', 'm5');
          close(); window.UI.toast('已提交审核', 'success'); window.App.refresh();
        });
      }
    });
  }

  function audit(i) {
    var a = window.DB.data.achievements[i];
    window.UI.reviewModal({
      title: '成果审核 · ' + a.title,
      hint: '证明材料：' + a.proof + '。审核通过后该成果计入统计与个人档案。',
      info: '<div class="hint" style="margin-bottom:12px">' + esc(window.DB.member(a.memberId).name) + ' · ' + esc(a.type) + ' · ' + esc(a.date) + '</div>',
      onSubmit: function (result, comment) {
        a.status = result; a.reviewComment = comment; a.reviewBy = window.DB.data.currentUser;
        window.DB.save(); window.DB.audit('成果与荣誉', '成果审核', a.title, (result === 'approved' ? '通过' : '不通过') + '：' + comment);
        window.DB.notify('成果「' + a.title + '」审核' + (result === 'approved' ? '通过' : '未通过'), '成果', a.memberId);
        window.UI.toast('审核已提交', 'success'); window.App.refresh();
      }
    });
  }

  function detail(i) {
    var a = window.DB.data.achievements[i];
    window.UI.modal({
      title: '成果详情',
      body: '<dl class="desc"><dt>成员</dt><dd>' + esc(window.DB.member(a.memberId).name) + '</dd>' +
        '<dt>类型</dt><dd>' + esc(a.type) + '</dd><dt>成果名称</dt><dd>' + esc(a.title) + '</dd>' +
        '<dt>取得日期</dt><dd>' + esc(a.date) + '</dd><dt>证明材料</dt><dd>' + esc(a.proof || '无') + '</dd>' +
        '<dt>审核状态</dt><dd>' + window.UI.statusBadge(a.status) + '</dd>' +
        '<dt>审核意见</dt><dd>' + esc(a.reviewComment || '-') + '</dd>' +
        '<dt>备注</dt><dd>' + esc(a.note || '-') + '</dd></dl>'
    });
  }

  function exportList() {
    var rows = window.DB.data.achievements.map(function (a) {
      return [window.DB.member(a.memberId).name, a.type, a.title, a.date, a.proof,
        { approved: '已通过', pending: '待审核', rejected: '已驳回' }[a.status], a.reviewComment || ''];
    });
    window.UI.exportCSV('社团成果清单_' + A.d(0) + '.csv', ['成员', '类型', '成果名称', '日期', '证明材料', '审核状态', '审核意见'], rows);
    window.DB.audit('成果与荣誉', '导出成果清单', '全部成果', rows.length + ' 条');
    window.UI.toast('已导出 CSV', 'success');
  }

  window.MODULES = window.MODULES || {};
  window.MODULES.achievements = MOD;
})();
