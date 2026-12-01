/* ============================================================
 * store.js — 数据层：多社团 / 登录会话 / 角色权限 / 群聊 / 持久化
 * ============================================================ */
(function () {
  'use strict';

  var LEGACY_KEY = 'club_system_v1';
  var SESSION_KEY = 'club_system_session_v1';
  function dataKey(sid) { return 'club_system_v1_' + sid; }

  var SOCIETIES = [
    { id: 'star', name: '星辰计算机社团', short: '星辰', advisor: '郑教授', founded: '2018-09', motto: '以代码会友，以创造成长',
      intro: '星辰计算机社团成立于 2018 年，是校内聚焦算法竞赛、开源开发与工程实践的学生社团。我们坚持“做中学”，通过项目制学习、代码开源协作与竞赛集训，让每位成员都能把想法变成可运行的作品。社团定期举办技术分享、招新体验营与开源工作坊，并建有全员群与骨干群用于日常协作。' },
    { id: 'green', name: '青禾创新社团', short: '青禾', advisor: '吴教授', founded: '2019-03', motto: '创新源于好奇，成长来自实践',
      intro: '青禾创新社团是一个跨学科创新实践社团，关注智能硬件、数据应用与产品设计。社团以“问题导向、快速原型”为方法，组织成员参与创新创业竞赛与企业实习对接，鼓励把课堂知识落到真实场景。' },
    { id: 'blue', name: '蓝湾设计与工程社团', short: '蓝湾', advisor: '孔教授', founded: '2020-06', motto: '设计有温度，工程有力量',
      intro: '蓝湾设计与工程社团连接设计与工程两类能力，成员覆盖交互设计、嵌入式与前端开发。社团通过联合项目、作品评审与开源协作，培养既能画图也能写代码的复合型成员。' }
  ];
  var NAME_SETS = {
    star: null,
    green: ['林悦', '何舟', '苏晴', '郑野', '许知远', '唐宁', '顾言', '叶澜', '沈青', '白露', '程野', '韩笑', '吴教授'],
    blue: ['江屹', '秦朗', '宋雨', '方舟', '程意', '罗嘉', '谢宁', '高远', '邹凯', '孟夏', '袁野', '傅雪', '孔教授']
  };

  function uid(prefix) {
    return (prefix || 'id') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function d(offsetDays) {
    var t = new Date();
    t.setDate(t.getDate() + (offsetDays || 0));
    return t.toISOString().slice(0, 10);
  }
  function ts() {
    return new Date().toLocaleString('zh-CN', { hour12: false });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var PERMISSIONS = [
    { id: 'member.view', name: '查看成员档案' },
    { id: 'member.edit', name: '编辑成员档案' },
    { id: 'member.import', name: '批量导入/导出成员' },
    { id: 'repo.view', name: '查看仓库' },
    { id: 'repo.upload', name: '上传/推送代码' },
    { id: 'repo.approve', name: '开源评审' },
    { id: 'repo.open', name: '开源项目上传与浏览（全员）' },
    { id: 'role.view', name: '查看职务与权限' },
    { id: 'role.change', name: '职务变更审批' },
    { id: 'role.transition', name: '社团换届管理' },
    { id: 'ach.view', name: '查看成果档案' },
    { id: 'ach.audit', name: '成果审核' },
    { id: 'event.manage', name: '活动管理' },
    { id: 'project.manage', name: '项目管理' },
    { id: 'mentor.manage', name: '导师与机会管理' },
    { id: 'notify.manage', name: '通知配置' },
    { id: 'data.export', name: '数据导出' },
    { id: 'audit.view', name: '查看审计日志' },
    { id: 'finance.view', name: '财务信息查看' },
    { id: 'chat.pin', name: '群消息置顶/清理' }
  ];

  // 全员基础权限
  var BASE_PERMS = ['repo.view', 'repo.upload', 'repo.open', 'chat.send'];

  var ALL_PERMS = PERMISSIONS.map(function (p) { return p.id; }).concat(['chat.send']);

  var ROLE_DEFS = [
    { id: 'advisor', name: '指导老师', color: '#be123c', perms: ALL_PERMS.slice(), supreme: true },
    { id: 'president', name: '会长', color: '#c2410c', perms: ALL_PERMS.slice(), supreme: true },
    { id: 'vp', name: '副会长', color: '#b45309', perms: ['member.view', 'member.edit', 'member.import', 'repo.view', 'repo.upload', 'repo.approve', 'role.view', 'ach.view', 'ach.audit', 'event.manage', 'project.manage', 'mentor.manage', 'notify.manage', 'data.export', 'chat.send'] },
    { id: 'tech_lead', name: '技术部长', color: '#1d4ed8', perms: ['member.view', 'repo.view', 'repo.upload', 'repo.approve', 'ach.view', 'ach.audit', 'project.manage', 'data.export', 'chat.send'] },
    { id: 'finance', name: '财务专员', color: '#047857', perms: ['member.view', 'finance.view', 'data.export', 'chat.send'] },
    { id: 'finance_audit', name: '财务监督专员', color: '#0f766e', perms: ['member.view', 'finance.view', 'audit.view', 'data.export', 'chat.send'] },
    { id: 'event_lead', name: '活动部长', color: '#7c3aed', perms: ['member.view', 'event.manage', 'notify.manage', 'ach.view', 'chat.send'] },
    { id: 'pr_lead', name: '宣传部长', color: '#db2777', perms: ['member.view', 'notify.manage', 'event.manage', 'repo.view', 'ach.view', 'chat.send'] },
    { id: 'pr_officer', name: '宣传专员', color: '#e11d48', perms: ['member.view', 'notify.manage', 'event.manage', 'repo.view', 'repo.upload', 'ach.view', 'chat.send'] }
  ];

  // 骨干成员群角色：指导老师、会长、副会长、财务专员、财务监督专员、宣传专员
  var BACKBONE_ROLES = ['advisor', 'president', 'vp', 'finance', 'finance_audit', 'pr_officer'];
  var SUPREME_ROLES = ['advisor', 'president'];

  function seed(society) {
    var names = NAME_SETS[society.id] || null;
    var nm = function (i, fallback) { return names ? names[i] : fallback; };
    var members = [
      ['m1', nm(0, '张伟'), '20210001', '2021级', '算法', ['Python', '机器学习', 'ACM'], d(-900), 'active'],
      ['m2', nm(1, '李娜'), '20210002', '2021级', 'Web开发', ['Vue', 'Node.js', 'UI设计'], d(-880), 'active'],
      ['m3', nm(2, '王强'), '20220001', '2022级', '嵌入式', ['C++', 'STM32', 'ROS'], d(-700), 'active'],
      ['m4', nm(3, '刘洋'), '20220002', '2022级', '数据科学', ['SQL', 'Pandas', '可视化'], d(-690), 'active'],
      ['m5', nm(4, '陈静'), '20220003', '2022级', '算法', ['Java', '数据结构', '竞赛'], d(-660), 'active'],
      ['m6', nm(5, '杨帆'), '20230001', '2023级', 'Web开发', ['React', 'TypeScript'], d(-420), 'active'],
      ['m7', nm(6, '赵敏'), '20230002', '2023级', '设计', ['Figma', '交互设计'], d(-400), 'active'],
      ['m8', nm(7, '黄磊'), '20230003', '2023级', '嵌入式', ['Arduino', '电路'], d(-380), 'active'],
      ['m9', nm(8, '周婷'), '20220004', '2022级', '数据科学', ['Python', '爬虫'], d(-650), 'left'],
      ['m10', nm(9, '吴昊'), '20210005', '2021级', 'Web开发', ['Go', 'Docker'], d(-890), 'alumni'],
      ['m11', nm(10, '徐蕾'), '20230004', '2023级', '算法', ['C++', '算法竞赛'], d(-20), 'active'],
      ['m12', nm(11, '孙浩'), '20230005', '2023级', '设计', ['PS', '视频剪辑'], d(-18), 'active']
    ].map(function (r) {
      return {
        id: r[0], name: r[1], studentId: r[2], grade: r[3], direction: r[4],
        skills: r[5], joinDate: r[6], status: r[7], password: '123456', societyId: society.id,
        history: [{ time: r[6], action: '创建档案', detail: '加入社团' }]
      };
    });
    members[8].history.push({ time: d(-30), action: '状态变更', detail: 'active → left（离会）' });
    members[9].history.push({ time: d(-120), action: '状态变更', detail: 'active → alumni（毕业归档）' });
    members.push({
      id: 'm13', name: nm(12, society.advisor), studentId: 'T2020001', grade: '教师', direction: '指导',
      skills: ['科研指导', '项目指导'], joinDate: d(-950), status: 'active', password: '123456', societyId: society.id,
      group: '学科组', awards: [], papers: [{ title: '学生创新项目指导成果', journal: '校级教学成果', date: '2025-09' }],
      openLinks: [], internships: [], bio: '社团指导老师，负责社团整体方向、学术指导与骨干管理。',
      history: [{ time: d(-950), action: '创建档案', detail: '受聘为指导老师' }]
    });

    var DETAILS = {
      m1: { group: '竞赛组', awards: [{ name: '全国大学生数学建模竞赛 省一等奖', date: '2025-11', project: '建模竞赛' }, { name: '蓝桥杯 C++ 组 国三等奖', date: '2025-04', project: '算法竞赛' }], papers: [], openLinks: [{ name: 'image-classifier', url: 'https://github.com/club/image-classifier' }], internships: [] },
      m2: { group: '学科组', awards: [{ name: '校级优秀学生干部', date: '2025-06', project: '社团工作' }], papers: [{ title: '轻量级校园服务小程序设计与实现', journal: '校级学术期刊', date: '2026-03' }], openLinks: [{ name: 'campus-helper', url: 'https://github.com/club/campus-helper' }], internships: [{ company: '某科技有限公司', role: '前端开发实习', period: '2026-07 ~ 2026-09' }] },
      m3: { group: '学科组', awards: [{ name: '全国大学生智能汽车竞赛 省二等奖', date: '2025-08', project: '智能车' }], papers: [], openLinks: [{ name: 'smart-greenhouse（评审中）', url: 'https://github.com/club/smart-greenhouse' }], internships: [] },
      m4: { group: '就业组', awards: [{ name: '校级数据分析大赛 三等奖', date: '2025-10', project: '数据可视化' }], papers: [], openLinks: [{ name: 'campus-helper（贡献者）', url: 'https://github.com/club/campus-helper' }], internships: [{ company: '某互联网公司', role: '数据分析实习', period: '2026-08 ~ 至今' }] },
      m5: { group: '竞赛组', awards: [{ name: 'ACM-ICPC 亚洲区域赛 铜奖', date: '2025-10', project: 'ACM 竞赛' }], papers: [], openLinks: [{ name: 'algo-notes', url: 'https://github.com/club/algo-notes' }, { name: 'image-classifier（贡献者）', url: 'https://github.com/club/image-classifier' }], internships: [] },
      m6: { group: '学科组', awards: [], papers: [], openLinks: [{ name: 'campus-helper（贡献者）', url: 'https://github.com/club/campus-helper' }], internships: [{ company: '某互联网公司', role: '前端开发实习', period: '2026-09 ~ 至今' }] },
      m7: { group: '宣传组', awards: [{ name: '校园海报设计大赛 一等奖', date: '2025-12', project: '视觉设计' }], papers: [], openLinks: [], internships: [] },
      m8: { group: '就业组', awards: [{ name: '电子设计竞赛 校二等奖', date: '2025-07', project: '智能温室' }], papers: [], openLinks: [], internships: [{ company: '某智能装备公司', role: '硬件实习', period: '2026-09 ~ 至今' }] },
      m9: { group: '竞赛组', awards: [{ name: '校级数学竞赛 二等奖', date: '2024-11', project: '数学竞赛' }], papers: [], openLinks: [], internships: [] },
      m10: { group: '就业组', awards: [], papers: [], openLinks: [{ name: 'club-portal', url: 'https://github.com/alumni/club-portal' }], internships: [{ company: '某互联网公司', role: '后端开发实习', period: '2025-07 ~ 2025-12' }] },
      m11: { group: '竞赛组', awards: [{ name: '蓝桥杯 C++ 组 省二等奖', date: '2026-05', project: '算法竞赛' }], papers: [], openLinks: [{ name: 'algo-notes（贡献者）', url: 'https://github.com/club/algo-notes' }], internships: [] },
      m12: { group: '宣传组', awards: [{ name: '社团宣传视频优秀作品', date: '2026-04', project: '招新视频' }], papers: [], openLinks: [], internships: [] }
    };
    members.forEach(function (m) {
      var x = DETAILS[m.id] || {};
      m.group = x.group || '学科组';
      m.awards = x.awards || [];
      m.papers = x.papers || [];
      m.openLinks = x.openLinks || [];
      m.internships = x.internships || [];
      m.bio = x.bio || (m.group + '成员，主要方向：' + m.direction + '。');
    });

    var repos = [
      { id: 'r1', name: 'campus-helper', ownerId: 'm2', contributors: ['m6', 'm7'], desc: '校园生活服务小程序，集成课表、失物招领与二手市场。', tech: ['Vue3', 'Node.js', 'MySQL'], run: 'npm install && npm run dev', language: 'JavaScript', visibility: 'public', openStatus: 'approved', license: 'MIT', readme: true, hasSecret: false, versions: ['v1.0.0', 'v1.1.0', 'v1.2.0'], reviews: [{ reviewer: 'm1', result: '通过', comment: '文档完整，无敏感信息', time: d(-60) }], createdAt: d(-200), updatedAt: d(-12), archived: false },
      { id: 'r2', name: 'image-classifier', ownerId: 'm1', contributors: ['m5', 'm11'], desc: '基于 CNN 的图像分类实验仓库，含训练脚本与权重说明。', tech: ['Python', 'PyTorch'], run: 'python train.py --epochs 50', language: 'Python', visibility: 'public', openStatus: 'approved', license: 'Apache-2.0', readme: true, hasSecret: false, versions: ['v0.9.0', 'v1.0.0'], reviews: [{ reviewer: 'm3', result: '通过', comment: '结构清晰，建议补充 LICENSE', time: d(-90) }], createdAt: d(-260), updatedAt: d(-40), archived: false },
      { id: 'r3', name: 'smart-greenhouse', ownerId: 'm3', contributors: ['m8'], desc: 'STM32 智能温室控制系统，含传感器采集与云端上报。', tech: ['C++', 'STM32', 'MQTT'], run: '见 README 硬件接线说明', language: 'C++', visibility: 'private', openStatus: 'pending', license: '', readme: true, hasSecret: false, versions: ['v0.1.0'], reviews: [], createdAt: d(-50), updatedAt: d(-5), archived: false },
      { id: 'r4', name: 'lab-scheduler', ownerId: 'm6', contributors: [], desc: '实验室预约排班工具（初版，功能待完善）。', tech: ['React'], run: 'npm start', language: 'JavaScript', visibility: 'private', openStatus: 'rejected', license: '', readme: false, hasSecret: true, versions: ['v0.1.0'], reviews: [{ reviewer: 'm2', result: '不通过', comment: '检测到疑似密钥，且缺少 README，请补充后重新提交', time: d(-20) }], createdAt: d(-35), updatedAt: d(-20), archived: false },
      { id: 'r5', name: 'algo-notes', ownerId: 'm5', contributors: ['m11', 'm1'], desc: '算法竞赛题解笔记与模板库。', tech: ['C++'], run: '直接阅读 Markdown', language: 'C++', visibility: 'public', openStatus: 'approved', license: 'CC-BY-4.0', readme: true, hasSecret: false, versions: ['v2.0.0'], reviews: [{ reviewer: 'm1', result: '通过', comment: '内容质量高', time: d(-150) }], createdAt: d(-400), updatedAt: d(-150), archived: true }
    ];

    var roles = [
      { memberId: 'm13', roleId: 'advisor', status: 'approved', time: d(-950), by: '系统' },
      { memberId: 'm1', roleId: 'president', status: 'approved', time: d(-800), by: '系统' },
      { memberId: 'm2', roleId: 'vp', status: 'approved', time: d(-700), by: 'm1' },
      { memberId: 'm3', roleId: 'tech_lead', status: 'approved', time: d(-650), by: 'm1' },
      { memberId: 'm4', roleId: 'finance', status: 'approved', time: d(-600), by: 'm1' },
      { memberId: 'm5', roleId: 'finance_audit', status: 'approved', time: d(-600), by: 'm1' },
      { memberId: 'm6', roleId: 'tech_lead', status: 'approved', time: d(-300), by: 'm1' },
      { memberId: 'm7', roleId: 'pr_lead', status: 'approved', time: d(-280), by: 'm2' },
      { memberId: 'm8', roleId: 'event_lead', status: 'approved', time: d(-250), by: 'm2' },
      { memberId: 'm12', roleId: 'pr_officer', status: 'approved', time: d(-120), by: 'm1' },
      { memberId: 'm11', roleId: 'finance', status: 'pending', time: d(-3), by: 'm1' }
    ];

    var achievements = [
      { id: 'a1', memberId: 'm1', type: '竞赛获奖', title: '全国大学生数学建模竞赛 省一等奖', date: d(-180), proof: '获奖证书扫描件.pdf', status: 'approved' },
      { id: 'a2', memberId: 'm5', type: '竞赛获奖', title: 'ACM-ICPC 亚洲区域赛 铜奖', date: d(-200), proof: 'ACM获奖证明.png', status: 'approved' },
      { id: 'a3', memberId: 'm2', type: '论文', title: '《轻量级校园服务小程序设计》校级期刊发表', date: d(-100), proof: '论文录用通知.pdf', status: 'approved' },
      { id: 'a4', memberId: 'm3', type: '专利', title: '一种温室环境自适应调控装置（实用新型）', date: d(-70), proof: '专利受理通知书.pdf', status: 'pending' },
      { id: 'a5', memberId: 'm4', type: '开源仓库', title: 'campus-helper 核心贡献者', date: d(-60), proof: '仓库贡献记录链接', status: 'approved' },
      { id: 'a6', memberId: 'm6', type: '实习就业', title: '某互联网公司前端开发实习', date: d(-30), proof: '实习证明.pdf', status: 'pending' },
      { id: 'a7', memberId: 'm11', type: '竞赛获奖', title: '蓝桥杯 C++ 组 省二等奖', date: d(-15), proof: '', status: 'pending' }
    ];

    var events = [
      { id: 'e1', title: '秋季招新 · 宣讲会', type: '招新', date: d(-45), place: '教学楼 A101', signup: ['m1', 'm2', 'm6', 'm7', 'm11'], checkin: ['m1', 'm2', 'm6'], review: '到场 25 人，宣讲效果良好', archived: true },
      { id: 'e2', title: '秋季招新 · 技术体验营', type: '招新', date: d(-38), place: '实验楼 302', signup: ['m3', 'm5', 'm8', 'm11'], checkin: ['m3', 'm5', 'm11'], review: '完成 Arduino 入门任务', archived: true },
      { id: 'e3', title: '秋季招新 · 项目展示', type: '招新', date: d(-30), place: '大学生活动中心', signup: ['m1', 'm4', 'm7'], checkin: ['m1', 'm4'], review: '', archived: true },
      { id: 'e4', title: '秋季招新 · 面试与双选', type: '招新', date: d(-22), place: '社团活动室', signup: ['m2', 'm6', 'm12'], checkin: ['m2', 'm6', 'm12'], review: '', archived: false },
      { id: 'e5', title: '算法刷题分享会', type: '技术分享', date: d(-10), place: '线上腾讯会议', signup: ['m1', 'm5', 'm11'], checkin: ['m1', 'm5'], review: '', archived: false },
      { id: 'e6', title: '开源协作工作坊', type: '技术分享', date: d(3), place: '实验楼 302', signup: ['m2', 'm6', 'm3'], checkin: [], review: '', archived: false }
    ];

    var projects = [
      { id: 'p1', name: '校园助手小程序 2.0', leaderId: 'm2', members: [{ id: 'm2', role: '负责人' }, { id: 'm6', role: '前端' }, { id: 'm7', role: '设计' }], milestones: [{ name: '需求评审', done: true, date: d(-60) }, { name: '原型定稿', done: true, date: d(-40) }, { name: '开发联调', done: false, date: d(10) }, { name: '上线发布', done: false, date: d(40) }], board: { todo: ['消息通知模块', '个人中心'], doing: ['二手交易模块'], done: ['登录注册', '课表展示'] }, deliverables: ['APK 安装包', '后端接口文档', '部署手册'], status: 'active' },
      { id: 'p2', name: '智能温室原型系统', leaderId: 'm3', members: [{ id: 'm3', role: '负责人' }, { id: 'm8', role: '硬件' }], milestones: [{ name: '硬件选型', done: true, date: d(-45) }, { name: '传感器联调', done: true, date: d(-20) }, { name: '云端接入', done: false, date: d(15) }], board: { todo: ['移动端告警'], doing: ['MQTT 上报'], done: ['温湿度采集', '执行器控制'] }, deliverables: ['硬件原理图', '固件源码', '演示视频'], status: 'active' },
      { id: 'p3', name: '算法竞赛集训队', leaderId: 'm1', members: [{ id: 'm1', role: '负责人' }, { id: 'm5', role: '教练' }, { id: 'm11', role: '队员' }], milestones: [{ name: '选拔赛', done: true, date: d(-80) }, { name: '暑期集训', done: true, date: d(-40) }, { name: '区域赛', done: false, date: d(25) }], board: { todo: ['图论专题'], doing: ['动态规划专题'], done: ['基础数据结构'] }, deliverables: ['训练题库', '参赛名单'], status: 'active' },
      { id: 'p4', name: '招新宣传物料改版', leaderId: 'm7', members: [{ id: 'm7', role: '负责人' }, { id: 'm12', role: '视频' }], milestones: [{ name: '视觉定稿', done: true, date: d(-50) }, { name: '物料制作', done: true, date: d(-30) }], board: { todo: [], doing: [], done: ['海报', '招新视频', '推文模板'] }, deliverables: ['海报源文件', '宣传视频'], status: 'archived' }
    ];

    // 项目介绍与报名申请
    var PROJECT_INTROS = {
      p1: '面向校内师生的生活服务平台，覆盖课表查询、失物招领与二手交易。目标是完成可上线的小程序版本，并沉淀一套可复用的前端工程模板。欢迎前端、设计与测试方向的同学加入。',
      p2: '基于 STM32 与 MQTT 的智能温室原型，实现温湿度采集、执行器控制与云端告警。需要硬件调试、嵌入式开发与移动端展示的同学共同参与。',
      p3: '面向各类算法竞赛的长期集训项目，包含每周专题训练、模拟赛与赛后讲评。面向有一定 C++ 基础、希望冲击省赛及以上奖项的成员。',
      p4: '社团招新视觉物料改版，含海报、招新视频与推文模板，已结项归档。'
    };
    projects.forEach(function (p) {
      p.intro = PROJECT_INTROS[p.id] || p.name + '，由社团成员共同维护的项目。';
      p.applications = p.applications || [];
    });
    var EVENT_INTROS = {
      e1: '新学年第一场集中宣讲，介绍社团方向、骨干团队与招新安排，现场可领取体验任务。',
      e2: '面向新成员的动手体验营，完成 Arduino 入门任务并分组制作小作品。',
      e3: '往届优秀项目集中展示，包含路演与自由交流环节。',
      e4: '招新面试与导师双选，确认入会名单与方向分配。',
      e5: '算法专题分享，覆盖动态规划常见模型与刷题方法论。',
      e6: '带大家走完一次完整的开源协作流程：Fork、提交、评审与合入，适合想参与开源项目的成员。'
    };
    events.forEach(function (e) {
      e.intro = EVENT_INTROS[e.id] || '社团活动，欢迎成员报名参与。';
    });

    var mentors = [
      { id: 't1', name: '李教授', org: '本校计算机学院', directions: ['算法', '数据科学'], tags: ['深度学习', '科研指导'], quota: 2 },
      { id: 't2', name: '王工', org: '某科技有限公司', directions: ['Web开发'], tags: ['前端架构', '职业规划'], quota: 3 },
      { id: 't3', name: '张博士', org: '本校自动化学院', directions: ['嵌入式'], tags: ['机器人', '项目指导'], quota: 1 },
      { id: 't4', name: '陈经理', org: '某互联网公司', directions: ['数据科学', 'Web开发'], tags: ['数据分析', '内推'], quota: 2 }
    ];

    var internships = [
      { id: 'j1', company: '某科技有限公司', role: '前端开发实习生', direction: 'Web开发', slots: 2, location: '本市', deadline: d(20) },
      { id: 'j2', company: '某互联网公司', role: '算法实习生', direction: '算法', slots: 1, location: '远程', deadline: d(15) },
      { id: 'j3', company: '某智能装备公司', role: '嵌入式实习生', direction: '嵌入式', slots: 2, location: '本市', deadline: d(30) }
    ];

    var referrals = [
      { id: 'rf1', jobId: 'j1', memberId: 'm6', mentorId: 't2', status: '已分配', time: d(-5), note: '内推名额 #1' },
      { id: 'rf2', jobId: 'j2', memberId: 'm11', mentorId: 't1', status: '已分配', time: d(-2), note: '内推名额 #1' }
    ];

    var matchRequests = [
      { id: 'mt1', memberId: 'm4', mentorId: 't4', status: '待确认', time: d(-3) },
      { id: 'mt2', memberId: 'm8', mentorId: 't3', status: '已匹配', time: d(-10) }
    ];

    var notifications = [
      { id: 'n1', title: '仓库 smart-greenhouse 待开源评审', type: '评审', target: 'm1', read: false, time: d(0) + ' 09:20' },
      { id: 'n2', title: '成果「专利受理通知书」待审核', type: '成果', target: 'm5', read: false, time: d(-1) + ' 16:40' },
      { id: 'n3', title: '活动「开源协作工作坊」即将开始', type: '提醒', target: 'all', read: false, time: d(0) + ' 08:00' },
      { id: 'n4', title: '骨干群新成员已同步（换届更新）', type: '群聊', target: 'm13', read: false, time: d(-1) + ' 20:10' }
    ];

    var chats = {
      all: [
        { id: 'c1', senderId: 'm1', text: '欢迎加入' + society.name + '！这里是社团全员群，所有成员都可以发言。', time: d(-2) + ' 10:00', pinned: true },
        { id: 'c2', senderId: 'm2', text: '本周六有开源协作工作坊，欢迎大家报名，届时在群里同步签到。', time: d(-1) + ' 15:30' },
        { id: 'c3', senderId: 'm13', text: '请大家遵守群规，重要通知我会在这里发布。', time: d(-1) + ' 16:05' }
      ],
      core: [
        { id: 'c4', senderId: 'm13', text: '这里是社团骨干成员群，仅指导老师与骨干职务成员可见。', time: d(-3) + ' 09:00', pinned: true },
        { id: 'c5', senderId: 'm1', text: '换届后骨干群会自动更新为新一届成员，无需手动拉人。', time: d(-1) + ' 20:10' }
      ]
    };

    var auditLog = [
      { id: 'lg1', time: d(-3) + ' 14:10', actor: 'm1', module: '职务与权限', action: '发起职务变更', target: '徐蕾 → 财务专员', detail: '待审批' },
      { id: 'lg2', time: d(-5) + ' 10:05', actor: 'm2', module: '代码仓库', action: '开源评审', target: 'campus-helper', detail: '通过' },
      { id: 'lg3', time: d(-12) + ' 09:30', actor: 'm6', module: '代码仓库', action: '提交版本', target: 'campus-helper', detail: 'v1.2.0' },
      { id: 'lg4', time: d(-20) + ' 15:22', actor: 'm2', module: '代码仓库', action: '开源评审', target: 'lab-scheduler', detail: '不通过：疑似密钥 + 缺 README' }
    ];

    return {
      version: 2,
      society: { id: society.id, name: society.name, short: society.short, advisor: society.advisor,
        founded: society.founded, motto: society.motto, intro: society.intro },
      semester: '2026-2027-1',
      currentUser: 'm1',
      members: members,
      repos: repos,
      roleBindings: roles,
      roleRequests: [],
      achievements: achievements,
      events: events,
      projects: projects,
      mentors: mentors,
      internships: internships,
      referrals: referrals,
      matchRequests: matchRequests,
      notifications: notifications,
      subscriptions: { email: true, feishu: true, review: true, openSource: true, achievementDeadline: true, event: true },
      auditLog: auditLog,
      chats: chats,
      transitionLog: []
    };
  }

  /* ---------- 读取/迁移 ---------- */
  function migrate(data, society) {
    data.version = 2;
    data.society = data.society || {};
    ['id', 'name', 'short', 'advisor', 'founded', 'motto', 'intro'].forEach(function (k) {
      if (!data.society[k]) data.society[k] = society[k];
    });
    data.currentUser = data.currentUser || 'm1';
    (data.projects || []).forEach(function (p) { if (!p.intro) p.intro = p.name; p.applications = p.applications || []; });
    (data.events || []).forEach(function (e) { if (!e.intro) e.intro = e.title; });
    var groupDefault = { m1: '竞赛组', m2: '学科组', m3: '学科组', m4: '就业组', m5: '竞赛组',
      m6: '学科组', m7: '宣传组', m8: '就业组', m9: '竞赛组', m10: '就业组', m11: '竞赛组', m12: '宣传组' };
    data.members.forEach(function (m) {
      if (!m.group) m.group = groupDefault[m.id] || '学科组';
      if (!m.awards) m.awards = [];
      if (!m.papers) m.papers = [];
      if (!m.openLinks) m.openLinks = [];
      if (!m.internships) m.internships = [];
      if (!m.skills) m.skills = [];
      if (!m.history) m.history = [];
      if (!m.password) m.password = '123456';
      if (!m.societyId) m.societyId = society.id;
    });
    if (!data.members.some(function (m) { return m.id === 'm13'; })) {
      data.members.push({ id: 'm13', name: society.advisor, studentId: 'T2020001', grade: '教师', direction: '指导',
        skills: ['科研指导'], joinDate: d(-950), status: 'active', password: '123456', societyId: society.id,
        group: '学科组', awards: [], papers: [], openLinks: [], internships: [], bio: '社团指导老师。',
        history: [{ time: d(-950), action: '创建档案', detail: '受聘为指导老师' }] });
    }
    if (!data.roleBindings.some(function (r) { return r.roleId === 'advisor'; })) {
      data.roleBindings.push({ memberId: 'm13', roleId: 'advisor', status: 'approved', time: d(-950), by: '系统' });
    }
    if (!data.roleBindings.some(function (r) { return r.roleId === 'pr_officer'; })) {
      data.roleBindings.push({ memberId: 'm12', roleId: 'pr_officer', status: 'approved', time: d(-120), by: 'm1' });
    }
    if (!data.subscriptions || data.subscriptions.event === undefined) {
      data.subscriptions = data.subscriptions || {};
      data.subscriptions.event = true;
    }
    data.chats = data.chats || { all: [], core: [] };
    data.chats.all = data.chats.all || [];
    data.chats.core = data.chats.core || [];
    data.transitionLog = data.transitionLog || [];
    return data;
  }

  function readSociety(sid) {
    var soc = SOCIETIES.find(function (s) { return s.id === sid; }) || SOCIETIES[0];
    try {
      var raw = localStorage.getItem(dataKey(soc.id));
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed) {
          migrate(parsed, soc);
          return parsed;
        }
      }
      // 兼容旧版单社团数据
      if (soc.id === 'star') {
        var legacy = localStorage.getItem(LEGACY_KEY);
        if (legacy) {
          var old = JSON.parse(legacy);
          if (old) { migrate(old, soc); return old; }
        }
      }
    } catch (e) { /* 忽略损坏数据 */ }
    return seed(soc);
  }

  var session = null;
  try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { session = null; }

  /* ---------- 远程同步层（服务端不可用时自动退化为纯本地模式） ---------- */
  var NET = {
    enabled: false, token: null, rev: 0, chain: Promise.resolve(), dirty: false, source: null,
    async call(path, method, body) {
      var opt = { method: method || 'GET', headers: {} };
      if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
      if (this.token) opt.headers.Authorization = 'Bearer ' + this.token;
      var r = await fetch(path, opt);
      var j = {};
      try { j = await r.json(); } catch (e) { j = {}; }
      return { status: r.status, data: j };
    },
    async probe() {
      if (window.location && window.location.protocol === 'file:') { this.enabled = false; return false; }
      try {
        var ctl = new AbortController();
        var timer = setTimeout(function () { ctl.abort(); }, 1200);
        var r = await fetch('api/ping', { signal: ctl.signal });
        clearTimeout(timer);
        if (!r.ok) return false;
        var j = await r.json();
        this.enabled = !!(j && j.ok);
        return this.enabled;
      } catch (e) { this.enabled = false; return false; }
    },
    enqueue() {
      var self = this;
      this.dirty = true;
      this.chain = this.chain.then(function () { return self.flush(); }).catch(function () {});
      return this.chain;
    },
    async flush(force) {
      if (!this.enabled || !this.token || !this.dirty) return;
      this.dirty = false;
      try {
        var body = { data: window.DB.data };
        if (!force) body.baseRev = this.rev;
        var res = await this.call('api/state?token=' + encodeURIComponent(this.token), 'POST', body);
        if (res.status === 409) {
          window.UI && window.UI.toast('数据已被其他人更新，请刷新页面后重试', 'error');
          return;
        }
        if (res.data && res.data.ok) this.rev = res.data.rev;
      } catch (e) { console.warn('远程保存失败', e); }
    },
    forceFlush() {
      var self = this;
      this.chain = this.chain.then(function () { return self.flush(true); }).catch(function () {});
      return this.chain;
    },
    listen() {
      if (!this.enabled || !window.EventSource || this.source) return;
      var self = this;
      this.source = new EventSource('api/events?societyId=' + encodeURIComponent(window.DB.societyId || 'star'));
      this.source.onmessage = async function (ev) {
        try {
          var info = JSON.parse(ev.data);
          if (!info.rev || info.rev <= self.rev) return;
          var r = await self.call('api/state?token=' + encodeURIComponent(self.token));
          if (r.data && r.data.ok && r.data.data) {
            self.rev = r.data.rev;
            window.DB.data = r.data.data;
            if (window.App && window.App.onRemoteChange) window.App.onRemoteChange();
          }
        } catch (e) { /* 忽略 */ }
      };
    },
    close() { if (this.source) { this.source.close(); this.source = null; } }
  };

  var DB = {
    data: null,
    societyId: null,
    societies: SOCIETIES,
    backboneRoles: BACKBONE_ROLES,
    supremeRoles: SUPREME_ROLES,

    isRemote: function () { return NET.enabled; },
    remoteExpired: false,

    init: async function () {
      await NET.probe();
      if (NET.enabled && session && session.token) NET.token = session.token;
      return NET.enabled;
    },

    load: async function (sid) {
      var id = sid || (session && session.societyId) || 'star';
      var self = this;
      this.societyId = id;
      if (NET.enabled && NET.token) {
        try {
          var r = await NET.call('api/state?token=' + encodeURIComponent(NET.token));
          if (r.status === 401) {
            NET.token = null; session = null; self.remoteExpired = true;
            try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
          } else if (r.data && r.data.ok && r.data.data) {
            self.data = r.data.data;
            NET.rev = r.data.rev;
            var soc = SOCIETIES.find(function (s) { return s.id === id; }) || SOCIETIES[0];
            migrate(self.data, soc);
            if (session && self.member(session.memberId).id === session.memberId) self.data.currentUser = session.memberId;
            NET.listen();
            return self.data;
          }
        } catch (e) { console.warn('远程读取失败，使用本地缓存', e); }
      }
      self.data = readSociety(id);
      if (session && session.societyId === id && self.member(session.memberId).id === session.memberId) {
        self.data.currentUser = session.memberId;
      }
      return self.data;
    },

    save: function () {
      try { localStorage.setItem(dataKey(this.societyId || 'star'), JSON.stringify(this.data)); } catch (e) { /* ignore */ }
      if (NET.enabled && NET.token) NET.enqueue();
    },

    reset: function (sid) {
      var id = sid || this.societyId || 'star';
      var soc = SOCIETIES.find(function (s) { return s.id === id; }) || SOCIETIES[0];
      this.societyId = id;
      this.data = seed(soc);
      try { localStorage.setItem(dataKey(id), JSON.stringify(this.data)); } catch (e) { /* ignore */ }
      if (NET.enabled && NET.token) {
        NET.dirty = true;
        NET.forceFlush();
      }
      return this.data;
    },

    /* ---------- 登录会话 ---------- */
    hasSession: function () { return !!(session && session.societyId && session.memberId); },
    getSession: function () { return session; },
    currentSociety: function () {
      return SOCIETIES.find(function (s) { return s.id === this.societyId; }.bind(this)) || SOCIETIES[0];
    },
    pushSeed: async function () {
      if (!NET.enabled) return;
      try {
        var r = await NET.call('api/init', 'POST', { societyId: this.societyId, data: this.data });
        if (r.data && r.data.ok) NET.rev = r.data.rev || 1;
      } catch (e) { console.warn('初始化服务端数据失败', e); }
    },

    login: async function (sid, studentId, password) {
      if (NET.enabled) {
        var r = await NET.call('api/login', 'POST', { societyId: sid, user: studentId, password: password });
        if (r.status === 404) {
          this.societyId = sid;
          this.data = readSociety(sid);
          await this.pushSeed();
          r = await NET.call('api/login', 'POST', { societyId: sid, user: studentId, password: password });
        }
        if (!r.data.ok) return { ok: false, message: r.data.message || '登录失败' };
        NET.token = r.data.token; NET.rev = r.data.rev || 0;
        session = { societyId: sid, memberId: r.data.member.id, token: NET.token, remote: true };
        try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) { /* ignore */ }
        await this.load(sid);
        NET.listen();
        return { ok: true, member: r.data.member };
      }
      var target = readSociety(sid);
      var m = target.members.find(function (x) { return x.studentId === String(studentId).trim(); });
      if (!m) return { ok: false, message: '该社团中没有找到此学号/工号' };
      if ((m.password || '123456') !== password) return { ok: false, message: '密码错误' };
      this.societyId = sid;
      this.data = target;
      this.data.currentUser = m.id;
      session = { societyId: sid, memberId: m.id };
      try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) { /* ignore */ }
      this.save();
      return { ok: true, member: m };
    },
    logout: function () {
      session = null; NET.token = null; NET.close();
      try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
    },

    /* ---------- 通用 ---------- */
    member: function (id) {
      return this.data.members.find(function (m) { return m.id === id; }) ||
        { id: id, name: '未知成员', skills: [], history: [], status: 'left', grade: '-', direction: '-', studentId: '-' };
    },
    me: function () { return this.member(this.data.currentUser); },
    audit: function (module, action, target, detail) {
      this.data.auditLog.unshift({
        id: uid('lg'), time: ts(), actor: this.data.currentUser,
        module: module, action: action, target: target || '', detail: detail || ''
      });
      this.save();
    },
    notify: function (title, type, target) {
      this.data.notifications.unshift({ id: uid('n'), title: title, type: type || '提醒', target: target || 'all', read: false, time: ts() });
      this.save();
    },
    rolesOf: function (memberId) {
      return this.data.roleBindings.filter(function (r) { return r.memberId === memberId && r.status === 'approved'; }).map(function (r) { return r.roleId; });
    },
    permsOf: function (memberId) {
      var ids = this.rolesOf(memberId);
      var set = {};
      BASE_PERMS.forEach(function (p) { set[p] = true; });
      ROLE_DEFS.forEach(function (r) {
        if (ids.indexOf(r.id) >= 0) r.perms.forEach(function (p) { set[p] = true; });
      });
      return Object.keys(set);
    },
    has: function (perm) { return this.permsOf(this.data.currentUser).indexOf(perm) >= 0; },
    require: function (perm) {
      if (this.has(perm)) return true;
      if (window.UI && window.UI.toast) window.UI.toast('越权拦截：当前角色无权执行「' + (perm) + '」', 'error');
      this.audit('权限', '越权拦截尝试', perm, '当前用户 ' + this.me().name);
      return false;
    },

    /* ---------- 群聊与换届 ---------- */
    backboneIds: function () {
      var self = this;
      return this.data.roleBindings.filter(function (r) {
        return r.status === 'approved' && BACKBONE_ROLES.indexOf(r.roleId) >= 0;
      }).map(function (r) { return r.memberId; }).filter(function (id, i, arr) {
        return arr.indexOf(id) === i && !!self.data.members.find(function (m) { return m.id === id; });
      });
    },
    isBackbone: function (memberId) {
      return this.rolesOf(memberId || this.data.currentUser).some(function (r) { return BACKBONE_ROLES.indexOf(r) >= 0; });
    },
    isSupreme: function (memberId) {
      return this.rolesOf(memberId || this.data.currentUser).some(function (r) { return SUPREME_ROLES.indexOf(r) >= 0; });
    }
  };

  var SEMESTERS = [
    { key: '2026-2027-1', name: '2026-2027 学年 第一学期', from: '2026-09-01', to: '2026-12-31' },
    { key: '2025-2026-2', name: '2025-2026 学年 第二学期', from: '2026-02-01', to: '2026-08-31' },
    { key: '2025-2026-1', name: '2025-2026 学年 第一学期', from: '2025-09-01', to: '2026-01-31' },
    { key: 'all', name: '全部时间', from: '2000-01-01', to: '2099-12-31' }
  ];

  window.APP = {
    uid: uid, d: d, ts: ts, esc: esc,
    PERMISSIONS: PERMISSIONS, ROLE_DEFS: ROLE_DEFS, SEMESTERS: SEMESTERS,
    SOCIETIES: SOCIETIES, BACKBONE_ROLES: BACKBONE_ROLES, SUPREME_ROLES: SUPREME_ROLES
  };
  window.DB = DB;
})();
