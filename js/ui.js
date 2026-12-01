/* ============================================================
 * ui.js — 通用 UI 工具：弹窗 / 提示 / 表单 / 图表 / 导出
 * ============================================================ */
(function () {
  'use strict';
  var A = window.APP, esc = A.esc;

  var UI = {};

  /* ---------- Toast ---------- */
  UI.toast = function (msg, type) {
    var root = document.getElementById('toast-root');
    var el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateX(18px)';
      el.style.transition = 'all .25s';
      setTimeout(function () { el.remove(); }, 260);
    }, 2600);
  };

  /* ---------- Modal ---------- */
  UI.modal = function (opt) {
    var root = document.getElementById('modal-root');
    root.innerHTML =
      '<div class="modal-mask" data-close></div>' +
      '<div class="modal' + (opt.wide ? ' wide' : '') + '">' +
        '<div class="modal-head"><h3>' + (opt.title || '') + '</h3><button class="x-btn" data-close>&times;</button></div>' +
        '<div class="modal-body">' + (opt.body || '') + '</div>' +
        (opt.foot === null ? '' : '<div class="modal-foot">' + (opt.foot || '<button class="btn" data-close>关闭</button>') + '</div>') +
      '</div>';
    root.classList.add('open');
    function close() { root.classList.remove('open'); root.innerHTML = ''; if (opt.onClose) opt.onClose(); }
    root.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', close); });
    if (opt.onOpen) opt.onOpen(root.querySelector('.modal'), close);
    return close;
  };

  UI.confirm = function (title, msg, onOk, danger) {
    UI.modal({
      title: title,
      body: '<p style="font-size:13px;margin:0;line-height:1.8">' + msg + '</p>',
      foot: '<button class="btn" data-close>取消</button>' +
            '<button class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" id="cfm-ok">确认</button>',
      onOpen: function (m, close) {
        m.querySelector('#cfm-ok').addEventListener('click', function () { close(); onOk(); });
      }
    });
  };

  /* ---------- 小组件 ---------- */
  UI.pageHead = function (title, sub, actions) {
    return '<div class="page-head"><div><h2>' + title + '</h2><p>' + (sub || '') + '</p></div>' +
      '<div class="head-actions">' + (actions || '') + '</div></div>';
  };
  UI.empty = function (text) { return '<div class="empty"><div class="big">◌</div>' + (text || '暂无数据') + '</div>'; };
  UI.avatar = function (m, size) {
    var name = (m && m.name) || '?';
    return '<div class="avatar" style="width:' + (size || 34) + 'px;height:' + (size || 34) + 'px;flex-basis:' + (size || 34) + 'px;font-size:' + Math.round((size || 34) * .38) + 'px">' + esc(name.slice(-2)) + '</div>';
  };
  UI.field = function (label, ctrl) {
    return '<div class="field-full"><label>' + label + '</label>' + ctrl + '</div>';
  };
  UI.statusBadge = function (s) {
    var map = {
      'active': ['green', '在册'], 'left': ['gray', '已离会'], 'alumni': ['purple', '已归档'],
      'approved': ['green', '已通过'], 'pending': ['amber', '待审核'], 'rejected': ['red', '已驳回'],
      'public': ['green', '已开源'], 'private': ['gray', '私有'],
      'normal': ['green', '正常'], 'warn': ['amber', '注意'], 'danger': ['red', '风险'],
      '待确认': ['amber', '待确认'], '已匹配': ['green', '已匹配'], '已分配': ['green', '已分配'],
      '待处理': ['amber', '待处理'], '已完成': ['green', '已完成']
    };
    var x = map[s] || ['gray', s || '-'];
    return '<span class="badge ' + x[0] + '">' + x[1] + '</span>';
  };
  UI.statCard = function (label, value, delta, icon, color, cls) {
    return '<div class="card stat-card"><div class="label">' + label + '</div>' +
      '<div class="value">' + value + '</div>' +
      '<div class="delta ' + (cls || '') + '">' + (delta || '') + '</div>' +
      '<div class="stat-icon" style="background:' + color + '22;color:' + color + '">' + icon + '</div></div>';
  };

  /* ---------- 事件委托 ---------- */
  UI.on = function (root, evt, selector, fn) {
    // 同一 root 上相同 (事件, 选择器) 只保留一个委托处理器，
    // 避免模块切换/重绘时监听器累积导致跨模块串台。
    var key = '__ui_' + evt + '_' + selector;
    if (root[key]) root.removeEventListener(evt, root[key]);
    function handler(e) {
      var t = e.target.closest(selector);
      if (t && root.contains(t)) fn.call(t, e, t);
    }
    root[key] = handler;
    root.addEventListener(evt, handler);
  };

  /* ---------- 图表 ---------- */
  UI.barChart = function (data, color) {
    if (!data.length) return UI.empty();
    var max = Math.max.apply(null, data.map(function (d) { return d.value; })) || 1;
    return '<div class="chart-box">' + data.map(function (d) {
      var w = Math.max(4, Math.round(d.value / max * 100));
      return '<div class="bar-row"><div class="bl" title="' + esc(d.label) + '">' + esc(d.label) + '</div>' +
        '<div class="bt"><i style="width:' + w + '%;background:' + (d.color || color || '#2563eb') + '"></i></div>' +
        '<div class="bv">' + d.value + '</div></div>';
    }).join('') + '</div>';
  };

  UI.donut = function (data, size) {
    size = size || 132;
    var total = data.reduce(function (s, d) { return s + d.value; }, 0) || 1;
    var r = 52, c = 2 * Math.PI * r, off = 0;
    var segs = data.map(function (d) {
      var len = d.value / total * c;
      var s = '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="' + d.color + '" stroke-width="16" ' +
        'stroke-dasharray="' + len + ' ' + (c - len) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 70 70)"/>';
      off += len;
      return s;
    }).join('');
    return '<div class="donut-wrap"><svg width="' + size + '" height="' + size + '" viewBox="0 0 140 140">' +
      '<circle cx="70" cy="70" r="52" fill="none" stroke="#eef2f7" stroke-width="16"/>' + segs +
      '<text x="70" y="66" text-anchor="middle" font-size="20" font-weight="800" fill="#1f2937">' + total + '</text>' +
      '<text x="70" y="84" text-anchor="middle" font-size="10" fill="#8b95a5">总计</text></svg>' +
      '<div class="legend">' + data.map(function (d) {
        return '<div><i style="background:' + d.color + '"></i>' + esc(d.label) + ' <b style="margin-left:auto;padding-left:12px">' + d.value + '</b></div>';
      }).join('') + '</div></div>';
  };

  /* ---------- 模拟签到二维码（确定性图案） ---------- */
  UI.qr = function (text) {
    var n = 25, cell = 6, size = n * cell;
    var cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    function bit(x, y) {
      // 三个定位角
      if ((x < 7 && y < 7) || (x > n - 8 && y < 7) || (x < 7 && y > n - 8)) {
        var bx = x < 7 ? x : x - (n - 7), by = y < 7 ? y : y - (n - 7);
        if (bx === 0 || bx === 6 || by === 0 || by === 6) return 1;
        if (bx >= 2 && bx <= 4 && by >= 2 && by <= 4) return 1;
        return 0;
      }
      h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
      return (h >>> 0) % 100 < 46 ? 1 : 0;
    }
    ctx.fillStyle = '#111827';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      if (bit(x, y)) ctx.fillRect(x * cell, y * cell, cell, cell);
    }
    return cv.toDataURL();
  };

  /* ---------- 导出 ---------- */
  UI.download = function (filename, content, mime) {
    var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 500);
  };
  UI.exportCSV = function (filename, headers, rows) {
    function cell(v) {
      v = v == null ? '' : String(v);
      return '"' + v.replace(/"/g, '""') + '"';
    }
    var csv = '\ufeff' + [headers.map(cell).join(',')].concat(rows.map(function (r) { return r.map(cell).join(','); })).join('\r\n');
    UI.download(filename, csv, 'text/csv;charset=utf-8');
  };
  UI.exportPDF = function (title, innerHtml) {
    var w = window.open('', '_blank', 'width=900,height=700');
    if (!w) { UI.toast('弹窗被浏览器拦截，请允许弹出窗口后重试', 'error'); return; }
    w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title>' +
      '<style>body{font-family:"Microsoft YaHei",sans-serif;color:#1f2937;padding:32px}h1{font-size:20px}h3{font-size:14px;margin-top:24px;border-left:3px solid #2563eb;padding-left:8px}' +
      'table{width:100%;border-collapse:collapse;font-size:12px;margin-top:10px}th,td{border:1px solid #d5dbe6;padding:7px 9px;text-align:left}th{background:#f1f5f9}' +
      '.meta{color:#6b7280;font-size:11px;margin-bottom:16px}@media print{body{padding:12mm}}</style></head><body>' +
      '<h1>' + esc(title) + '</h1><div class="meta">生成时间：' + A.ts() + '　|　社团会员管理系统 社小帮</div>' + innerHtml +
      '</body></html>');
    w.document.close();
    setTimeout(function () { w.focus(); w.print(); }, 350);
  };

  /* ---------- 审批流程通用弹窗 ---------- */
  UI.reviewModal = function (opt) {
    UI.modal({
      title: opt.title,
      body: '<div class="hint-box">' + (opt.hint || '') + '</div>' +
        (opt.info || '') +
        UI.field('评审结论',
          '<select class="select" id="rv-result"><option value="approved">通过</option><option value="rejected">不通过 / 退回</option></select>') +
        UI.field('评审意见', '<textarea class="textarea" id="rv-comment" placeholder="请填写评审意见…"></textarea>'),
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="rv-ok">提交评审</button>',
      onOpen: function (m, close) {
        m.querySelector('#rv-ok').addEventListener('click', function () {
          var result = m.querySelector('#rv-result').value;
          var comment = m.querySelector('#rv-comment').value.trim();
          if (result === 'rejected' && !comment) { UI.toast('退回时必须填写意见', 'warn'); return; }
          close(); opt.onSubmit(result, comment);
        });
      }
    });
  };

  window.UI = UI;
})();
