/* ============================================================
 * M2 开源项目 — 全员可上传、全员可浏览；协作/评审/归档增强
 * ============================================================ */
(function () {
  'use strict';
  var A = window.APP, esc = A.esc;
  var MOD = { id: 'repos', num: 'M2', title: '开源项目', sub: '所有人可上传 · 所有人可浏览 · 共同维护' };
  var tab = 'public';

  function memberName(id) { return window.DB.member(id).name; }
  function openLabel(r) {
    if (r.openStatus === 'approved' && r.visibility === 'public') return '<span class="badge green">已开源</span>';
    if (r.openStatus === 'pending') return '<span class="badge amber">评审中</span>';
    if (r.openStatus === 'rejected') return '<span class="badge red">已退回</span>';
    return '<span class="badge gray">私有</span>';
  }

  MOD.render = function (el) {
    var D = window.DB.data, me = D.currentUser;
    var all = D.repos;
    var list = all.filter(function (r) {
      if (tab === 'public') return r.openStatus === 'approved' && r.visibility === 'public' && !r.archived;
      if (tab === 'pending') return r.openStatus === 'pending';
      if (tab === 'mine') return r.ownerId === me || r.contributors.indexOf(me) >= 0;
      if (tab === 'review') return r.openStatus === 'pending' && r.ownerId !== me;
      if (tab === 'archived') return r.archived;
      return !r.archived;
    });
    var pending = all.filter(function (r) { return r.openStatus === 'pending'; }).length;
    var pub = all.filter(function (r) { return r.visibility === 'public' && r.openStatus === 'approved'; }).length;

    el.innerHTML =
      window.UI.pageHead('开源项目', '所有成员均可上传开源项目，也都能浏览社团内全部开源项目。',
        '<button class="btn" id="r-doc">使用说明</button>' +
        '<button class="btn btn-primary" id="r-add">+ 上传开源项目</button>') +
      '<div class="hint-box">开放规则：任何成员（含无职务会员）都可以上传项目并立即被全员看到；评审、License 与贡献记录是可选增强，不阻碍浏览。</div>' +
      '<div class="grid grid-4 mb16">' +
        window.UI.statCard('开源项目', pub, '全员可见', '◉', '#059669', 'up') +
        window.UI.statCard('项目总数', all.length, '含草稿与归档', '▤', '#2563eb') +
        window.UI.statCard('待评审', pending, '可选增强', '◷', '#d97706') +
        window.UI.statCard('已归档', all.filter(function (r) { return r.archived; }).length, '只读保留', '▣', '#7c3aed') +
      '</div>' +
      '<div class="card card-pad mb16" style="padding:12px 16px">' +
        '<div class="flex wrap" style="gap:0">' +
        ['上传项目', '全员可见', '可选评审', 'Fork / 共同维护', '贡献留痕', '结项归档'].map(function (s, i) {
          return '<div class="flex" style="gap:6px"><span class="badge ' + (i === 0 || i === 1 ? 'blue' : i === 2 ? 'amber' : 'gray') + '">' + (i + 1) + '</span>' +
            '<span style="font-size:11px;color:var(--text-2)">' + s + '</span>' +
            (i < 5 ? '<span style="color:var(--border-strong);margin:0 4px">→</span>' : '') + '</div>';
        }).join('') + '</div></div>' +
      '<div class="tabs">' + [
        ['public', '开源项目资源'], ['all', '全部项目'], ['pending', '待评审'], ['mine', '我上传的'], ['review', '待我评审'], ['archived', '已归档']
      ].map(function (t) { return '<div class="tab' + (tab === t[0] ? ' active' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</div>'; }).join('') + '</div>' +
      '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>仓库</th><th>负责人</th><th>技术栈</th><th>语言</th><th>开源状态</th><th>版本</th><th>更新时间</th><th>操作</th>' +
      '</tr></thead><tbody>' +
        (list.length ? list.map(function (r) {
          return '<tr class="row-click" data-view="' + r.id + '">' +
            '<td><div class="name-cell">' + esc(r.name) + '</div><div class="hint">' + esc(r.desc.slice(0, 34)) + (r.desc.length > 34 ? '…' : '') + '</div></td>' +
            '<td>' + esc(memberName(r.ownerId)) + '</td>' +
            '<td>' + r.tech.map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join('') + '</td>' +
            '<td>' + esc(r.language) + '</td><td>' + openLabel(r) + (r.archived ? ' <span class="badge gray">只读</span>' : '') + '</td>' +
            '<td class="mono">' + (r.versions || []).length + ' 个</td><td class="muted">' + esc(r.updatedAt) + '</td>' +
            '<td><div class="actions">' +
              (r.openStatus === 'normal' && r.ownerId === me ? '<button class="btn btn-sm" data-apply="' + r.id + '">申请开源</button>' : '') +
              (r.openStatus === 'pending' && window.DB.has('repo.approve') ? '<button class="btn btn-sm btn-primary" data-review="' + r.id + '">评审</button>' : '') +
              (r.openStatus === 'approved' && r.visibility !== 'public' ? '<button class="btn btn-sm btn-success" data-open="' + r.id + '">开启开源</button>' : '') +
              (r.visibility === 'public' && !r.archived && r.ownerId !== me ? '<button class="btn btn-sm" data-fork="' + r.id + '">Fork / 提交</button>' : '') +
              '<button class="btn btn-sm" data-view="' + r.id + '">详情</button>' +
            '</div></td></tr>';
        }).join('') : '<tr><td colspan="8">' + window.UI.empty('该分类下暂无仓库') + '</td></tr>') +
      '</tbody></table></div></div>';

    window.UI.on(el, 'click', '[data-tab]', function (e, t) { tab = t.getAttribute('data-tab'); MOD.render(el); });
    el.querySelector('#r-add').addEventListener('click', function () { if (window.DB.require('repo.upload')) createForm(); });
    el.querySelector('#r-doc').addEventListener('click', showFlow);
    window.UI.on(el, 'click', '[data-view]', function (e, t) { detail(t.getAttribute('data-view')); });
    window.UI.on(el, 'click', '[data-apply]', function (e, t) {
      e.stopPropagation(); if (window.DB.require('repo.upload')) applyOpen(t.getAttribute('data-apply'));
    });
    window.UI.on(el, 'click', '[data-review]', function (e, t) {
      e.stopPropagation(); if (window.DB.require('repo.approve')) reviewForm(t.getAttribute('data-review'));
    });
    window.UI.on(el, 'click', '[data-open]', function (e, t) {
      e.stopPropagation(); if (window.DB.require('repo.approve')) openSource(t.getAttribute('data-open'));
    });
    window.UI.on(el, 'click', '[data-fork]', function (e, t) {
      e.stopPropagation(); if (window.DB.require('repo.view')) contribute(t.getAttribute('data-fork'));
    });
  };

  function showFlow() {
    window.UI.modal({
      title: '开源项目 · 使用说明',
      wide: true,
      body: '<div class="hint-box">资源库对全体成员开放：任何人都能上传，任何人都能浏览全部开源项目。评审与贡献记录是可选增强，不影响浏览。</div>' +
        [
          ['1. 上传（全员）', '任何成员点击「上传开源项目」，填写名称、说明、技术栈、运行方式与 License，上传压缩包或填写 Git 地址。'],
          ['2. 立即可见', '提交后项目直接进入「开源项目资源」列表，所有成员都能看到并查看详情，无需审批。'],
          ['3. 自动登记与检查', '系统自动生成档案（负责人、语言、更新时间），并扫描密钥/隐私数据、检查 README，结果留档。'],
          ['4. 可选评审认证', '需要背书的仓库可申请评审；评审人给出结论，通过后标记为已认证，便于筛选优质项目。'],
          ['5. 共同维护', '其他会员可 Fork / 提交修改，由负责人评审合入；贡献者记录进个人成果档案。'],
          ['6. 归档', '项目结项后转为只读归档，保留历史版本，避免半成品长期占用首页。']
        ].map(function (x) {
          return '<div class="card card-pad" style="margin-bottom:10px"><div style="font-weight:700;color:var(--primary);font-size:13px">' + x[0] + '</div><div class="hint" style="font-size:12px;color:var(--text-2);margin-top:4px">' + x[1] + '</div></div>';
        }).join('')
    });
  }

  function createForm() {
    window.UI.modal({
      title: '上传开源项目',
      wide: true,
      body: '<div class="hint-box">上传后立即进入「开源项目资源」，全员可见。系统仍会做 README 与密钥/隐私检查，检查结果随档案留档；可选择后续申请评审认证。</div>' +
        '<div class="form-grid">' +
          window.UI.field('仓库名称', '<input class="input" id="c-name" placeholder="如：campus-helper">') +
          window.UI.field('主要语言', '<select class="select" id="c-lang"><option>JavaScript</option><option>TypeScript</option><option>Python</option><option>Java</option><option>C++</option><option>Go</option><option>其他</option></select>') +
        '</div>' +
        window.UI.field('项目说明', '<textarea class="textarea" id="c-desc" placeholder="项目目标、功能与适用场景"></textarea>') +
        '<div class="form-grid">' +
          window.UI.field('技术栈（逗号分隔）', '<input class="input" id="c-tech" placeholder="Vue3，Node.js，MySQL">') +
          window.UI.field('运行方式', '<input class="input" id="c-run" placeholder="npm install && npm run dev">') +
        '</div>' +
        '<div class="form-grid">' +
          window.UI.field('上传方式', '<select class="select" id="c-mode"><option value="zip">代码压缩包 (.zip)</option><option value="git">Git 推送地址</option></select>') +
          window.UI.field('压缩包 / Git 地址', '<input class="input" id="c-src" placeholder="选择文件或填写仓库地址">') +
        '</div>' +
        window.UI.field('开源许可证', '<select class="select" id="c-lic"><option>MIT</option><option>Apache-2.0</option><option>GPL-3.0</option><option>BSD-3-Clause</option><option>CC-BY-4.0</option><option>未设置</option></select>') +
        window.UI.field('README 内容（用于文档完整性检查）', '<textarea class="textarea" id="c-readme" placeholder="请粘贴 README 内容；留空将视为缺少 README"></textarea>') +
        '<div class="flex wrap">' +
          '<label class="flex" style="font-size:12px"><input type="checkbox" id="c-secret"> 我确认代码中含有测试用密钥 / 隐私数据（将触发风险提示）</label>' +
        '</div>',
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="c-ok">创建并提交检查</button>',
      onOpen: function (m, close) {
        m.querySelector('#c-ok').addEventListener('click', function () {
          var name = m.querySelector('#c-name').value.trim();
          var desc = m.querySelector('#c-desc').value.trim();
          if (!name || !desc) { window.UI.toast('仓库名称与项目说明必填', 'warn'); return; }
          var readme = m.querySelector('#c-readme').value.trim();
          var secretFlag = m.querySelector('#c-secret').checked;
          var combined = (desc + ' ' + readme + ' ' + m.querySelector('#c-run').value).toLowerCase();
          var kw = ['password', 'token', 'secret', 'api_key', '私钥', '密码'].filter(function (k) { return combined.indexOf(k) >= 0; });
          var risk = secretFlag || kw.length > 0;
          var tech = m.querySelector('#c-tech').value.split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean);
          var lic = m.querySelector('#c-lic').value;
          var r = {
            id: A.uid('r'), name: name, ownerId: window.DB.data.currentUser, contributors: [],
            desc: desc, tech: tech, run: m.querySelector('#c-run').value.trim(), language: m.querySelector('#c-lang').value,
            visibility: 'public', openStatus: 'approved', license: lic === '未设置' ? '' : lic,
            readme: !!readme, hasSecret: risk,
            versions: ['v0.1.0'], reviews: [], contributions: [],
            createdAt: A.d(0), updatedAt: A.d(0), archived: false,
            intake: { mode: m.querySelector('#c-mode').value, source: m.querySelector('#c-src').value.trim(),
              readmeOk: !!readme, secretOk: !risk, keywordHits: kw, time: A.ts() }
          };
          window.DB.data.repos.unshift(r);
          window.DB.save(); window.DB.audit('代码仓库', '上传开源项目', name, '全员可见' + (risk ? '；检出风险项：' + (kw.join(',') || '用户勾选') : '；基础检查通过'));
          window.DB.notify('开源项目 ' + name + ' 已上传，全员可浏览', '开源', 'all');
          close();
          window.UI.toast('项目已上传并进入开源资源库，全员可见；检查结果：' + (risk ? '发现风险项，建议尽快处理' : '通过'), risk ? 'warn' : 'success');
          window.App.refresh();
          setTimeout(function () { detail(r.id); }, 120);
        });
      }
    });
  }

  function detail(id) {
    var r = window.DB.data.repos.find(function (x) { return x.id === id; });
    if (!r) return;
    var me = window.DB.data.currentUser;
    var contribs = r.contributions || [];
    var revs = r.reviews || [];
    window.UI.modal({
      title: '仓库详情 · ' + r.name,
      wide: true,
      body: '<div class="flex wrap mb16">' + openLabel(r) +
        (r.archived ? '<span class="badge gray">只读归档</span>' : '') +
        (r.readme ? '<span class="badge green">README 完整</span>' : '<span class="badge red">缺 README</span>') +
        (r.hasSecret ? '<span class="badge red">检出疑似密钥</span>' : '<span class="badge green">密钥检查通过</span>') +
        '<div class="spacer"></div><span class="hint">最近更新 ' + esc(r.updatedAt) + '</span></div>' +
        '<dl class="desc">' +
          '<dt>负责人</dt><dd>' + esc(memberName(r.ownerId)) + '</dd>' +
          '<dt>参与人</dt><dd>' + (r.contributors.length ? r.contributors.map(memberName).map(esc).join('、') : '<span class="hint">暂无</span>') + '</dd>' +
          '<dt>技术栈</dt><dd>' + r.tech.map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join('') + '</dd>' +
          '<dt>运行方式</dt><dd class="mono">' + esc(r.run || '-') + '</dd>' +
          '<dt>许可证</dt><dd>' + (r.license ? '<span class="badge blue">' + esc(r.license) + '</span>' : '<span class="hint">未设置</span>') + '</dd>' +
        '</dl>' +
        '<p class="hint" style="margin-top:12px">' + esc(r.desc) + '</p>' +
        (r.intake ? '<div class="section-title">自动登记与检查</div><div class="hint-box" style="color:var(--text-2);background:var(--surface-2);border-color:var(--border)">' +
          '上传方式：' + esc(r.intake.mode === 'zip' ? '代码压缩包' : 'Git 推送') + '　|　来源：' + esc(r.intake.source || '-') + '　|　检查时间：' + esc(r.intake.time) +
          '<br>README：' + (r.intake.readmeOk ? '通过' : '缺失') + '　|　密钥/隐私：' + (r.intake.secretOk ? '未检出' : '检出 ' + esc(r.intake.keywordHits.join(','))) + '</div>' : '') +
        '<div class="section-title">版本记录</div><div class="flex wrap">' +
          (r.versions || []).map(function (v) { return '<span class="badge blue mono">' + esc(v) + '</span>'; }).join('') + '</div>' +
        '<div class="section-title">评审记录</div>' +
        (revs.length ? '<div class="timeline">' + revs.map(function (v) {
          return '<div class="tl-item"><div class="t">' + esc(v.time) + ' · ' + esc(memberName(v.reviewer)) + '</div>' +
            '<div class="c">' + window.UI.statusBadge(v.result === '通过' ? 'approved' : 'rejected') + ' ' + esc(v.comment) + '</div></div>';
        }).join('') + '</div>' : '<div class="hint">暂无评审记录</div>') +
        '<div class="section-title">共同维护 · 提交记录</div>' +
        (contribs.length ? '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>提交人</th><th>说明</th><th>状态</th><th>时间</th><th></th></tr></thead><tbody>' +
          contribs.map(function (c, i) {
            return '<tr><td>' + esc(memberName(c.memberId)) + '</td><td>' + esc(c.note) + '</td><td>' + window.UI.statusBadge(c.status) + '</td>' +
              '<td class="muted">' + esc(c.time) + '</td><td>' + (!r.archived && c.status === '待审核' && r.ownerId === me ?
                '<button class="btn btn-sm btn-primary" data-merge="' + i + '">评审合入</button>' : '') + '</td></tr>';
          }).join('') + '</tbody></table></div></div>' : '<div class="hint">暂无 Fork / 提交记录</div>'),
      foot:
        (r.openStatus === 'normal' && r.ownerId === me ? '<button class="btn" id="d-apply">申请开源评审</button>' : '') +
        (r.openStatus === 'pending' && window.DB.has('repo.approve') ? '<button class="btn btn-primary" id="d-review">开源评审</button>' : '') +
        (r.openStatus === 'approved' && r.visibility !== 'public' ? '<button class="btn btn-success" id="d-open">开启开源</button>' : '') +
        (r.visibility === 'public' && !r.archived && r.ownerId !== me ? '<button class="btn" id="d-fork">Fork / 提交修改</button>' : '') +
        (!r.archived && r.ownerId === me ? '<button class="btn" id="d-archive">结项归档</button>' : '') +
        '<button class="btn" data-close>关闭</button>',
      onOpen: function (m, close) {
        var b = function (s) { return m.querySelector(s); };
        if (b('#d-apply')) b('#d-apply').addEventListener('click', function () { close(); applyOpen(id); });
        if (b('#d-review')) b('#d-review').addEventListener('click', function () { close(); reviewForm(id); });
        if (b('#d-open')) b('#d-open').addEventListener('click', function () { close(); openSource(id); });
        if (b('#d-fork')) b('#d-fork').addEventListener('click', function () { close(); contribute(id); });
        if (b('#d-archive')) b('#d-archive').addEventListener('click', function () {
          window.UI.confirm('结项归档', '归档后仓库转为只读，保留全部历史版本。确认继续？', function () {
            r.archived = true; r.visibility = 'private';
            window.DB.save(); window.DB.audit('代码仓库', '结项归档', r.name, '转为只读');
            window.UI.toast('已归档', 'success'); close(); window.App.refresh();
          });
        });
        window.UI.on(m, 'click', '[data-merge]', function (e, t) {
          var i = +t.getAttribute('data-merge');
          var c = contribs[i];
          window.UI.confirm('评审合入', '确认将 ' + memberName(c.memberId) + ' 的提交「' + esc(c.note) + '」合入？', function () {
            c.status = 'approved';
            if (r.contributors.indexOf(c.memberId) < 0) r.contributors.push(c.memberId);
            r.versions.push('v1.' + (r.versions.length) + '.0');
            r.updatedAt = A.d(0);
            // 贡献记入个人成果档案
            window.DB.data.achievements.push({ id: A.uid('a'), memberId: c.memberId, type: '开源仓库',
              title: '开源仓库 ' + r.name + ' 代码贡献', date: A.d(0), proof: '仓库提交记录', status: 'approved' });
            window.DB.save(); window.DB.audit('代码仓库', '合入贡献', r.name, memberName(c.memberId) + '：' + c.note);
            window.DB.notify('你在 ' + r.name + ' 的提交已合入，已计入成果档案', '贡献', c.memberId);
            window.UI.toast('已合入，贡献已记入个人成果档案', 'success'); close(); window.App.refresh();
          });
        });
      }
    });
  }

  function applyOpen(id) {
    var r = window.DB.data.repos.find(function (x) { return x.id === id; });
    window.UI.confirm('申请开源评审', '提交后仓库进入待评审队列，由技术部评审人检查代码质量与文档完整性。确认提交？', function () {
      r.openStatus = 'pending';
      window.DB.save(); window.DB.audit('代码仓库', '申请开源', r.name, '提交评审');
      window.DB.notify('仓库 ' + r.name + ' 申请开源，请评审', '评审', 'm1');
      window.UI.toast('已提交开源评审', 'success'); window.App.refresh();
    });
  }

  function reviewForm(id) {
    var r = window.DB.data.repos.find(function (x) { return x.id === id; });
    window.UI.reviewModal({
      title: '开源评审 · ' + r.name,
      hint: '请核对代码质量、README 完整性与密钥/隐私检查结果。不通过需填写退回意见。',
      info: '<div class="hint" style="margin-bottom:12px">负责人：' + esc(memberName(r.ownerId)) +
        '　|　README：' + (r.readme ? '完整' : '<b style="color:var(--danger)">缺失</b>') +
        '　|　密钥检查：' + (r.hasSecret ? '<b style="color:var(--danger)">检出风险</b>' : '通过') + '</div>',
      onSubmit: function (result, comment) {
        r.reviews.push({ reviewer: window.DB.data.currentUser, result: result === 'approved' ? '通过' : '不通过', comment: comment, time: A.d(0) });
        r.openStatus = result;
        window.DB.save();
        window.DB.audit('代码仓库', '开源评审', r.name, (result === 'approved' ? '通过' : '不通过') + '：' + comment);
        window.DB.notify('仓库 ' + r.name + ' 开源评审' + (result === 'approved' ? '通过，请补充 License 开启开源' : '未通过，请补充后重新提交'), '评审', r.ownerId);
        window.UI.toast('评审已提交', 'success'); window.App.refresh();
      }
    });
  }

  function openSource(id) {
    var r = window.DB.data.repos.find(function (x) { return x.id === id; });
    window.UI.modal({
      title: '开启开源 · ' + r.name,
      body: '<div class="hint-box">评审已通过。开启后仓库进入「社团开源库」，全员可检索、Fork 与提交修改。</div>' +
        window.UI.field('选择 License',
          '<select class="select" id="o-lic"><option>MIT</option><option>Apache-2.0</option><option>GPL-3.0</option><option>BSD-3-Clause</option><option>CC-BY-4.0</option></select>') +
        window.UI.field('使用说明（对外展示）', '<textarea class="textarea" id="o-use" placeholder="安装、运行与贡献指南"></textarea>'),
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-success" id="o-ok">确认开源</button>',
      onOpen: function (m, close) {
        m.querySelector('#o-ok').addEventListener('click', function () {
          r.license = m.querySelector('#o-lic').value;
          r.usage = m.querySelector('#o-use').value.trim();
          r.visibility = 'public'; r.openStatus = 'approved'; r.updatedAt = A.d(0);
          window.DB.save(); window.DB.audit('代码仓库', '开启开源', r.name, 'License ' + r.license);
          window.DB.notify('仓库 ' + r.name + ' 已进入社团开源库', '开源', 'all');
          close(); window.UI.toast('已开启开源，仓库进入社团开源库', 'success'); window.App.refresh();
        });
      }
    });
  }

  function contribute(id) {
    var r = window.DB.data.repos.find(function (x) { return x.id === id; });
    window.UI.modal({
      title: 'Fork / 提交修改 · ' + r.name,
      body: '<div class="hint-box">提交后由仓库负责人评审合入；合入后你的贡献将自动记入个人成果档案。</div>' +
        window.UI.field('修改说明', '<textarea class="textarea" id="f-note" placeholder="简述本次修改内容与目的"></textarea>') +
        window.UI.field('分支 / 提交标识', '<input class="input" id="f-branch" placeholder="feat/xxx">'),
      foot: '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="f-ok">提交修改</button>',
      onOpen: function (m, close) {
        m.querySelector('#f-ok').addEventListener('click', function () {
          var note = m.querySelector('#f-note').value.trim();
          if (!note) { window.UI.toast('请填写修改说明', 'warn'); return; }
          r.contributions = r.contributions || [];
          r.contributions.push({ memberId: window.DB.data.currentUser, note: note, status: '待审核', time: A.ts() });
          window.DB.save(); window.DB.audit('代码仓库', 'Fork 提交', r.name, note);
          window.DB.notify('收到新的提交评审：' + r.name, '评审', r.ownerId);
          close(); window.UI.toast('已提交，等待仓库负责人评审', 'success'); window.App.refresh();
        });
      }
    });
  }

  window.MODULES = window.MODULES || {};
  window.MODULES.repos = MOD;
})();
