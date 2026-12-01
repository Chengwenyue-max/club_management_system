/* ============================================================
 * M7 导师与机会 — 导师标签/双选匹配/内推名额/实习岗位库
 * ============================================================ */
(function () {
  'use strict';
  var A = window.APP, esc = A.esc;
  var MOD = { id: 'mentors', num: 'M7', title: '导师与机会', sub: '导师库 · 双选匹配 · 内推名额 · 实习岗位' };
  var tab = 'mentors';

  MOD.render = function (el) {
    var D = window.DB.data;
    el.innerHTML =
      window.UI.pageHead('导师与机会', '名额分配全部留痕，避免口头承诺无凭据。',
        '<button class="btn btn-primary" id="t-add">' + (tab === 'jobs' ? '+ 新增岗位' : tab === 'mentors' ? '+ 新增导师' : '+ 登记分配') + '</button>') +
      '<div class="grid grid-4 mb16">' +
        window.UI.statCard('导师', D.mentors.length, '按方向标签', '◈', '#2563eb') +
        window.UI.statCard('双选申请', D.matchRequests.length, '含已匹配', '⇄', '#7c3aed') +
        window.UI.statCard('内推记录', D.referrals.length, '全部留痕', '✓', '#059669', 'up') +
        window.UI.statCard('实习岗位', D.internships.length, '岗位库', '▤', '#d97706') +
      '</div>' +
      '<div class="tabs">' + [
        ['mentors', '导师库'], ['match', '双选匹配'], ['referrals', '内推名额'], ['jobs', '实习岗位库']
      ].map(function (t) { return '<div class="tab' + (tab === t[0] ? ' active' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</div>'; }).join('') + '</div>' +
      (tab === 'mentors' ? mentorsView() : tab === 'match' ? matchView() : tab === 'referrals' ? referralView() : jobsView());

    window.UI.on(el, 'click', '[data-tab]', function (e, t) { tab = t.getAttribute('data-tab'); MOD.render(el); });
    el.querySelector('#t-add').addEventListener('click', function () {
      if (!window.DB.require('mentor.manage')) return;
      if (tab === 'jobs') jobForm(); else if (tab === 'mentors') mentorForm(); else referralForm();
    });
    window.UI.on(el, 'click', '[data-match]', function (e, t) {
      if (window.DB.require('mentor.manage')) confirmMatch(t.getAttribute('data-match'));
    });
    window.UI.on(el, 'click', '[data-newmatch]', function (e, t) { matchForm(t.getAttribute('data-newmatch')); });
    window.UI.on(el, 'click', '[data-newjob]', function (e, t) {
      if (window.DB.require('mentor.manage')) referralForm(null, t.getAttribute('data-newjob'));
    });
  };

  function mentorsView() {
    return '<div class="grid grid-3">' + window.DB.data.mentors.map(function (t) {
      return '<div class="card card-pad"><div class="flex"><div class="avatar" style="width:38px;height:38px;flex-basis:38px;background:linear-gradient(135deg,#34d399,#0d9488)">' + esc(t.name.slice(-2)) + '</div>' +
        '<div><b>' + esc(t.name) + '</b><div class="hint">' + esc(t.org) + '</div></div><div class="spacer"></div><span class="badge green">可带 ' + t.quota + ' 人</span></div>' +
        '<div style="margin:12px 0"><div class="hint">方向</div>' + t.directions.map(function (d) { return '<span class="badge blue">' + esc(d) + '</span>'; }).join(' ') + '</div>' +
        '<div><div class="hint">标签</div>' + t.tags.map(function (d) { return '<span class="tag">' + esc(d) + '</span>'; }).join('') + '</div>' +
        '<div class="divider"></div><button class="btn btn-sm btn-primary" data-newmatch="' + t.id + '">发起双选申请</button></div>';
    }).join('') + '</div>';
  }

  function matchView() {
    var D = window.DB.data;
    return '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>成员</th><th>导师</th><th>申请时间</th><th>状态</th><th>操作</th></tr></thead><tbody>' +
      D.matchRequests.map(function (r, i) {
        return '<tr><td><b>' + esc(window.DB.member(r.memberId).name) + '</b></td>' +
          '<td>' + esc((D.mentors.find(function (t) { return t.id === r.mentorId; }) || {}).name || '-') + '</td>' +
          '<td class="muted">' + esc(r.time) + '</td><td>' + window.UI.statusBadge(r.status) + '</td>' +
          '<td>' + (r.status === '待确认' ? '<button class="btn btn-sm btn-primary" data-match="' + i + '">确认匹配</button>' : '<span class="hint">—</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
  }

  function referralView() {
    var D = window.DB.data;
    return '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>成员</th><th>岗位</th><th>关联导师</th><th>名额说明</th><th>登记时间</th><th>状态</th></tr></thead><tbody>' +
      D.referrals.map(function (r) {
        var job = D.internships.find(function (j) { return j.id === r.jobId; }) || {};
        var mentor = D.mentors.find(function (t) { return t.id === r.mentorId; }) || {};
        return '<tr><td><b>' + esc(window.DB.member(r.memberId).name) + '</b></td><td>' + esc(job.role || '-') + '</td>' +
          '<td>' + esc(mentor.name || '-') + '</td><td>' + esc(r.note) + '</td><td class="muted">' + esc(r.time) + '</td><td>' + window.UI.statusBadge(r.status) + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
  }

  function jobsView() {
    var D = window.DB.data;
    return '<div class="grid grid-3">' + D.internships.map(function (j) {
      return '<div class="card card-pad"><div class="flex"><b>' + esc(j.company) + '</b><div class="spacer"></div><span class="badge blue">' + esc(j.direction) + '</span></div>' +
        '<div style="font-size:13px;font-weight:600;margin:8px 0">' + esc(j.role) + '</div>' +
        '<div class="hint">地点：' + esc(j.location) + '　|　名额：' + j.slots + '　|　截止：' + esc(j.deadline) + '</div>' +
        '<div class="divider"></div><button class="btn btn-sm" data-newjob="' + j.id + '">登记内推</button></div>';
    }).join('') + '</div>';
  }

  function mentorForm() {
    window.UI.modal({
      title: '新增导师',
      body: window.UI.field('姓名', '<input class="input" id="t-name">') +
        window.UI.field('单位', '<input class="input" id="t-org">') +
        '<div class="form-grid">' +
          window.UI.field('指导方向（逗号分隔）', '<input class="input" id="t-dir" placeholder="算法，数据科学">') +
          window.UI.field('可带人数', '<input class="input" type="number" id="t-quota" value="2">') +
        '</div>' + window.UI.field('标签（逗号分隔）', '<input class="input" id="t-tags" placeholder="深度学习，职业规划">'),
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="t-ok">保存</button>',
      onOpen: function (m, close) {
        m.querySelector('#t-ok').addEventListener('click', function () {
          var n = m.querySelector('#t-name').value.trim();
          if (!n) { window.UI.toast('请填写姓名', 'warn'); return; }
          var split = function (v) { return v.split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean); };
          window.DB.data.mentors.push({ id: A.uid('t'), name: n, org: m.querySelector('#t-org').value.trim(),
            directions: split(m.querySelector('#t-dir').value), tags: split(m.querySelector('#t-tags').value),
            quota: +m.querySelector('#t-quota').value || 1 });
          window.DB.save(); window.DB.audit('导师与机会', '新增导师', n, '');
          close(); window.UI.toast('已保存', 'success'); window.App.refresh();
        });
      }
    });
  }

  function matchForm(tid) {
    window.UI.modal({
      title: '发起双选申请',
      body: '<div class="hint-box">成员与导师双向选择，申请进入待确认状态，由管理员确认匹配。</div>' +
        window.UI.field('成员', '<select class="select" id="mt-m">' + window.DB.data.members.filter(function (m) { return m.status === 'active'; }).map(function (m) {
          return '<option value="' + m.id + '">' + esc(m.name) + '</option>'; }).join('') + '</select>') +
        window.UI.field('导师', '<select class="select" id="mt-t">' + window.DB.data.mentors.map(function (t) {
          return '<option value="' + t.id + '"' + (t.id === tid ? ' selected' : '') + '>' + esc(t.name) + '（' + esc(t.org) + '）</option>'; }).join('') + '</select>'),
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="mt-ok">提交申请</button>',
      onOpen: function (m, close) {
        m.querySelector('#mt-ok').addEventListener('click', function () {
          var mid = m.querySelector('#mt-m').value, tid2 = m.querySelector('#mt-t').value;
          window.DB.data.matchRequests.push({ id: A.uid('mt'), memberId: mid, mentorId: tid2, status: '待确认', time: A.d(0) });
          window.DB.save(); window.DB.audit('导师与机会', '发起双选', window.DB.member(mid).name, '导师 ' + (window.DB.data.mentors.find(function (t) { return t.id === tid2; }) || {}).name);
          close(); window.UI.toast('已提交双选申请', 'success'); tab = 'match'; window.App.refresh();
        });
      }
    });
  }

  function confirmMatch(i) {
    var r = window.DB.data.matchRequests[i];
    window.UI.confirm('确认匹配', '确认将 ' + window.DB.member(r.memberId).name + ' 与导师匹配成功？', function () {
      r.status = '已匹配';
      window.DB.save(); window.DB.audit('导师与机会', '双选匹配', window.DB.member(r.memberId).name, '匹配成功');
      window.DB.notify('导师双选匹配成功', '匹配', r.memberId);
      window.UI.toast('已确认匹配', 'success'); window.App.refresh();
    });
  }

  function jobForm() {
    window.UI.modal({
      title: '新增实习岗位',
      body: window.UI.field('企业', '<input class="input" id="j-c">') +
        window.UI.field('岗位', '<input class="input" id="j-r">') +
        '<div class="form-grid">' +
          window.UI.field('方向', '<select class="select" id="j-dir"><option>算法</option><option>Web开发</option><option>嵌入式</option><option>数据科学</option><option>设计</option></select>') +
          window.UI.field('名额', '<input class="input" type="number" id="j-slots" value="1">') +
        '</div>' +
        '<div class="form-grid">' +
          window.UI.field('地点', '<input class="input" id="j-loc" value="本市">') +
          window.UI.field('截止日期', '<input class="input" type="date" id="j-dl" value="' + A.d(30) + '">') +
        '</div>',
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="j-ok">保存</button>',
      onOpen: function (m, close) {
        m.querySelector('#j-ok').addEventListener('click', function () {
          var c = m.querySelector('#j-c').value.trim(), r = m.querySelector('#j-r').value.trim();
          if (!c || !r) { window.UI.toast('企业与岗位必填', 'warn'); return; }
          window.DB.data.internships.push({ id: A.uid('j'), company: c, role: r, direction: m.querySelector('#j-dir').value,
            slots: +m.querySelector('#j-slots').value || 1, location: m.querySelector('#j-loc').value.trim(), deadline: m.querySelector('#j-dl').value });
          window.DB.save(); window.DB.audit('导师与机会', '新增岗位', c + ' · ' + r, '');
          close(); window.UI.toast('岗位已入库', 'success'); window.App.refresh();
        });
      }
    });
  }

  function referralForm(memberId, jobId) {
    var D = window.DB.data;
    window.UI.modal({
      title: '登记内推名额分配',
      body: '<div class="hint-box">所有名额分配均有记录，避免口头承诺无凭据。</div>' +
        '<div class="form-grid">' +
          window.UI.field('成员', '<select class="select" id="rf-m">' + D.members.filter(function (m) { return m.status === 'active'; }).map(function (m) {
            return '<option value="' + m.id + '"' + (m.id === memberId ? ' selected' : '') + '>' + esc(m.name) + '</option>'; }).join('') + '</select>') +
          window.UI.field('岗位', '<select class="select" id="rf-j">' + D.internships.map(function (j) {
            return '<option value="' + j.id + '"' + (j.id === jobId ? ' selected' : '') + '>' + esc(j.company) + ' · ' + esc(j.role) + '</option>'; }).join('') + '</select>') +
        '</div>' +
        window.UI.field('关联导师', '<select class="select" id="rf-t">' + D.mentors.map(function (t) {
          return '<option value="' + t.id + '">' + esc(t.name) + '</option>'; }).join('') + '</select>') +
        window.UI.field('名额说明', '<input class="input" id="rf-note" placeholder="如：内推名额 #2">'),
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="rf-ok">登记分配</button>',
      onOpen: function (m, close) {
        m.querySelector('#rf-ok').addEventListener('click', function () {
          var mid = m.querySelector('#rf-m').value, jid = m.querySelector('#rf-j').value, tid = m.querySelector('#rf-t').value;
          var note = m.querySelector('#rf-note').value.trim() || '内推名额分配';
          D.referrals.push({ id: A.uid('rf'), jobId: jid, memberId: mid, mentorId: tid, status: '已分配', time: A.d(0), note: note });
          window.DB.save(); window.DB.audit('导师与机会', '内推名额分配', window.DB.member(mid).name, note);
          window.DB.notify('你获得一个内推名额：' + note, '机会', mid);
          close(); window.UI.toast('已登记，分配记录留痕', 'success'); tab = 'referrals'; window.App.refresh();
        });
      }
    });
  }

  window.MODULES = window.MODULES || {};
  window.MODULES.mentors = MOD;
})();
