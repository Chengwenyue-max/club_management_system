/* ============================================================
 * M11 社团群聊 — 全员群（人人可发言）+ 骨干群（换届自动更新）
 * ============================================================ */
(function () {
  'use strict';
  var A = window.APP, esc = A.esc;
  var MOD = { id: 'chat', num: 'M11', title: '社团群聊', sub: '全员群 · 骨干成员群 · 换届自动同步' };
  var channel = 'all';

  var CORE_ROLE_NAMES = {
    advisor: '指导老师', president: '会长', vp: '副会长',
    finance: '财务专员', finance_audit: '财务监督专员', pr_officer: '宣传专员'
  };

  function roleLabel(mid) {
    var rs = window.DB.rolesOf(mid);
    if (rs.indexOf('advisor') >= 0) return '指导老师';
    var names = rs.map(function (r) {
      var d = A.ROLE_DEFS.find(function (x) { return x.id === r; });
      return d ? d.name : r;
    });
    return names.join(' / ') || '会员';
  }

  MOD.render = function (el) {
    var D = window.DB.data;
    var me = D.currentUser;
    var backbone = window.DB.backboneIds();
    var inCore = window.DB.isBackbone(me);
    var supreme = window.DB.isSupreme(me);
    var allMsgs = (D.chats.all || []).slice();
    var coreMsgs = (D.chats.core || []).slice();
    var msgs = channel === 'core' ? coreMsgs : allMsgs;
    msgs.sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0); });
    var locked = channel === 'core' && !inCore;

    el.innerHTML =
      window.UI.pageHead('社团群聊', '同一社团默认建立全员群；指导老师与骨干职务另有专属骨干群，换届后自动更新成员。',
        (supreme ? '<button class="btn" id="ch-transition">社团换届</button>' : '') +
        '<span class="badge blue">' + esc(D.society.name) + '</span>') +
      '<div class="hint-box">指导老师与会长拥有最高权限：可置顶/清理群消息、发起换届。骨干群成员由当前职务自动计算，无需手动拉人。</div>' +
      '<div class="grid grid-4 mb16">' +
        window.UI.statCard('全员群成员', D.members.length, '同社团全部成员', '◈', '#2563eb') +
        window.UI.statCard('骨干群成员', backbone.length, '换届自动同步', '★', '#be123c', 'up') +
        window.UI.statCard('全员群消息', allMsgs.length, '含置顶', '▤', '#059669') +
        window.UI.statCard('骨干群消息', coreMsgs.length, '专属群', '▣', '#7c3aed') +
      '</div>' +
      '<div class="chat-layout">' +
        '<div class="chat-channels">' +
          channelCard('all', '社团全员群', D.members.length + ' 人 · 所有人可发言', '◈') +
          channelCard('core', '社团骨干成员群', backbone.length + ' 人 · ' + (inCore ? '你是成员' : '无权访问'), '★', !inCore) +
          '<div class="card card-pad" style="margin-top:8px">' +
            '<div class="section-title" style="margin-top:0">骨干群当前成员</div>' +
            (backbone.length ? backbone.map(function (id) {
              var m = window.DB.member(id);
              var sup = window.DB.isSupreme(id);
              return '<div class="flex" style="padding:5px 0;border-bottom:1px solid var(--border)">' +
                window.UI.avatar(m, 22) + '<span style="font-size:11px;flex:1">' + esc(m.name) + '</span>' +
                (sup ? '<span class="badge supreme-badge" style="font-size:9px">最高权限</span>' : '<span class="badge gray" style="font-size:9px">' + esc(roleLabel(id).split(' / ')[0]) + '</span>') + '</div>';
            }).join('') : '<div class="hint">暂无骨干成员</div>') +
          '</div>' +
        '</div>' +
        '<div class="chat-panel">' +
          '<div class="chat-head">' +
            '<h3>' + (channel === 'all' ? '社团全员群' : '社团骨干成员群') + '</h3>' +
            (channel === 'core' && !inCore ? '<span class="badge red">仅骨干可见</span>' : '<span class="badge green">' + msgs.length + ' 条消息</span>') +
            '<div class="spacer"></div>' +
            (supreme && !locked ? '<button class="btn btn-sm" id="ch-clear">清空消息</button>' : '') +
          '</div>' +
          (locked ? '<div class="chat-empty">你没有权限访问社团骨干成员群。<br><span class="hint">该群仅限指导老师、会长、副会长、财务专员、财务监督专员、宣传专员。</span></div>' :
            '<div class="chat-msgs" id="ch-msgs">' +
              (msgs.length ? msgs.map(msgHtml).join('') : '<div class="chat-empty">还没有消息，来发第一条吧。</div>') +
            '</div>' +
            '<div class="chat-compose">' +
              '<input class="input" id="ch-input" placeholder="输入消息，按 Enter 发送…">' +
              '<button class="btn btn-primary" id="ch-send">发送</button>' +
            '</div>') +
        '</div>' +
      '</div>' +
      (D.transitionLog && D.transitionLog.length ? '<div class="card card-pad mt16"><div class="section-title" style="margin-top:0">换届记录</div><div class="timeline">' +
        D.transitionLog.slice().reverse().map(function (t) {
          return '<div class="tl-item"><div class="t">' + esc(t.time) + ' · ' + esc(window.DB.member(t.by).name) + ' 发起</div>' +
            '<div class="c">' + esc(t.summary) + '</div></div>';
        }).join('') + '</div></div>' : '');

    function channelCard(key, title, desc, icon, lock) {
      return '<div class="chat-channel' + (channel === key ? ' active' : '') + '" data-ch="' + key + '">' +
        '<div class="ct">' + icon + ' ' + title + (lock ? ' <span class="badge red" style="font-size:9px">锁定</span>' : '') + '</div>' +
        '<div class="cd">' + desc + '</div></div>';
    }

    window.UI.on(el, 'click', '[data-ch]', function (e, t) { channel = t.getAttribute('data-ch'); MOD.render(el); });
    window.UI.on(el, 'click', '[data-pin]', function (e, t) {
      if (!window.DB.require('chat.pin')) return;
      var list = channel === 'core' ? D.chats.core : D.chats.all;
      var m = list.find(function (x) { return x.id === t.getAttribute('data-pin'); });
      if (m) { m.pinned = !m.pinned; window.DB.save(); window.DB.audit('社团群聊', m.pinned ? '置顶消息' : '取消置顶', channel === 'core' ? '骨干群' : '全员群', m.text.slice(0, 24)); MOD.render(el); }
    });
    var clear = el.querySelector('#ch-clear');
    if (clear) clear.addEventListener('click', function () {
      if (!window.DB.require('chat.pin')) return;
      window.UI.confirm('清空群消息', '将清空当前群的聊天记录（换届与审计记录不受影响）。确认继续？', function () {
        D.chats[channel] = [];
        window.DB.save(); window.DB.audit('社团群聊', '清空消息', channel === 'core' ? '骨干群' : '全员群', '最高权限操作');
        window.UI.toast('已清空', 'success'); MOD.render(el);
      }, true);
    });
    var tr = el.querySelector('#ch-transition');
    if (tr) tr.addEventListener('click', function () { if (window.DB.require('role.transition')) transitionForm(); });

    var input = el.querySelector('#ch-input');
    var send = function () {
      if (!input) return;
      var text = input.value.trim();
      if (!text) { window.UI.toast('请输入消息内容', 'warn'); return; }
      if (!window.DB.has('chat.send')) { window.UI.toast('越权拦截：无法发送消息', 'error'); return; }
      D.chats[channel].push({ id: A.uid('msg'), senderId: D.currentUser, text: text, time: A.ts(), pinned: false });
      window.DB.save();
      window.DB.audit('社团群聊', '发送消息', channel === 'core' ? '骨干群' : '全员群', text.slice(0, 30));
      MOD.render(el);
      var box = document.getElementById('ch-msgs');
      if (box) box.scrollTop = box.scrollHeight;
    };
    var btn = el.querySelector('#ch-send');
    if (btn) btn.addEventListener('click', send);
    if (input) input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); send(); } });
  };

  function msgHtml(m) {
    var me = window.DB.data.currentUser;
    var sender = window.DB.member(m.senderId);
    var sup = window.DB.isSupreme(m.senderId);
    return '<div class="chat-msg' + (m.senderId === me ? ' mine' : '') + (m.pinned ? ' pinned' : '') + '">' +
      window.UI.avatar(sender, 30) +
      '<div class="chat-msg-body"><div class="chat-msg-meta"><b>' + esc(sender.name) + '</b>' +
      (sup ? ' <span class="badge supreme-badge" style="font-size:9px">最高权限</span>' : ' <span class="badge gray" style="font-size:9px">' + esc(roleLabel(sender.id).split(' / ')[0]) + '</span>') +
      ' · ' + esc(m.time) + (m.pinned ? ' · 置顶' : '') + '</div>' +
      '<div class="chat-bubble">' + esc(m.text) + '</div>' +
      (window.DB.isSupreme(me) ? '<button class="btn btn-sm btn-ghost" data-pin="' + m.id + '" style="margin-top:4px;font-size:10px">' + (m.pinned ? '取消置顶' : '置顶') + '</button>' : '') +
      '</div></div>';
  }

  /* ---------- 换届 ---------- */
  function transitionForm() {
    var D = window.DB.data;
    var active = D.members.filter(function (m) { return m.status === 'active'; });
    var current = {};
    Object.keys(CORE_ROLE_NAMES).forEach(function (rid) {
      var b = D.roleBindings.find(function (x) { return x.roleId === rid && x.status === 'approved'; });
      current[rid] = b ? b.memberId : '';
    });
    window.UI.modal({
      title: '社团换届 · 更新骨干成员群',
      wide: true,
      body: '<div class="hint-box">换届提交后，新一届骨干职务立即生效，骨干群成员自动更新为新成员，并向骨干群发送系统消息。指导老师原则上不随学生换届变更。</div>' +
        '<div class="grid grid-2">' + Object.keys(CORE_ROLE_NAMES).map(function (rid) {
          if (rid === 'advisor') {
            return '<div class="field-full"><label>指导老师（固定）</label><input class="input" value="' + esc(window.DB.member(current[rid] || 'm13').name) + '（' + esc(window.DB.member(current[rid] || 'm13').studentId) + '）" disabled></div>';
          }
          return window.UI.field(CORE_ROLE_NAMES[rid], '<select class="select" data-tr="' + rid + '">' +
            '<option value="">不设置</option>' + active.map(function (m) {
              return '<option value="' + m.id + '"' + (m.id === current[rid] ? ' selected' : '') + '>' + esc(m.name) + '（' + esc(m.studentId) + '）</option>';
            }).join('') + '</select>');
        }).join('') + '</div>' +
        window.UI.field('换届说明', '<input class="input" id="tr-note" placeholder="如：2026-2027 学年换届">'),
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="tr-ok">确认换届并同步骨干群</button>',
      onOpen: function (m, close) {
        m.querySelector('#tr-ok').addEventListener('click', function () {
          var picks = {};
          m.querySelectorAll('[data-tr]').forEach(function (s) { picks[s.getAttribute('data-tr')] = s.value; });
          if (picks.finance && picks.finance === picks.finance_audit) {
            window.UI.toast('同一人不得兼任财务专员与财务监督专员', 'error'); return;
          }
          var changed = Object.keys(picks).filter(function (rid) { return picks[rid] !== current[rid]; });
          if (!changed.length) { window.UI.toast('职务未发生变化', 'warn'); return; }
          Object.keys(picks).forEach(function (rid) {
            D.roleBindings = D.roleBindings.filter(function (b) { return !(b.roleId === rid && b.status === 'approved'); });
            if (picks[rid]) D.roleBindings.push({ memberId: picks[rid], roleId: rid, status: 'approved', time: A.d(0), by: D.currentUser });
          });
          var note = m.querySelector('#tr-note').value.trim() || '社团换届';
          var summary = changed.map(function (rid) {
            return CORE_ROLE_NAMES[rid] + '：' + window.DB.member(current[rid] || '').name + ' → ' + window.DB.member(picks[rid] || '').name;
          }).join('；');
          D.transitionLog.push({ id: A.uid('tr'), time: A.ts(), by: D.currentUser, summary: summary, note: note });
          var fresh = window.DB.backboneIds();
          D.chats.core.push({ id: A.uid('msg'), senderId: D.currentUser,
            text: '【换届自动同步】' + note + '：骨干群已更新为 ' + fresh.length + ' 人 —— ' + fresh.map(function (id) { return window.DB.member(id).name + '（' + roleLabel(id).split(' / ')[0] + '）'; }).join('、') + '。',
            time: A.ts(), pinned: true });
          window.DB.save();
          window.DB.audit('社团群聊', '社团换届', note, summary + '；骨干群自动更新为 ' + fresh.length + ' 人');
          window.DB.notify('社团换届完成，骨干群已自动更新', '群聊', 'all');
          close();
          window.UI.toast('换届完成，骨干群已自动更新为 ' + fresh.length + ' 人', 'success');
          MOD.render(document.getElementById('content'));
        });
      }
    });
  }

  window.MODULES = window.MODULES || {};
  window.MODULES.chat = MOD;
})();
