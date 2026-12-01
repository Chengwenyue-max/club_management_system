/* ============================================================
 * M9 消息中心 — 站内通知 / 邮件·飞书推送 / 关键节点订阅与退订
 * ============================================================ */
(function () {
  'use strict';
  var A = window.APP, esc = A.esc;
  var MOD = { id: 'notifications', num: 'M9', title: '消息中心', sub: '站内通知 · 邮件/飞书推送 · 节点订阅' };
  var tab = 'inbox';

  var SUBS = [
    { key: 'review', label: '代码评审通知', desc: '仓库提交开源评审、贡献合入评审时提醒', required: true },
    { key: 'openSource', label: '开源审核结果', desc: '开源申请通过与退回时提醒负责人', required: true },
    { key: 'achievementDeadline', label: '成果截止提醒', desc: '成果登记与审核截止前提醒', required: false },
    { key: 'event', label: '活动开始前提醒', desc: '报名活动开始前一天提醒', required: false },
    { key: 'email', label: '邮件推送', desc: '将关键通知同步发送到邮箱', required: false },
    { key: 'feishu', label: '飞书机器人推送', desc: '将关键通知推送到社团群机器人', required: false }
  ];

  MOD.render = function (el) {
    var D = window.DB.data;
    var mine = D.notifications.filter(function (n) { return n.target === 'all' || n.target === D.currentUser; });
    var unread = mine.filter(function (n) { return !n.read; }).length;

    el.innerHTML =
      window.UI.pageHead('消息中心', '关键动作可订阅，非必要通知可退订；支持邮件与飞书机器人推送。',
        '<button class="btn" id="n-readall">全部标为已读</button>' +
        '<button class="btn btn-primary" id="n-test">发送测试推送</button>') +
      '<div class="grid grid-4 mb16">' +
        window.UI.statCard('未读通知', unread, '当前成员', '◷', '#d97706') +
        window.UI.statCard('通知总数', D.notifications.length, '全站', '◉', '#2563eb') +
        window.UI.statCard('已订阅项', Object.keys(D.subscriptions).filter(function (k) { return D.subscriptions[k]; }).length, '共 ' + SUBS.length + ' 项', '✓', '#059669', 'up') +
        window.UI.statCard('推送渠道', (D.subscriptions.email ? 1 : 0) + (D.subscriptions.feishu ? 1 : 0), '邮件 / 飞书', '⇄', '#7c3aed') +
      '</div>' +
      '<div class="tabs">' + [
        ['inbox', '站内通知'], ['subs', '订阅设置'], ['channels', '推送渠道']
      ].map(function (t) {
        return '<div class="tab' + (tab === t[0] ? ' active' : '') + '" data-tab="' + t[0] + '">' + t[1] +
          (t[0] === 'inbox' && unread ? ' <span class="badge red">' + unread + '</span>' : '') + '</div>';
      }).join('') + '</div>' +
      (tab === 'inbox' ? inboxView(mine) : tab === 'subs' ? subsView() : channelsView());

    window.UI.on(el, 'click', '[data-tab]', function (e, t) { tab = t.getAttribute('data-tab'); MOD.render(el); });
    el.querySelector('#n-readall').addEventListener('click', function () {
      D.notifications.forEach(function (n) { if (n.target === 'all' || n.target === D.currentUser) n.read = true; });
      window.DB.save(); window.UI.toast('已全部标为已读', 'success'); window.App.refresh();
    });
    el.querySelector('#n-test').addEventListener('click', function () { testPush(); });
    window.UI.on(el, 'click', '[data-read]', function (e, t) {
      var n = D.notifications.find(function (x) { return x.id === t.getAttribute('data-read'); });
      if (n) { n.read = true; window.DB.save(); window.App.refresh(); }
    });
    window.UI.on(el, 'change', '[data-sub]', function (e, t) {
      var key = t.getAttribute('data-sub');
      D.subscriptions[key] = t.checked;
      window.DB.save(); window.DB.audit('消息中心', t.checked ? '订阅通知' : '退订通知', key, '当前成员 ' + window.DB.me().name);
      window.UI.toast((t.checked ? '已订阅：' : '已退订：') + (SUBS.find(function (s) { return s.key === key; }) || {}).label, 'success');
    });
    window.UI.on(el, 'click', '[data-chtest]', function (e, t) {
      var ch = t.getAttribute('data-chtest');
      window.UI.toast((ch === 'email' ? '邮件' : '飞书机器人') + '测试推送已发送（演示）', 'success');
      window.DB.audit('消息中心', '测试推送', ch, '演示');
    });
  };

  function inboxView(list) {
    if (!list.length) return '<div class="card">' + window.UI.empty('暂无通知') + '</div>';
    return '<div class="card">' + list.map(function (n) {
      return '<div class="flex" style="padding:13px 18px;border-bottom:1px solid var(--border);' + (n.read ? 'opacity:.62' : '') + '" data-read="' + n.id + '">' +
        '<span class="badge ' + ({ '评审': 'blue', '成果': 'purple', '提醒': 'amber', '审批': 'red', '开源': 'green', '仓库': 'blue', '贡献': 'teal', '机会': 'green', '匹配': 'teal', '活动': 'blue' }[n.type] || 'gray') + '">' + esc(n.type) + '</span>' +
        '<div style="flex:1"><div style="font-size:12px;font-weight:' + (n.read ? '500' : '700') + '">' + esc(n.title) + '</div>' +
        '<div class="hint">' + esc(n.time) + '　|　' + (n.target === 'all' ? '全员' : esc(window.DB.member(n.target).name)) + '</div></div>' +
        (n.read ? '<span class="hint">已读</span>' : '<button class="btn btn-sm">标为已读</button>') + '</div>';
    }).join('') + '</div>';
  }

  function subsView() {
    var D = window.DB.data;
    return '<div class="hint-box">关键动作（评审、开源审核）为强制订阅，不可退订；其他非必要通知可自由退订。</div>' +
      '<div class="grid grid-2">' + SUBS.map(function (s) {
        var on = !!D.subscriptions[s.key];
        return '<div class="card card-pad"><div class="flex"><div style="flex:1"><b style="font-size:13px">' + s.label + '</b>' +
          '<div class="hint">' + s.desc + '</div></div>' +
          '<label class="flex" style="cursor:pointer"><input type="checkbox" data-sub="' + s.key + '"' + (on ? ' checked' : '') + (s.required ? ' disabled' : '') + '>' +
          '<span class="badge ' + (on ? 'green' : 'gray') + '">' + (s.required ? '必订' : on ? '已订阅' : '已退订') + '</span></label></div></div>';
      }).join('') + '</div>';
  }

  function channelsView() {
    var D = window.DB.data;
    return '<div class="grid grid-2">' +
      '<div class="card card-pad"><div class="flex"><b>邮件推送</b><div class="spacer"></div>' + window.UI.statusBadge(D.subscriptions.email ? 'active' : 'left') + '</div>' +
        '<div class="hint" style="margin:8px 0 14px">关键通知同步发送至成员邮箱。</div>' +
        window.UI.field('SMTP / 邮箱地址', '<input class="input" id="ch-mail" value="club@example.edu.cn">') +
        '<button class="btn btn-sm" data-chtest="email">发送测试邮件</button></div>' +
      '<div class="card card-pad"><div class="flex"><b>飞书机器人</b><div class="spacer"></div>' + window.UI.statusBadge(D.subscriptions.feishu ? 'active' : 'left') + '</div>' +
        '<div class="hint" style="margin:8px 0 14px">通过 Webhook 推送到社团群，节点提醒即时可达。</div>' +
        window.UI.field('Webhook 地址', '<input class="input" id="ch-fs" value="https://open.feishu.cn/open-apis/bot/v2/hook/******">') +
        '<button class="btn btn-sm" data-chtest="feishu">发送测试消息</button></div>' +
      '</div>' +
      '<div class="card card-pad mt16"><div class="section-title" style="margin-top:0">重要节点提醒规则</div>' +
        '<div class="grid grid-3">' + [
          ['评审节点', '仓库开源评审提交后，即时通知评审人；结果即时通知负责人。'],
          ['开源审核', '开源申请通过或退回，即时通知仓库负责人与全员（开源库更新）。'],
          ['成果截止', '成果登记截止前 3 天，每日提醒未提交成员（可退订）。']
        ].map(function (x) {
          return '<div class="card card-pad" style="background:var(--surface-2)"><b style="font-size:12px">' + x[0] + '</b><div class="hint" style="margin-top:6px">' + x[1] + '</div></div>';
        }).join('') + '</div></div>';
  }

  function testPush() {
    if (!window.DB.require('notify.manage')) return;
    var D = window.DB.data;
    window.DB.notify('这是一条测试推送：关键节点提醒链路正常', '提醒', D.currentUser);
    var channels = [];
    if (D.subscriptions.email) channels.push('邮件');
    if (D.subscriptions.feishu) channels.push('飞书机器人');
    window.DB.audit('消息中心', '测试推送', '全渠道', channels.join('+') || '仅站内');
    window.UI.toast('测试通知已发送' + (channels.length ? '，同步渠道：' + channels.join('、') : '（未开启外部渠道）'), 'success');
    tab = 'inbox'; window.App.refresh();
  }

  window.MODULES = window.MODULES || {};
  window.MODULES.notifications = MOD;
})();
