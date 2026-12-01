/* ============================================================
 * M5 活动中心 — 发布/报名/二维码签到/出勤统计/复盘归档
 * ============================================================ */
(function () {
  'use strict';
  var A = window.APP, esc = A.esc;
  var MOD = { id: 'events', num: 'M5', title: '活动中心', sub: '活动发布 · 报名 · 二维码签到 · 复盘归档' };
  var tab = 'all';

  function rate(e) { return e.signup.length ? Math.round(e.checkin.length / e.signup.length * 100) : 0; }

  MOD.render = function (el) {
    var D = window.DB.data;
    var list = D.events.filter(function (e) {
      if (tab === 'recruit') return e.type === '招新';
      if (tab === 'sign') return !e.archived && e.signup.length > 0;
      if (tab === 'archived') return e.archived;
      return true;
    });
    var recruits = D.events.filter(function (e) { return e.type === '招新'; });
    var avg = D.events.length ? Math.round(D.events.reduce(function (s, e) { return s + rate(e); }, 0) / D.events.length) : 0;

    el.innerHTML =
      window.UI.pageHead('活动中心', '四场招新活动全部线上化：报名、二维码签到、出勤统计与复盘归档闭环。',
        '<button class="btn" id="e-review-list">待复盘</button>' +
        '<button class="btn btn-primary" id="e-add">+ 发布活动</button>') +
      '<div class="grid grid-4 mb16">' +
        window.UI.statCard('活动总数', D.events.length, '含历史', '◉', '#2563eb') +
        window.UI.statCard('招新活动', recruits.length, '全部线上化', '◈', '#7c3aed', 'up') +
        window.UI.statCard('平均出勤率', avg + '%', '按报名人数', '↗', '#059669') +
        window.UI.statCard('已归档', D.events.filter(function (e) { return e.archived; }).length, '复盘完成', '▣', '#d97706') +
      '</div>' +
      '<div class="tabs">' + [
        ['all', '全部活动'], ['recruit', '招新活动'], ['sign', '可签到'], ['archived', '已归档复盘']
      ].map(function (t) { return '<div class="tab' + (tab === t[0] ? ' active' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</div>'; }).join('') + '</div>' +
      '<div class="grid grid-3">' + (list.length ? list.map(function (e) {
        var r = rate(e);
        return '<div class="card card-pad">' +
          '<div class="flex wrap"><span class="badge ' + (e.type === '招新' ? 'blue' : 'purple') + '">' + esc(e.type) + '</span>' +
          (e.archived ? '<span class="badge gray">已归档</span>' : '<span class="badge green">进行中</span>') +
          '<div class="spacer"></div><span class="hint">' + esc(e.date) + '</span></div>' +
          '<h3 style="font-size:14px;margin:12px 0 4px">' + esc(e.title) + '</h3>' +
          '<div class="hint">' + esc(e.place) + '　|　报名 ' + e.signup.length + ' 人 · 签到 ' + e.checkin.length + ' 人</div>' +
          '<div style="margin:12px 0 5px"><div class="flex" style="justify-content:space-between;font-size:11px"><span class="hint">出勤率</span><b>' + r + '%</b></div>' +
          '<div class="progress ' + (r >= 70 ? 'green' : r >= 40 ? '' : 'amber') + '"><i style="width:' + r + '%"></i></div></div>' +
          '<div class="flex wrap" style="margin-top:14px">' +
            '<button class="btn btn-sm btn-primary" data-detail="' + e.id + '">查看详情 / 签到</button>' +
            (e.archived ? '<button class="btn btn-sm" data-detail="' + e.id + '">复盘</button>' : '<button class="btn btn-sm" data-signup="' + e.id + '">我要报名</button>') +
          '</div></div>';
      }).join('') : '<div class="card">' + window.UI.empty('该分类下暂无活动') + '</div>') + '</div>';

    window.UI.on(el, 'click', '[data-tab]', function (e, t) { tab = t.getAttribute('data-tab'); MOD.render(el); });
    el.querySelector('#e-add').addEventListener('click', function () { if (window.DB.require('event.manage')) addForm(); });
    el.querySelector('#e-review-list').addEventListener('click', function () { tab = 'all'; MOD.render(el); window.UI.toast('请打开未完成复盘的活动填写复盘说明', 'warn'); });
    window.UI.on(el, 'click', '[data-detail]', function (e, t) { detail(t.getAttribute('data-detail')); });
    window.UI.on(el, 'click', '[data-signup]', function (e, t) { signup(t.getAttribute('data-signup')); });
  };

  function addForm() {
    window.UI.modal({
      title: '发布活动',
      body: window.UI.field('活动名称', '<input class="input" id="v-title" placeholder="如：秋季招新 · 宣讲会">') +
        '<div class="form-grid">' +
          window.UI.field('活动类型', '<select class="select" id="v-type"><option>招新</option><option>技术分享</option><option>项目实践</option><option>其他</option></select>') +
          window.UI.field('日期', '<input class="input" type="date" id="v-date" value="' + A.d(0) + '">') +
        '</div>' + window.UI.field('地点', '<input class="input" id="v-place" placeholder="如：实验楼 302 / 线上会议">'),
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="v-ok">发布活动</button>',
      onOpen: function (m, close) {
        m.querySelector('#v-ok').addEventListener('click', function () {
          var title = m.querySelector('#v-title').value.trim();
          if (!title) { window.UI.toast('请填写活动名称', 'warn'); return; }
          window.DB.data.events.push({ id: A.uid('e'), title: title, type: m.querySelector('#v-type').value,
            date: m.querySelector('#v-date').value, place: m.querySelector('#v-place').value.trim(),
            signup: [], checkin: [], review: '', archived: false });
          window.DB.save(); window.DB.audit('活动中心', '发布活动', title, m.querySelector('#v-type').value);
          window.DB.notify('新活动已发布：' + title, '活动', 'all');
          close(); window.UI.toast('活动已发布', 'success'); window.App.refresh();
        });
      }
    });
  }

  function signup(id) {
    var e = window.DB.data.events.find(function (x) { return x.id === id; });
    var me = window.DB.data.currentUser;
    if (e.signup.indexOf(me) >= 0) { window.UI.toast('你已报名该活动', 'warn'); return; }
    e.signup.push(me);
    window.DB.save(); window.DB.audit('活动中心', '活动报名', e.title, window.DB.me().name);
    window.UI.toast('报名成功，可在活动详情中扫码签到', 'success'); window.App.refresh();
  }

  function detail(id) {
    var e = window.DB.data.events.find(function (x) { return x.id === id; });
    var D = window.DB.data, me = D.currentUser;
    var code = 'CLUB-CHECKIN-' + e.id.toUpperCase();
    window.UI.modal({
      title: '活动详情 · ' + e.title,
      wide: true,
      body: '<div class="flex wrap mb16"><span class="badge blue">' + esc(e.type) + '</span>' +
        (e.archived ? '<span class="badge gray">已归档</span>' : '<span class="badge green">进行中</span>') +
        '<div class="spacer"></div><span class="hint">' + esc(e.date) + ' · ' + esc(e.place) + '</span></div>' +
        '<div class="grid grid-2">' +
          '<div class="card card-pad">' +
            '<div class="section-title" style="margin-top:0">签到二维码</div>' +
            '<div class="center"><img class="qr" src="' + window.UI.qr(code) + '" alt="签到二维码">' +
            '<div class="hint mono" style="margin-top:8px">' + esc(code) + '</div>' +
            '<div class="hint">会员扫码或点击下方按钮完成签到</div>' +
            '<button class="btn btn-primary btn-sm" id="e-checkin" style="margin-top:10px"' + (e.archived ? ' disabled' : '') + '>我到场了 · 签到</button></div>' +
          '</div>' +
          '<div class="card card-pad">' +
            '<div class="section-title" style="margin-top:0">出勤统计</div>' +
            '<div class="grid grid-3" style="gap:8px">' +
              '<div><div class="hint">报名</div><div style="font-size:22px;font-weight:800">' + e.signup.length + '</div></div>' +
              '<div><div class="hint">签到</div><div style="font-size:22px;font-weight:800;color:var(--success)">' + e.checkin.length + '</div></div>' +
              '<div><div class="hint">出勤率</div><div style="font-size:22px;font-weight:800;color:var(--primary)">' + rate(e) + '%</div></div>' +
            '</div><div class="progress green" style="margin:12px 0"><i style="width:' + rate(e) + '%"></i></div>' +
            '<div class="section-title">报名名单</div><div class="flex wrap">' +
              (e.signup.length ? e.signup.map(function (mid) {
                return '<span class="badge ' + (e.checkin.indexOf(mid) >= 0 ? 'green' : 'gray') + '">' +
                  esc(window.DB.member(mid).name) + (e.checkin.indexOf(mid) >= 0 ? ' ✓' : '') + '</span>';
              }).join('') : '<span class="hint">暂无报名</span>') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="section-title">活动复盘</div>' +
        (e.review ? '<div class="hint-box" style="color:var(--text-2);background:var(--surface-2);border-color:var(--border)">' + esc(e.review) + '</div>'
          : '<div class="hint">尚未填写复盘说明</div>'),
      foot: (!e.archived && window.DB.has('event.manage') ? '<button class="btn btn-success" id="e-archive">填写复盘并归档</button>' : '') +
        '<button class="btn" data-close>关闭</button>',
      onOpen: function (m, close) {
        var btn = m.querySelector('#e-checkin');
        if (btn) btn.addEventListener('click', function () {
          if (e.signup.indexOf(me) < 0) { window.UI.toast('请先报名该活动', 'warn'); return; }
          if (e.checkin.indexOf(me) >= 0) { window.UI.toast('你已签到', 'warn'); return; }
          e.checkin.push(me);
          window.DB.save(); window.DB.audit('活动中心', '扫码签到', e.title, window.DB.me().name);
          window.UI.toast('签到成功', 'success'); close(); window.App.refresh();
        });
        var ar = m.querySelector('#e-archive');
        if (ar) ar.addEventListener('click', function () {
          window.UI.modal({
            title: '活动复盘与归档 · ' + e.title,
            body: window.UI.field('复盘说明', '<textarea class="textarea" id="r-text" style="min-height:120px" placeholder="活动效果、问题与改进建议">' + esc(e.review) + '</textarea>'),
            foot: '<button class="btn" data-close>取消</button><button class="btn btn-success" id="r-ok">提交并归档</button>',
            onOpen: function (m2, close2) {
              m2.querySelector('#r-ok').addEventListener('click', function () {
                e.review = m2.querySelector('#r-text').value.trim(); e.archived = true;
                window.DB.save(); window.DB.audit('活动中心', '复盘归档', e.title, e.review);
                window.UI.toast('已归档', 'success'); close2(); close(); window.App.refresh();
              });
            }
          });
        });
      }
    });
  }

  window.MODULES = window.MODULES || {};
  window.MODULES.events = MOD;
})();
