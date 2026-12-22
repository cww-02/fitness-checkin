/* ===== UI-BEGIN：界面与交互 ===== */
(function () {
  'use strict';
  var L = LOGIC, DB = L.DB, D = L.Date, S = L.Stats;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function attr(s) { return esc(s); }

  /* ---------- 图标：统一 24 网格、2px 描边 ---------- */
  var ICONS = {
    today: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 9h18M9 15l2 2 4-4"/>',
    plan: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
    stats: '<path d="M3 20h18"/><path d="M6 20v-6M12 20V6M18 20v-9"/>',
    mine: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.6-3.9 4.4-6 8-6s6.4 2.1 8 6"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    export: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    import: '<path d="M12 20V9M7 13l5-5 5 5M5 4h14"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5h10"/>'
  };
  function ic(name, small) {
    return '<svg class="ic' + (small ? ' ic--sm' : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
  }

  /* ---------- 格式化 ---------- */
  function fmtNum(n) { if (n == null || n === '') return ''; return String(Math.round(n * 10) / 10); }
  function mmss(sec) { sec = Math.max(0, Math.floor(sec)); var m = Math.floor(sec / 60), s = sec % 60; return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; }
  function targetText(it) {
    var t = '<span class="num">' + it.targetSets + '</span> 组 × <span class="num">' + it.targetReps + '</span> ' + esc(it.unit === 'kg' ? '次' : it.unit);
    if (it.unit === 'kg' && it.targetWeight > 0) t += ' · <span class="num">' + fmtNum(it.targetWeight) + '</span> kg';
    return t;
  }
  function setLabel(it, s) {
    var reps = s.reps == null ? it.targetReps : s.reps;
    var w = s.weight == null ? it.targetWeight : s.weight;
    if (it.unit === 'kg') return fmtNum(reps) + (w > 0 ? '×' + fmtNum(w) : '');
    return fmtNum(reps) + it.unit;
  }

  /* ---------- 界面状态 ---------- */
  var V = { tab: 'today', date: D.todayStr(), planTab: 'lib', libGroup: '全部', libQuery: '', bodySpan: 30, expanded: {}, sheets: [] };
  var rest = { running: false, endAt: 0, total: 0 };
  var TABS = [['today', '今日', 'today'], ['plan', '计划', 'plan'], ['stats', '统计', 'stats'], ['mine', '我的', 'mine']];
  var WEEK_SHORT = ['一', '二', '三', '四', '五', '六', '日'];

  function restLeft() { return rest.running ? Math.max(0, Math.ceil((rest.endAt - Date.now()) / 1000)) : 0; }
  function restPct() { if (!rest.running || !rest.total) return 0; return Math.max(0, Math.min(100, Math.round((1 - restLeft() / rest.total) * 100))); }

  /* ---------- 提示 ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 1900);
  }
  var actx = null;
  function beep() {
    if (!DB.getSettings().sound) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = actx || new AC();
      if (actx.state === 'suspended') actx.resume();
      var t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(880, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.45);
    } catch (e) { /* 没有音频设备就静默 */ }
  }
  function buzz() {
    if (!DB.getSettings().vibrate || !navigator.vibrate) return;
    try { navigator.vibrate([180, 90, 180]); } catch (e) { /* 部分浏览器不支持 */ }
  }

  /* ---------- 渲染入口 ---------- */
  function render() { renderTop(); renderMain(); renderTabs(); }

  function renderTop() {
    var h = '';
    if (V.tab === 'today') h = todayTop();
    else if (V.tab === 'plan') {
      h = '<div class="topbar__row"><h1 class="topbar__title">计划</h1></div>' +
        '<div class="seg" role="tablist"><button class="seg__btn" role="tab" aria-selected="' + (V.planTab === 'lib') + '" data-act="plan-tab" data-v="lib">动作库</button>' +
        '<button class="seg__btn" role="tab" aria-selected="' + (V.planTab === 'week') + '" data-act="plan-tab" data-v="week">周计划</button></div>';
    }
    else if (V.tab === 'stats') h = '<div class="topbar__row"><h1 class="topbar__title">统计</h1></div>';
    else if (V.tab === 'mine') h = '<div class="topbar__row"><h1 class="topbar__title">我的</h1></div>';
    else if (V.tab === 'body') h = '<div class="topbar__row"><button class="icon-btn" data-act="go-mine" aria-label="返回">' + ic('back') + '</button><h1 class="topbar__title">体重与围度</h1></div>';
    $('topbar').innerHTML = h;
  }
  function renderMain() {
    var el = $('main'), h = '';
    el.className = 'main' + (V.tab === 'today' ? ' main--withbar' : '');
    if (V.tab === 'today') h = viewToday();
    else if (V.tab === 'plan') h = viewPlan();
    else if (V.tab === 'stats') h = viewStats();
    else if (V.tab === 'mine') h = viewMine();
    else if (V.tab === 'body') h = viewBody();
    el.innerHTML = h;
  }
  function renderTabs() {
    var cur = V.tab === 'body' ? 'mine' : V.tab;
    $('tabbar').innerHTML = TABS.map(function (t) {
      return '<button class="tab" data-act="tab" data-tab="' + t[0] + '"' + (cur === t[0] ? ' aria-current="page"' : '') + '>' + ic(t[2]) + '<span>' + t[1] + '</span></button>';
    }).join('');
  }

  /* ---------- 今日 ---------- */
  function todayTop() {
    var date = V.date, day = DB.getDay(date);
    var sub = D.weekdayCN(date) + (day && day.planName ? ' · ' + day.planName : '');
    var h = '<div class="datebar">';
    h += '<button class="icon-btn" data-act="date-prev" aria-label="前一天">' + ic('left') + '</button>';
    h += '<div class="datebar__mid"><div class="datebar__date num">' + D.monthDay(date) + '</div><div class="datebar__sub">' + esc(sub) + '</div></div>';
    h += '<button class="icon-btn" data-act="date-next" aria-label="后一天">' + ic('right') + '</button>';
    if (date !== D.todayStr()) h += '<button class="btn btn--ghost btn--sm" data-act="date-today">今天</button>';
    h += '<button class="icon-btn" data-act="day-menu" aria-label="这一天的更多操作">' + ic('more') + '</button>';
    h += '</div>';
    return h;
  }

  function statusTag(st) {
    var map = { empty: ['未安排', ''], todo: ['未开始', ''], partial: ['进行中', 'tag--amber'], done: ['已完成', 'tag--primary'], skipped: ['已跳过', 'tag--skip'] };
    var m = map[st] || map.empty;
    return '<span class="tag ' + m[1] + '">' + m[0] + '</span>';
  }

  function barbellSVG(day) {
    var plates = [];
    if (day) day.items.forEach(function (it) {
      var sk = it.status === 'skipped';
      it.sets.forEach(function (s) { plates.push({ done: s.done, skipped: sk }); });
    });
    var n = plates.length;
    if (!n) return '';
    var W = 320, H = 60, cy = 30, cx = 160, per = Math.ceil(n / 2);
    var gap = Math.min(10, Math.max(4, 116 / per));
    var pw = Math.max(3, Math.min(7, gap - 2.5));
    var done = plates.filter(function (p) { return p.done; }).length;
    var out = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="杠铃进度：已完成 ' + done + ' 组，共 ' + n + ' 组">';
    out += '<rect x="6" y="' + (cy - 2) + '" width="' + (W - 12) + '" height="4" rx="2" style="fill:var(--line)"/>';
    out += '<rect x="' + (cx - 16) + '" y="' + (cy - 6) + '" width="4" height="12" rx="1" style="fill:var(--ink-3)"/>';
    out += '<rect x="' + (cx + 12) + '" y="' + (cy - 6) + '" width="4" height="12" rx="1" style="fill:var(--ink-3)"/>';
    for (var k = 0; k < per; k++) {
      var hgt = Math.max(24, 46 - k * 2.4);
      for (var side = 0; side < 2; side++) {
        var idx = k * 2 + side;
        if (idx >= n) break;
        var p = plates[idx];
        var x = side === 0 ? cx - 22 - k * gap - pw : cx + 22 + k * gap;
        var style = p.done ? 'fill:var(--primary)' : (p.skipped ? 'fill:var(--heat-skip)' : 'fill:var(--surface);stroke:var(--line);stroke-width:1.2');
        out += '<rect x="' + x.toFixed(1) + '" y="' + (cy - hgt / 2).toFixed(1) + '" width="' + pw.toFixed(1) + '" height="' + hgt.toFixed(1) + '" rx="1.5" style="' + style + '"/>';
      }
    }
    return out + '</svg>';
  }

  function emptyDay(date, day) {
    var plan = DB.getWeekly()[D.weekdayKey(date)];
    var has = !!(plan && plan.items.length);
    var skipped = !!(day && day.flag === 'skipped');
    var h = '<section class="card empty">';
    if (skipped) {
      h += '<p class="empty__title">这天标记为休息</p><p class="empty__text">休息日不计入连续打卡。想加练的话，从动作库里挑几个动作。</p>';
    } else {
      h += '<p class="empty__title">' + (has ? '这天还没有训练安排' : '周计划里这天是休息日') + '</p>';
      h += '<p class="empty__text">' + (has ? '可以按周计划生成，也可以自己挑几个动作。' : '想加练的话，从动作库里挑几个动作就行。') + '</p>';
    }
    h += '<div class="empty__actions">';
    if (has && !skipped) h += '<button class="btn btn--primary btn--block" data-act="day-fill">按周计划生成（' + D.weekdayCN(date) + ' · ' + esc(plan.name) + '）</button>';
    h += '<button class="btn ' + (has && !skipped ? 'btn--ghost' : 'btn--primary') + ' btn--block" data-act="day-add">从动作库挑选</button>';
    h += '<button class="btn btn--ghost btn--block" data-act="day-skip">' + (skipped ? '取消休息标记' : '标记为休息日') + '</button>';
    h += '<button class="btn btn--ghost btn--block" data-act="go-plan">去改周计划</button>';
    h += '</div></section>';
    return h;
  }

  function timerCard(day) {
    var t = day.timer;
    var h = '<section class="card"><div class="timer">';
    h += '<div class="timer__clock num"><span id="timerText">' + mmss(DB.elapsed(day.date)) + '</span><small>训练计时</small></div>';
    h += '<button class="btn btn--soft btn--sm" data-act="timer-toggle">' + (t.running ? '暂停' : (t.acc > 0 ? '继续' : '开始')) + '</button>';
    h += '<button class="btn btn--ghost btn--sm" data-act="timer-reset"' + (t.running || t.acc > 0 ? '' : ' disabled') + '>清零</button>';
    h += '</div><div class="rest">';
    if (rest.running) {
      h += '<div class="rest__live"><div class="rest__count num" id="restText">' + mmss(restLeft()) + '</div><span class="muted" style="flex:1">休息中</span>';
      h += '<button class="btn btn--ghost btn--sm" data-act="rest-add">+15 秒</button><button class="btn btn--ghost btn--sm" data-act="rest-skip">跳过</button></div>';
      h += '<div class="rest__track"><div class="rest__fill" id="restFill" style="width:' + restPct() + '%"></div></div>';
    } else {
      h += '<div class="rest__row"><span class="rest__label">组间休息</span>';
      [60, 90, 120].forEach(function (s) { h += '<button class="btn btn--ghost btn--sm num" data-act="rest-start" data-sec="' + s + '">' + s + ' 秒</button>'; });
      h += '<button class="btn btn--ghost btn--sm" data-act="rest-custom">自定义</button></div>';
    }
    return h + '</div></section>';
  }

  function itemCard(date, it) {
    var st = S.itemStatus(it), open = !!V.expanded[it.id], id = attr(it.id);
    var h = '<article class="card item' + (st === 'skipped' ? ' is-skipped' : '') + '">';
    h += '<div class="item__top"><div class="item__name">' + esc(it.name) + ' <span class="tag">' + esc(it.group) + '</span>' + (st === 'skipped' ? ' <span class="tag tag--skip">已跳过</span>' : '') + '</div></div>';
    h += '<div class="item__target">' + targetText(it) + ' <span class="muted">· 休息 ' + it.rest + ' 秒</span></div>';
    h += '<div class="sets">';
    it.sets.forEach(function (s, i) {
      h += '<button class="setbtn' + (s.done ? ' is-done' : '') + (st === 'skipped' ? ' is-skipped' : '') + '" data-act="set-toggle" data-id="' + id + '" data-i="' + i + '" aria-pressed="' + (s.done ? 'true' : 'false') + '" aria-label="第 ' + (i + 1) + ' 组，' + setLabel(it, s) + '">' +
        '<span class="setbtn__n">' + (i + 1) + '</span><span class="setbtn__v">' + setLabel(it, s) + '</span></button>';
    });
    h += '</div>';
    h += '<div class="item__foot"><button class="btn btn--ghost btn--sm" data-act="rest-start" data-sec="' + it.rest + '">' + ic('clock', true) + '休息 ' + it.rest + ' 秒</button><span class="sp"></span>';
    h += '<button class="btn btn--ghost btn--sm" data-act="item-expand" data-id="' + id + '" aria-expanded="' + (open ? 'true' : 'false') + '">' + (open ? '收起' : '编辑') + '</button>';
    h += '<button class="icon-btn icon-btn--sm icon-btn--danger" data-act="item-del" data-id="' + id + '" aria-label="删除「' + attr(it.name) + '」">' + ic('trash', true) + '</button></div>';
    if (open) h += itemEdit(it);
    return h + '</article>';
  }

  function itemEdit(it) {
    var id = attr(it.id), kg = it.unit === 'kg';
    var h = '<div class="item__edit"><div class="' + (kg ? 'row4' : 'row3') + '">';
    [['targetSets', '组数', it.targetSets, '1'], ['targetReps', '次数', it.targetReps, '1'], ['targetWeight', '重量 kg', it.targetWeight, '0.5'], ['rest', '休息 秒', it.rest, '5']].forEach(function (f) {
      if (!kg && f[0] === 'targetWeight') return;
      h += '<label class="field"><span class="field__label">' + f[1] + '</span><input class="input num" type="number" inputmode="decimal" min="0" step="' + f[3] + '" value="' + f[2] + '" data-in="item-target" data-id="' + id + '" data-key="' + f[0] + '"></label>';
    });
    h += '</div>';
    h += '<div class="setrow' + (kg ? '' : ' setrow--2') + '"><span></span><span class="setrow__head">实际次数</span>' + (kg ? '<span class="setrow__head">实际重量 kg</span>' : '') + '</div>';
    it.sets.forEach(function (s, i) {
      h += '<div class="setrow' + (kg ? '' : ' setrow--2') + '">';
      h += '<button class="checkbtn" role="checkbox" aria-checked="' + (s.done ? 'true' : 'false') + '" data-act="set-toggle" data-id="' + id + '" data-i="' + i + '" aria-label="第 ' + (i + 1) + ' 组完成">' + ic('check', true) + '</button>';
      h += '<input class="input num" type="number" inputmode="decimal" min="0" step="1" placeholder="' + it.targetReps + '" value="' + (s.reps == null ? '' : s.reps) + '" data-in="set-val" data-id="' + id + '" data-i="' + i + '" data-key="reps" aria-label="第 ' + (i + 1) + ' 组实际次数">';
      if (kg) h += '<input class="input num" type="number" inputmode="decimal" min="0" step="0.5" placeholder="' + fmtNum(it.targetWeight) + '" value="' + (s.weight == null ? '' : fmtNum(s.weight)) + '" data-in="set-val" data-id="' + id + '" data-i="' + i + '" data-key="weight" aria-label="第 ' + (i + 1) + ' 组实际重量">';
      h += '</div>';
    });
    h += '<label class="field" style="margin-top:10px"><span class="field__label">备注</span><input class="input" type="text" maxlength="200" placeholder="动作要点、当时的感觉" value="' + attr(it.note) + '" data-in="item-note" data-id="' + id + '"></label>';
    h += '<div class="item__foot"><button class="btn btn--ghost btn--sm" data-act="item-move" data-id="' + id + '" data-dir="-1">' + ic('up', true) + '上移</button>';
    h += '<button class="btn btn--ghost btn--sm" data-act="item-move" data-id="' + id + '" data-dir="1">' + ic('down', true) + '下移</button><span class="sp"></span>';
    h += '<button class="btn btn--ghost btn--sm" data-act="item-skip" data-id="' + id + '">' + (it.status === 'skipped' ? '恢复这个动作' : '跳过这个动作') + '</button></div>';
    return h + '</div>';
  }

  function actionBar(day) {
    var st = S.dayStatus(day);
    var h = '<div class="actionbar">';
    h += '<button class="btn btn--ghost" data-act="day-add">加动作</button>';
    h += '<button class="btn btn--ghost" data-act="day-skip">' + (st === 'skipped' ? '取消跳过' : '跳过今天') + '</button>';
    h += '<button class="btn btn--primary" data-act="day-done">' + (day && day.flag === 'done' ? '撤销完成' : '完成训练') + '</button>';
    return h + '</div>';
  }

  function viewToday() {
    var date = V.date, day = DB.getDay(date), prog = S.dayProgress(day);
    var h = '<section class="barbell">' + barbellSVG(day) +
      '<div class="barbell__cap"><span>已完成 <b class="num">' + prog.done + '</b> / <span class="num">' + prog.total + '</span> 组</span>' + statusTag(S.dayStatus(day)) + '</div></section>';
    if (!day || !day.items.length) return h + emptyDay(date, day);
    h += timerCard(day);
    day.items.forEach(function (it) { h += itemCard(date, it); });
    if (day.note) h += '<p class="note">备注：' + esc(day.note) + '</p>';
    return h + actionBar(day);
  }
  /* ---------- 计划：动作库 ---------- */
  function libFiltered() {
    var q = V.libQuery.trim().toLowerCase();
    return DB.listExercises().filter(function (e) {
      if (V.libGroup !== '全部' && e.group !== V.libGroup) return false;
      return !q || e.name.toLowerCase().indexOf(q) >= 0;
    });
  }
  function libRows(list) {
    if (!list.length) return '<div class="card empty"><p class="empty__title">没有匹配的动作</p><p class="empty__text">换个关键词，或者新建一个自己的动作。</p></div>';
    return '<div class="list">' + list.map(function (e) {
      var def = e.defSets + ' 组 × ' + e.defReps + ' ' + (e.unit === 'kg' ? '次' : e.unit) + (e.unit === 'kg' && e.defWeight > 0 ? ' · ' + fmtNum(e.defWeight) + ' kg' : '');
      return '<div class="row"><div class="row__main"><div class="row__title">' + esc(e.name) + '</div><div class="row__sub">' + esc(e.group) + ' · ' + esc(e.equip) + ' · ' + def + '</div></div>' +
        '<div class="row__actions"><button class="icon-btn icon-btn--sm" data-act="ex-edit" data-id="' + attr(e.id) + '" aria-label="编辑「' + attr(e.name) + '」">' + ic('edit', true) + '</button>' +
        '<button class="icon-btn icon-btn--sm icon-btn--danger" data-act="ex-del" data-id="' + attr(e.id) + '" aria-label="删除「' + attr(e.name) + '」">' + ic('trash', true) + '</button></div></div>';
    }).join('') + '</div>';
  }
  function viewLib() {
    var h = '<div class="field" style="margin-bottom:8px"><input class="input" type="search" placeholder="搜索动作" value="' + attr(V.libQuery) + '" data-in="lib-query" aria-label="搜索动作"></div>';
    h += '<div class="chips" role="group" aria-label="按部位筛选">';
    ['全部'].concat(L.GROUPS).forEach(function (g) {
      h += '<button class="chip" data-act="lib-group" data-v="' + attr(g) + '" aria-pressed="' + (V.libGroup === g) + '">' + esc(g) + '</button>';
    });
    h += '</div><div id="libList">' + libRows(libFiltered()) + '</div>';
    h += '<div class="row2" style="margin-top:12px"><button class="btn btn--primary" data-act="ex-new">' + ic('plus', true) + '新建动作</button><button class="btn btn--ghost" data-act="ex-restore">恢复内置动作</button></div>';
    return h;
  }

  /* ---------- 计划：周计划 ---------- */
  function viewWeek() {
    var wk = DB.getWeekly(), h = '<div class="list">';
    for (var k = 1; k <= 7; k++) {
      var p = wk[k] || { name: '', items: [] };
      var names = p.items.map(function (it) { var e = DB.getExercise(it.exId); return e ? e.name : ''; }).filter(Boolean);
      var sub = p.items.length ? (p.items.length + ' 个动作 · ' + names.join('、')) : '休息';
      h += '<button class="row row--tap" data-act="week-edit" data-key="' + k + '"><div class="row__main"><div class="row__title">' + L.WEEKDAYS[k - 1] + '　' + esc(p.name) + '</div><div class="row__sub">' + esc(sub) + '</div></div>' + ic('right', true) + '</button>';
    }
    return h + '</div><p class="note">点某一天可以改动作、组数和重量。改完只影响以后新生成的训练，已经生成过的日期不会被改动。</p>';
  }
  function viewPlan() { return V.planTab === 'lib' ? viewLib() : viewWeek(); }

  /* ---------- 统计 ---------- */
  function heatCard(days, today) {
    var arr = S.last28(days, today), pad = D.weekdayKey(arr[0].date) - 1;
    var names = { 0: '未练', 1: '部分完成', 2: '已完成', 3: '已跳过' };
    var h = '<section class="card" style="margin-top:12px"><h2 class="card__title">近 28 天<span class="sp"></span><span class="muted" style="font-size:12px;font-weight:600">右下角是今天</span></h2><div class="heat">';
    WEEK_SHORT.forEach(function (w) { h += '<div class="heat__wd">' + w + '</div>'; });
    for (var i = 0; i < pad; i++) h += '<div></div>';
    arr.forEach(function (c) {
      h += '<div class="heat__cell' + (c.date === today ? ' is-today' : '') + '" data-lv="' + c.level + '" title="' + D.monthDay(c.date) + ' ' + names[c.level] + '" aria-label="' + D.monthDay(c.date) + ' ' + names[c.level] + '"></div>';
    });
    h += '</div><div class="legend"><span><i style="background:var(--heat-none)"></i>未练</span><span><i style="background:var(--heat-partial)"></i>部分完成</span><span><i style="background:var(--heat-done)"></i>已完成</span><span><i style="background:var(--heat-skip)"></i>已跳过</span></div></section>';
    return h;
  }
  function durationCard(days, today) {
    var arr = S.last7Duration(days, today);
    var mins = arr.map(function (a) { return Math.round(a.sec / 60); });
    var max = Math.max.apply(null, mins);
    var h = '<section class="card"><h2 class="card__title">近 7 天训练时长<span class="sp"></span><span class="muted" style="font-size:12px;font-weight:600">分钟</span></h2>';
    if (!max) return h + '<p class="note" style="margin:0">这 7 天还没有计时记录。在「今日」页点「开始」计时，结束后会显示在这里。</p></section>';
    var W = 320, H = 132, base = 104, bw = 26, gap = (W - 7 * bw) / 8;
    var out = '<div class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="近 7 天训练时长柱状图">';
    out += '<line x1="0" y1="' + base + '" x2="' + W + '" y2="' + base + '" style="stroke:var(--line)" stroke-width="1"/>';
    arr.forEach(function (a, i) {
      var m = mins[i], bh = Math.round((m / max) * 72), x = gap + i * (bw + gap), cx = x + bw / 2, isToday = a.date === today;
      if (m > 0) {
        out += '<rect x="' + x.toFixed(1) + '" y="' + (base - bh) + '" width="' + bw + '" height="' + bh + '" rx="4" style="fill:' + (isToday ? 'var(--primary)' : 'var(--primary-line)') + '"/>';
        out += '<text x="' + cx.toFixed(1) + '" y="' + (base - bh - 6) + '" text-anchor="middle" style="font-size:11px;font-weight:700;font-family:var(--num);fill:var(--ink-2)">' + m + '</text>';
      }
      out += '<text x="' + cx.toFixed(1) + '" y="' + (base + 17) + '" text-anchor="middle" style="font-size:11px;font-weight:600;fill:' + (isToday ? 'var(--ink)' : 'var(--ink-3)') + '">' + WEEK_SHORT[D.weekdayKey(a.date) - 1] + '</text>';
    });
    return h + out + '</svg></div></section>';
  }
  function groupCard(days, today) {
    var dist = S.groupDistribution(days, today, 28);
    var h = '<section class="card"><h2 class="card__title">近 28 天各部位完成组数</h2>';
    if (!dist.length) return h + '<p class="note" style="margin:0">还没有完成的组数。打勾之后，这里会显示各部位各练了多少组。</p></section>';
    var max = dist[0].sets;
    return h + dist.slice(0, 8).map(function (d) {
      return '<div class="hbar"><span class="hbar__name">' + esc(d.group) + '</span><span class="hbar__track"><span class="hbar__fill" style="width:' + Math.round(d.sets / max * 100) + '%"></span></span><span class="hbar__v">' + d.sets + '</span></div>';
    }).join('') + '</section>';
  }
  function viewStats() {
    var today = D.todayStr(), days = DB.state.days, st = DB.getSettings();
    var cur = S.currentStreak(days, today, st.partialCounts), best = S.longestStreak(days, st.partialCounts);
    var week = S.weekProgress(days, today, st.partialCounts), sum = S.summary(days, today, 28, st.partialCounts);
    var h = '<div class="kpis">';
    h += '<div class="kpi"><div class="kpi__v num">' + cur + '<small>天</small></div><div class="kpi__k">连续打卡</div></div>';
    h += '<div class="kpi"><div class="kpi__v num">' + best + '<small>天</small></div><div class="kpi__k">最长连续</div></div>';
    h += '<div class="kpi"><div class="kpi__v num">' + week.done + '<small>/' + week.total + '</small></div><div class="kpi__k">本周打卡</div></div>';
    h += '</div>' + heatCard(days, today) + durationCard(days, today) + groupCard(days, today);
    h += '<p class="note">近 28 天：完成训练 ' + sum.checkins + ' 天，共完成 ' + sum.sets + ' 组，计时 ' + sum.minutes + ' 分钟。' + (st.partialCounts ? '部分完成也计入打卡。' : '') + '</p>';
    return h;
  }

  /* ---------- 我的 ---------- */
  function switchRow(key, title, sub, on) {
    return '<button class="switch" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" data-act="setting-toggle" data-key="' + key + '"><span class="switch__text"><b>' + title + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</span><span class="switch__box"></span></button>';
  }
  function viewMine() {
    var st = DB.getSettings(), body = DB.listBody(), tr = S.bodyTrend(body, 30, D.todayStr());
    var h = '';
    if (DB.adapterName() === 'memory') {
      h += '<section class="card" style="background:var(--amber-soft);box-shadow:none"><p class="note" style="margin:0;color:var(--amber)">这个浏览器现在不能保存数据（常见于无痕/隐私模式），关闭页面后记录会丢失。换成普通模式打开就能正常保存。</p></section>';
    }
    h += '<section class="card"><div class="kv"><span>最近体重</span><button class="btn btn--soft btn--sm" data-act="go-body">记录 / 看趋势</button></div>';
    if (tr.latest) {
      h += '<div class="big num" style="margin-top:6px">' + fmtNum(tr.latest.weight) + ' <span style="font-size:15px;font-weight:600;color:var(--ink-2)">kg</span></div>';
      h += '<p class="note">' + D.monthDay(tr.latest.date) + (tr.delta != null ? ' · 较上次 ' + (tr.delta > 0 ? '+' : '') + fmtNum(tr.delta) + ' kg' : '') + ' · 共 ' + body.length + ' 条记录</p>';
    } else h += '<p class="note">还没有体重记录。</p>';
    h += '</section>';

    h += '<section class="card"><h2 class="card__title">训练设置</h2>';
    h += '<label class="field"><span class="field__label">默认组间休息（秒）</span><input class="input num" type="number" inputmode="numeric" min="5" max="900" step="5" value="' + st.restSec + '" data-in="setting" data-key="restSec"></label>';
    h += switchRow('autoRest', '打勾后自动开始休息', '完成一组后，按这个动作的休息时长倒计时', st.autoRest);
    h += switchRow('sound', '休息结束提示音', '', st.sound);
    h += switchRow('vibrate', '休息结束震动', '部分手机浏览器不支持震动', st.vibrate);
    h += switchRow('partialCounts', '部分完成也算打卡', '只做了一部分，也计入连续天数', st.partialCounts);
    h += '</section>';

    h += '<section class="card"><h2 class="card__title">数据备份</h2><div class="row2">';
    h += '<button class="btn btn--ghost" data-act="data-export">' + ic('export', true) + '导出备份</button><button class="btn btn--ghost" data-act="data-import">' + ic('import', true) + '导入备份</button></div>';
    h += '<p class="note">数据只保存在这台手机的浏览器里，不会上传。换手机、清缓存或卸载浏览器之前，请先导出备份。</p>';
    h += '<button class="btn btn--danger btn--block" style="margin-top:12px" data-act="data-clear">清空训练与体重记录</button></section>';

    h += '<section class="card"><h2 class="card__title">关于</h2><p class="note" style="margin:0">每日健身打卡，本地版。动作库和周计划可以随时改，训练记录按天保存。当前的存储方式：' + esc(DB.adapterName()) + '。</p></section>';
    return h;
  }

  /* ---------- 体重与围度 ---------- */
  function trendSVG(pts, span, today) {
    if (pts.length < 2) return '<p class="note" style="margin:0">' + (pts.length ? '再记一次就能看到趋势线。' : '这个时间段还没有记录。') + '</p>';
    var W = 320, H = 168, padL = 40, padR = 14, padT = 14, padB = 28;
    var ws = pts.map(function (p) { return p.weight; });
    var min = Math.min.apply(null, ws), max = Math.max.apply(null, ws);
    if (max - min < 1) { max += 0.5; min -= 0.5; }
    var from = D.addDays(today, -(span - 1));
    function x(d) { return padL + (D.diffDays(from, d) / (span - 1)) * (W - padL - padR); }
    function y(w) { return padT + (1 - (w - min) / (max - min)) * (H - padT - padB); }
    var out = '<div class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="体重趋势折线图，共 ' + pts.length + ' 个点">';
    [0, 0.5, 1].forEach(function (t) {
      var v = min + (max - min) * t, yy = y(v);
      out += '<line x1="' + padL + '" y1="' + yy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + yy.toFixed(1) + '" style="stroke:var(--line-2)" stroke-width="1"/>';
      out += '<text x="' + (padL - 6) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end" style="font-size:11px;font-weight:700;font-family:var(--num);fill:var(--ink-3)">' + v.toFixed(1) + '</text>';
    });
    out += '<path d="' + pts.map(function (p, i) { return (i ? 'L' : 'M') + x(p.date).toFixed(1) + ' ' + y(p.weight).toFixed(1); }).join(' ') + '" fill="none" style="stroke:var(--primary)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
    pts.forEach(function (p, i) {
      var last = i === pts.length - 1;
      out += '<circle cx="' + x(p.date).toFixed(1) + '" cy="' + y(p.weight).toFixed(1) + '" r="' + (last ? 4 : 2.6) + '" style="fill:' + (last ? 'var(--primary)' : 'var(--surface)') + ';stroke:var(--primary);stroke-width:2"/>';
    });
    out += '<text x="' + padL + '" y="' + (H - 8) + '" style="font-size:11px;font-weight:600;fill:var(--ink-3)">' + D.monthDay(pts[0].date) + '</text>';
    out += '<text x="' + (W - padR) + '" y="' + (H - 8) + '" text-anchor="end" style="font-size:11px;font-weight:600;fill:var(--ink-3)">' + D.monthDay(pts[pts.length - 1].date) + '</text>';
    return out + '</svg></div>';
  }
  function viewBody() {
    var today = D.todayStr(), body = DB.listBody(), tr = S.bodyTrend(body, V.bodySpan, today);
    var h = '<section class="card"><div class="kv"><span>最近一次</span><span class="num">' + (tr.latest ? D.monthDay(tr.latest.date) : '—') + '</span></div>';
    if (tr.latest) {
      h += '<div class="big num" style="margin-top:4px">' + fmtNum(tr.latest.weight) + ' <span style="font-size:15px;font-weight:600;color:var(--ink-2)">kg</span>';
      if (tr.delta != null) h += ' <span class="delta ' + (tr.delta > 0 ? 'delta--up' : (tr.delta < 0 ? 'delta--down' : '')) + '">' + (tr.delta > 0 ? '+' : '') + fmtNum(tr.delta) + ' kg</span>';
      h += '</div>';
      var extra = [];
      if (tr.latest.waist != null) extra.push('腰围 ' + fmtNum(tr.latest.waist) + ' cm');
      if (tr.latest.fat != null) extra.push('体脂 ' + fmtNum(tr.latest.fat) + '%');
      if (extra.length) h += '<p class="note">' + extra.join(' · ') + '</p>';
    } else h += '<p class="note">还没有记录，在下面填一条。</p>';
    h += '</section>';

    h += '<section class="card"><h2 class="card__title">记一条</h2><form id="bodyForm" autocomplete="off">';
    h += '<div class="row2"><label class="field"><span class="field__label">日期</span><input class="input num" type="date" name="date" value="' + today + '" required></label>';
    h += '<label class="field"><span class="field__label">体重 kg</span><input class="input num" type="number" inputmode="decimal" name="weight" min="20" max="300" step="0.1" placeholder="70.0" required></label></div>';
    h += '<div class="row2"><label class="field"><span class="field__label">腰围 cm（可不填）</span><input class="input num" type="number" inputmode="decimal" name="waist" min="30" max="200" step="0.1"></label>';
    h += '<label class="field"><span class="field__label">体脂 %（可不填）</span><input class="input num" type="number" inputmode="decimal" name="fat" min="1" max="70" step="0.1"></label></div>';
    h += '<label class="field"><span class="field__label">备注（可不填）</span><input class="input" type="text" name="note" maxlength="200"></label>';
    h += '<button class="btn btn--primary btn--block" type="submit">保存这条记录</button></form></section>';

    h += '<section class="card"><h2 class="card__title">体重趋势<span class="sp"></span>';
    h += '<button class="chip" data-act="body-span" data-v="30" aria-pressed="' + (V.bodySpan === 30) + '" style="height:32px;padding:0 12px;font-size:13px">30 天</button>';
    h += '<button class="chip" data-act="body-span" data-v="90" aria-pressed="' + (V.bodySpan === 90) + '" style="height:32px;padding:0 12px;font-size:13px">90 天</button></h2>';
    h += trendSVG(tr.points, V.bodySpan, today) + '</section>';

    if (body.length) {
      h += '<div class="list">' + body.slice(0, 60).map(function (b) {
        var sub = [];
        if (b.waist != null) sub.push('腰围 ' + fmtNum(b.waist) + ' cm');
        if (b.fat != null) sub.push('体脂 ' + fmtNum(b.fat) + '%');
        if (b.note) sub.push(b.note);
        return '<div class="row"><div class="row__main"><div class="row__title num">' + b.date + '　' + fmtNum(b.weight) + ' kg</div><div class="row__sub">' + esc(sub.join(' · ') || '—') + '</div></div>' +
          '<div class="row__actions"><button class="icon-btn icon-btn--sm icon-btn--danger" data-act="body-del" data-id="' + attr(b.id) + '" aria-label="删除 ' + b.date + ' 的记录">' + ic('trash', true) + '</button></div></div>';
      }).join('') + '</div>';
      if (body.length > 60) h += '<p class="note">只显示最近 60 条。</p>';
    }
    return h;
  }

  /* ---------- 底部弹层 ---------- */
  function topSheet() { return V.sheets[V.sheets.length - 1] || null; }
  function openSheet(sh) { V.sheets.push(sh); renderSheets(); }
  function closeSheet() { V.sheets.pop(); renderSheets(); }
  function closeAll() { V.sheets = []; renderSheets(); }
  function renderSheets() {
    var root = $('sheetRoot'), sh = topSheet();
    if (!sh) { root.hidden = true; root.innerHTML = ''; return; }
    var prev = root.querySelector('.sheet');
    if (prev && prev.getAttribute('data-type') === sh.type) {
      var pb = prev.querySelector('.sheet__body');
      if (pb) sh.scroll = pb.scrollTop;
    }
    root.hidden = false;
    root.innerHTML = '<div class="sheet" data-type="' + sh.type + '" role="dialog" aria-modal="true" aria-label="' + attr(sheetTitle(sh)) + '">' + sheetHTML(sh) + '</div>';
    var body = root.querySelector('.sheet__body');
    if (body) body.scrollTop = sh.scroll || 0;
  }
  function sheetTitle(sh) {
    if (sh.title) return sh.title;
    var map = { 'day-menu': '这一天的更多操作', 'rest-custom': '自定义休息时长', confirm: '请确认', import: '导入备份', export: '导出备份', 'day-note': '这一天的备注' };
    return map[sh.type] || '';
  }
  function sheetHead(title) {
    return '<div class="sheet__head"><div class="sheet__title">' + esc(title) + '</div><button class="icon-btn" data-act="sheet-close" aria-label="关闭">' + ic('x') + '</button></div>';
  }
  function selectHtml(key, list, cur) {
    return '<select class="select" data-in="ex-field" data-key="' + key + '">' + list.map(function (v) {
      return '<option value="' + attr(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(v) + '</option>';
    }).join('') + '</select>';
  }
  function numField(label, val, kind, i, key, step) {
    return '<label>' + label + '<input class="input num" type="number" inputmode="decimal" min="0" step="' + step + '" value="' + val + '" data-in="' + kind + '" data-i="' + i + '" data-key="' + key + '"></label>';
  }
  function sheetExEdit(sh) {
    var d = sh.draft;
    var body = '<label class="field"><span class="field__label">动作名称</span><input class="input" type="text" maxlength="40" value="' + attr(d.name) + '" data-in="ex-field" data-key="name" placeholder="例如：哑铃卧推"></label>';
    body += '<div class="row2"><label class="field"><span class="field__label">部位</span>' + selectHtml('group', L.GROUPS, d.group) + '</label>';
    body += '<label class="field"><span class="field__label">器械</span>' + selectHtml('equip', L.EQUIPS, d.equip) + '</label></div>';
    body += '<div class="row2"><label class="field"><span class="field__label">单位</span>' + selectHtml('unit', L.UNITS, d.unit) + '</label>';
    body += '<label class="field"><span class="field__label">默认组数</span><input class="input num" type="number" inputmode="numeric" min="1" max="30" step="1" value="' + d.defSets + '" data-in="ex-field" data-key="defSets"></label></div>';
    body += '<div class="row2"><label class="field"><span class="field__label">默认次数</span><input class="input num" type="number" inputmode="numeric" min="0" max="9999" step="1" value="' + d.defReps + '" data-in="ex-field" data-key="defReps"></label>';
    body += '<label class="field"><span class="field__label">默认重量 kg</span><input class="input num" type="number" inputmode="decimal" min="0" max="999" step="0.5" value="' + d.defWeight + '" data-in="ex-field" data-key="defWeight"></label></div>';
    body += '<label class="field"><span class="field__label">备注（可不填）</span><input class="input" type="text" maxlength="200" value="' + attr(d.note) + '" data-in="ex-field" data-key="note"></label>';
    return sheetHead(sh.title) + '<div class="sheet__body">' + body + '</div><div class="sheet__foot"><button class="btn btn--ghost" data-act="sheet-close">取消</button><button class="btn btn--primary" data-act="ex-save">保存</button></div>';
  }
  function pickFiltered(sh) {
    var q = sh.q.trim().toLowerCase();
    return DB.listExercises().filter(function (e) {
      if (sh.group !== '全部' && e.group !== sh.group) return false;
      return !q || e.name.toLowerCase().indexOf(q) >= 0;
    });
  }
  function pickRows(list, sh) {
    if (!list.length) return '<p class="note">没有匹配的动作，可以点下面的「新建动作」。</p>';
    return list.map(function (e) {
      var on = !!sh.sel[e.id];
      return '<button class="pickrow" role="checkbox" aria-checked="' + (on ? 'true' : 'false') + '" data-act="pick-toggle" data-id="' + attr(e.id) + '"><span class="pickrow__box">' + ic('check', true) + '</span>' +
        '<span class="row__main"><span class="row__title">' + esc(e.name) + '</span><span class="row__sub">' + esc(e.group) + ' · ' + esc(e.equip) + ' · ' + e.defSets + ' 组 × ' + e.defReps + (e.unit === 'kg' ? ' 次' : ' ' + e.unit) + '</span></span></button>';
    }).join('');
  }
  function sheetPick(sh) {
    var n = Object.keys(sh.sel).filter(function (k) { return sh.sel[k]; }).length;
    var body = '<div class="field" style="margin-bottom:8px"><input class="input" type="search" placeholder="搜索动作" value="' + attr(sh.q) + '" data-in="pick-query" aria-label="搜索动作"></div>';
    body += '<div class="chips">' + ['全部'].concat(L.GROUPS).map(function (g) {
      return '<button class="chip" data-act="pick-group" data-v="' + attr(g) + '" aria-pressed="' + (sh.group === g) + '">' + esc(g) + '</button>';
    }).join('') + '</div>';
    body += '<div id="pickList">' + pickRows(pickFiltered(sh), sh) + '</div>';
    body += '<button class="btn btn--ghost btn--block" style="margin-top:12px" data-act="pick-new">' + ic('plus', true) + '新建动作</button>';
    return sheetHead(sh.title) + '<div class="sheet__body">' + body + '</div><div class="sheet__foot"><button class="btn btn--ghost" data-act="sheet-close">取消</button><button class="btn btn--primary" data-act="pick-ok"' + (n ? '' : ' disabled') + '>添加' + (n ? ' ' + n + ' 个' : '') + '</button></div>';
  }
  function sheetDayEdit(sh) {
    var d = sh.draft;
    var body = '<label class="field"><span class="field__label">这一天叫什么</span><input class="input" type="text" maxlength="20" value="' + attr(d.name) + '" data-in="week-name" placeholder="例如：上肢推 / 休息"></label>';
    body += '<div class="card__title">动作</div>';
    if (!d.items.length) body += '<p class="note" style="margin:0 0 10px">还没有动作，这一天会显示为休息日。</p>';
    d.items.forEach(function (it, i) {
      var e = DB.getExercise(it.exId);
      if (!e) return;
      body += '<div class="planitem"><div class="planitem__head"><div class="planitem__name">' + esc(e.name) + ' <span class="tag">' + esc(e.group) + '</span></div>';
      body += '<button class="icon-btn icon-btn--sm" data-act="week-item-move" data-i="' + i + '" data-dir="-1" aria-label="上移">' + ic('up', true) + '</button>';
      body += '<button class="icon-btn icon-btn--sm" data-act="week-item-move" data-i="' + i + '" data-dir="1" aria-label="下移">' + ic('down', true) + '</button>';
      body += '<button class="icon-btn icon-btn--sm icon-btn--danger" data-act="week-item-del" data-i="' + i + '" aria-label="删除">' + ic('trash', true) + '</button></div>';
      body += '<div class="planitem__grid">' + numField('组数', it.sets, 'week-item', i, 'sets', '1') + numField('次数', it.reps, 'week-item', i, 'reps', '1') +
        numField('重量 kg', it.weight, 'week-item', i, 'weight', '0.5') + numField('休息 秒', it.rest, 'week-item', i, 'rest', '5') + '</div></div>';
    });
    body += '<button class="btn btn--soft btn--block" style="margin-top:10px" data-act="week-item-add">' + ic('plus', true) + '添加动作</button>';
    body += '<div class="card__title" style="margin-top:18px">复制到其他天</div><div class="row2"><label class="field"><span class="field__label">目标</span><select class="select" data-in="week-copy">' +
      L.WEEKDAYS.map(function (w, i) { return '<option value="' + (i + 1) + '"' + (String(i + 1) === sh.copyTo ? ' selected' : '') + '>' + w + '</option>'; }).join('') + '</select></label>' +
      '<div class="field"><span class="field__label">&nbsp;</span><button class="btn btn--ghost btn--block" data-act="week-copy-do">复制过去</button></div></div>';
    body += '<div class="card__title" style="margin-top:10px">把这一天直接生成到某个日期</div><div class="row2"><label class="field"><span class="field__label">日期</span><input class="input num" type="date" value="' + sh.applyDate + '" data-in="week-apply-date"></label>' +
      '<div class="field"><span class="field__label">&nbsp;</span><button class="btn btn--ghost btn--block" data-act="week-apply-do">生成训练</button></div></div>';
    body += '<p class="note">保存后周计划立即生效。已经生成过的日期不会变，除非用上面的「生成训练」覆盖它。</p>';
    return sheetHead(sh.title) + '<div class="sheet__body">' + body + '</div><div class="sheet__foot"><button class="btn btn--ghost" data-act="sheet-close">取消</button><button class="btn btn--primary" data-act="week-save">保存</button></div>';
  }
  function sheetDayMenu() {
    return sheetHead('这一天的更多操作') + '<div class="sheet__body"><div class="list">' +
      '<button class="row row--tap" data-act="day-fill"><div class="row__main"><div class="row__title">按周计划重新生成</div><div class="row__sub">会用周计划覆盖这一天的动作</div></div></button>' +
      '<button class="row row--tap" data-act="day-note"><div class="row__main"><div class="row__title">写训练备注</div><div class="row__sub">记下感受或下次要改的地方</div></div></button>' +
      '<button class="row row--tap" data-act="day-clear"><div class="row__main"><div class="row__title" style="color:var(--danger)">清空这一天的记录</div><div class="row__sub">动作、打勾和计时都会删除</div></div></button>' +
      '</div></div><div class="sheet__foot"><button class="btn btn--ghost" data-act="sheet-close">关闭</button></div>';
  }
  function sheetRestCustom(sh) {
    return sheetHead('自定义休息时长') + '<div class="sheet__body"><label class="field"><span class="field__label">秒数（5–900）</span><input class="input num" type="number" inputmode="numeric" min="5" max="900" step="5" value="' + sh.sec + '" data-in="rest-sec"></label></div>' +
      '<div class="sheet__foot"><button class="btn btn--ghost" data-act="sheet-close">取消</button><button class="btn btn--primary" data-act="rest-custom-ok">开始休息</button></div>';
  }
  function sheetConfirm(sh) {
    return sheetHead(sh.title) + '<div class="sheet__body"><p style="margin:0;font-size:15px;color:var(--ink-2)">' + esc(sh.text) + '</p></div>' +
      '<div class="sheet__foot"><button class="btn btn--ghost" data-act="sheet-close">取消</button><button class="btn ' + (sh.danger ? 'btn--danger' : 'btn--primary') + '" data-act="confirm-ok">' + esc(sh.okText || '确定') + '</button></div>';
  }
  function sheetDayNote(sh) {
    return sheetHead('这一天的备注') + '<div class="sheet__body"><label class="field"><span class="field__label">训练感受、伤病，或者下次要调整的地方</span><textarea class="textarea" maxlength="500" data-in="day-note" style="font-family:var(--font);font-size:16px">' + esc(sh.text) + '</textarea></label></div>' +
      '<div class="sheet__foot"><button class="btn btn--ghost" data-act="sheet-close">取消</button><button class="btn btn--primary" data-act="day-note-save">保存</button></div>';
  }
  function sheetExport() {
    var json = DB.exportJSON();
    var body = '<p style="margin:0 0 12px;font-size:14px;color:var(--ink-2)">备份包含动作库、周计划、全部训练记录、体重记录和设置。存到网盘或发给自己，换手机时导入即可。</p>';
    body += '<div class="row2"><button class="btn btn--primary" data-act="export-download">' + ic('export', true) + '下载文件</button><button class="btn btn--ghost" data-act="export-copy">' + ic('copy', true) + '复制内容</button></div>';
    body += '<p class="note">文件大小约 ' + Math.max(1, Math.round(json.length / 1024)) + ' KB。</p>';
    return sheetHead('导出备份') + '<div class="sheet__body">' + body + '</div><div class="sheet__foot"><button class="btn btn--ghost" data-act="sheet-close">关闭</button></div>';
  }
  function sheetImport(sh) {
    var body = '<p style="margin:0 0 12px;font-size:14px;color:var(--ink-2)">导入会覆盖现有全部数据。覆盖前会自动留一份旧数据备份。</p>';
    body += '<label class="field"><span class="field__label">选择备份文件</span><input class="input" type="file" accept="application/json,.json" data-in="import-file"></label>';
    body += '<label class="field"><span class="field__label">或者把备份内容粘贴到这里</span><textarea class="textarea" id="importText" data-in="import-text" placeholder="{&quot;version&quot;:1, ...}">' + esc(sh.text) + '</textarea></label>';
    return sheetHead('导入备份') + '<div class="sheet__body">' + body + '</div><div class="sheet__foot"><button class="btn btn--ghost" data-act="sheet-close">取消</button><button class="btn btn--primary" data-act="import-do">导入</button></div>';
  }
  function sheetHTML(sh) {
    switch (sh.type) {
      case 'ex-edit': return sheetExEdit(sh);
      case 'pick': return sheetPick(sh);
      case 'day-edit': return sheetDayEdit(sh);
      case 'day-menu': return sheetDayMenu();
      case 'rest-custom': return sheetRestCustom(sh);
      case 'confirm': return sheetConfirm(sh);
      case 'day-note': return sheetDayNote(sh);
      case 'export': return sheetExport();
      case 'import': return sheetImport(sh);
    }
    return '';
  }

  /* ---------- 行为 ---------- */
  function findItem(date, id) {
    var day = DB.getDay(date);
    if (!day) return null;
    for (var i = 0; i < day.items.length; i++) if (day.items[i].id === id) return day.items[i];
    return null;
  }
  function confirmThen(title, text, okText, danger, onOk) { openSheet({ type: 'confirm', title: title, text: text, okText: okText, danger: danger, onOk: onOk }); }
  function openExEdit(id) {
    var e = id ? DB.getExercise(id) : null;
    openSheet({
      type: 'ex-edit', title: e ? '编辑动作' : '新建动作',
      draft: e ? { id: e.id, name: e.name, group: e.group, equip: e.equip, unit: e.unit, defSets: e.defSets, defReps: e.defReps, defWeight: e.defWeight, note: e.note }
        : { id: '', name: '', group: '胸', equip: '哑铃', unit: 'kg', defSets: 3, defReps: 10, defWeight: 0, note: '' }
    });
  }
  function openPick(title, onDone) { openSheet({ type: 'pick', title: title, sel: {}, q: '', group: '全部', onDone: onDone }); }
  function openWeekEdit(key) {
    var p = DB.getWeekly()[key] || { name: '', items: [] };
    openSheet({
      type: 'day-edit', title: L.WEEKDAYS[key - 1] + ' 计划', key: String(key),
      copyTo: String(key === '1' ? '2' : '1'), applyDate: D.todayStr(),
      draft: { name: p.name, items: p.items.map(function (it) { return { exId: it.exId, sets: it.sets, reps: it.reps, weight: it.weight, rest: it.rest }; }) }
    });
  }
  function saveWeekDraft(sh) { DB.setDayPlan(sh.key, sh.draft); }
  function fillDay() {
    var plan = DB.getWeekly()[D.weekdayKey(V.date)];
    if (!plan || !plan.items.length) { toast('周计划里这天是休息日，先去「计划」里加动作'); return; }
    var day = DB.getDay(V.date);
    if (day && day.items.length) {
      confirmThen('按周计划重新生成？', '这一天已有的动作和打勾会被替换。', '重新生成', true, function () { DB.fillFromWeekly(V.date); toast('已按周计划生成'); });
    } else { DB.fillFromWeekly(V.date); toast('已按周计划生成'); }
  }
  function startRest(sec) {
    sec = Math.max(5, Math.min(900, Math.round(+sec || 60)));
    rest.running = true; rest.total = sec; rest.endAt = Date.now() + sec * 1000;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC && !actx) actx = new AC();
      if (actx && actx.state === 'suspended') actx.resume();
    } catch (e) { /* 忽略 */ }
    if (V.tab === 'today') render();
  }
  function stopRest() { rest.running = false; rest.endAt = 0; rest.total = 0; }
  function copyText(text) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('已复制到剪贴板'); } catch (e) { toast('复制失败，请改用下载文件'); }
      ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast('已复制到剪贴板'); }, fallback);
    else fallback();
  }

  function act(a, d) {
    var date = V.date, day, sh, i, j, t;
    switch (a) {
      case 'tab': go(d.tab); break;
      case 'go-plan': V.planTab = 'week'; go('plan'); break;
      case 'go-mine': go('mine'); break;
      case 'go-body': go('body'); break;
      case 'plan-tab': V.planTab = d.v; render(); break;

      case 'date-prev': V.date = D.addDays(V.date, -1); V.expanded = {}; render(); break;
      case 'date-next': V.date = D.addDays(V.date, 1); V.expanded = {}; render(); break;
      case 'date-today': V.date = D.todayStr(); V.expanded = {}; render(); break;

      case 'day-menu': openSheet({ type: 'day-menu' }); break;
      case 'day-fill': closeAll(); fillDay(); render(); break;
      case 'day-add':
        openPick('加动作', function (ids) { ids.forEach(function (id) { DB.addDayItem(V.date, id); }); toast('已添加 ' + ids.length + ' 个动作'); });
        break;
      case 'day-skip':
        day = DB.getDay(date);
        if (S.dayStatus(day) === 'skipped') { DB.setDayFlag(date, null); toast('已取消跳过'); } else { DB.setDayFlag(date, 'skipped'); stopRest(); toast('已标记为跳过'); }
        render(); break;
      case 'day-done':
        day = DB.getDay(date);
        if (!day || !day.items.length) { toast('先添加动作，再标记完成'); break; }
        if (day.flag === 'done') { DB.setDayFlag(date, null); toast('已撤销完成标记'); }
        else { DB.setDayFlag(date, 'done'); stopRest(); toast('训练完成，已计入打卡'); }
        render(); break;
      case 'day-clear':
        closeAll();
        confirmThen('清空这一天的记录？', '这一天的动作、打勾和计时都会被删除，无法恢复。', '清空', true, function () { DB.clearDay(V.date); V.expanded = {}; toast('已清空'); });
        break;
      case 'day-note':
        closeAll();
        openSheet({ type: 'day-note', text: (DB.getDay(V.date) || {}).note || '' });
        break;
      case 'day-note-save':
        sh = topSheet(); DB.setDayNote(V.date, sh.text); closeSheet(); toast('已保存'); render(); break;

      case 'timer-toggle':
        day = DB.getDay(date);
        if (day && day.timer.running) DB.pauseTimer(date); else DB.startTimer(date);
        render(); break;
      case 'timer-reset': DB.resetTimer(date); toast('计时已清零'); render(); break;

      case 'rest-start': startRest(+d.sec); break;
      case 'rest-custom': openSheet({ type: 'rest-custom', sec: DB.getSettings().restSec }); break;
      case 'rest-custom-ok':
        sh = topSheet(); i = Math.max(5, Math.min(900, Math.round(+sh.sec || 60)));
        closeSheet(); startRest(i); break;
      case 'rest-add': if (rest.running) { rest.endAt += 15000; rest.total += 15; render(); } break;
      case 'rest-skip': stopRest(); render(); break;

      case 'set-toggle':
        t = DB.toggleSet(date, d.id, +d.i);
        if (t && t.done && DB.getSettings().autoRest) { i = findItem(date, d.id); if (i && i.rest > 0) startRest(i.rest); }
        render(); break;
      case 'item-expand': V.expanded[d.id] = !V.expanded[d.id]; render(); break;
      case 'item-del':
        confirmThen('删除这个动作？', '只影响这一天的记录。', '删除', true, function () { DB.removeDayItem(V.date, d.id); delete V.expanded[d.id]; toast('已删除'); });
        break;
      case 'item-skip':
        t = findItem(date, d.id);
        DB.updateDayItem(date, d.id, { status: t && t.status === 'skipped' ? 'todo' : 'skipped' });
        render(); break;
      case 'item-move': DB.moveDayItem(date, d.id, +d.dir); render(); break;

      case 'sheet-close': closeSheet(); break;
      case 'confirm-ok': sh = topSheet(); closeSheet(); if (sh.onOk) sh.onOk(); render(); renderSheets(); break;

      case 'lib-group': V.libGroup = d.v; render(); break;
      case 'ex-new': openExEdit(null); break;
      case 'ex-edit': openExEdit(d.id); break;
      case 'ex-del':
        t = DB.getExercise(d.id);
        if (!t) break;
        confirmThen('删除「' + t.name + '」？', '周计划里用到它的动作会一起移除，已有的训练记录不受影响。', '删除', true, function () { DB.deleteExercise(t.id); toast('已删除'); });
        break;
      case 'ex-save':
        sh = topSheet();
        if (!sh || sh.type !== 'ex-edit') break;
        j = DB.upsertExercise(sh.draft);
        if (j.error) { toast(j.error); break; }
        closeSheet(); toast('已保存'); render(); break;
      case 'ex-restore':
        i = DB.restorePresets();
        toast(i ? '已恢复 ' + i + ' 个内置动作' : '内置动作都在'); render(); break;

      case 'pick-toggle': sh = topSheet(); if (!sh || sh.type !== 'pick') break; sh.sel[d.id] = !sh.sel[d.id]; renderSheets(); break;
      case 'pick-group': sh = topSheet(); if (!sh || sh.type !== 'pick') break; sh.group = d.v; renderSheets(); break;
      case 'pick-new': openExEdit(null); break;
      case 'pick-ok':
        sh = topSheet();
        if (!sh || sh.type !== 'pick') break;
        i = Object.keys(sh.sel).filter(function (k) { return sh.sel[k]; });
        if (!i.length) break;
        closeSheet(); sh.onDone(i); render(); renderSheets(); break;

      case 'week-edit': openWeekEdit(d.key); break;
      case 'week-item-add':
        sh = topSheet();
        if (!sh || sh.type !== 'day-edit') break;
        openPick('添加动作', function (ids) {
          ids.forEach(function (id) {
            var e = DB.getExercise(id);
            if (e) sh.draft.items.push({ exId: id, sets: e.defSets, reps: e.defReps, weight: e.defWeight, rest: DB.getSettings().restSec });
          });
        });
        break;
      case 'week-item-move':
        sh = topSheet(); if (!sh || sh.type !== 'day-edit') break;
        i = +d.i; j = i + (+d.dir);
        if (j < 0 || j >= sh.draft.items.length) break;
        t = sh.draft.items[i]; sh.draft.items[i] = sh.draft.items[j]; sh.draft.items[j] = t;
        renderSheets(); break;
      case 'week-item-del': sh = topSheet(); if (!sh || sh.type !== 'day-edit') break; sh.draft.items.splice(+d.i, 1); renderSheets(); break;
      case 'week-save': sh = topSheet(); if (!sh || sh.type !== 'day-edit') break; saveWeekDraft(sh); closeSheet(); toast('周计划已保存'); render(); break;
      case 'week-copy-do':
        sh = topSheet(); if (!sh || sh.type !== 'day-edit') break;
        saveWeekDraft(sh); DB.copyDayPlan(sh.key, sh.copyTo);
        toast('已复制到' + L.WEEKDAYS[sh.copyTo - 1]); render(); break;
      case 'week-apply-do':
        sh = topSheet(); if (!sh || sh.type !== 'day-edit') break;
        if (!D.isDateStr(sh.applyDate)) { toast('先选一个日期'); break; }
        saveWeekDraft(sh); DB.applyPlanToDate(sh.applyDate, sh.key);
        toast('已生成 ' + D.monthDay(sh.applyDate) + ' 的训练'); render(); break;

      case 'setting-toggle': i = d.key; DB.setSetting(i, !DB.getSettings()[i]); render(); break;
      case 'body-span': V.bodySpan = +d.v; render(); break;
      case 'body-del':
        confirmThen('删除这条体重记录？', '删除后无法恢复。', '删除', true, function () { DB.deleteBody(d.id); toast('已删除'); });
        break;

      case 'data-export': openSheet({ type: 'export' }); break;
      case 'data-import': openSheet({ type: 'import', text: '' }); break;
      case 'data-clear':
        confirmThen('清空训练与体重记录？', '所有训练记录和体重记录都会被删除，动作库和周计划会保留。建议先导出备份。', '清空', true, function () { DB.clearRecords(); V.expanded = {}; toast('已清空'); });
        break;
      case 'export-download':
        t = URL.createObjectURL(new Blob([DB.exportJSON()], { type: 'application/json' }));
        j = document.createElement('a'); j.href = t; j.download = '健身打卡备份-' + D.todayStr() + '.json';
        document.body.appendChild(j); j.click(); j.remove();
        setTimeout(function () { URL.revokeObjectURL(t); }, 1500);
        toast('已开始下载'); break;
      case 'export-copy': copyText(DB.exportJSON()); break;
      case 'import-do':
        sh = topSheet();
        if (!sh || !String(sh.text || '').trim()) { toast('先选文件或粘贴内容'); break; }
        j = DB.importJSON(sh.text);
        if (j.error) { toast(j.error); break; }
        closeAll(); V.expanded = {}; render(); toast('导入成功'); break;
    }
  }

  function onChange(e) {
    var t = e.target, k = t.getAttribute('data-in'), sh = topSheet(), v = t.value, key = t.getAttribute('data-key');
    if (!k) return;
    switch (k) {
      case 'item-target': DB.updateDayItem(V.date, t.getAttribute('data-id'), (function () { var o = {}; o[key] = v; return o; })()); render(); break;
      case 'set-val': DB.setSetValue(V.date, t.getAttribute('data-id'), +t.getAttribute('data-i'), (function () { var o = {}; o[key] = v; return o; })()); render(); break;
      case 'item-note': DB.updateDayItem(V.date, t.getAttribute('data-id'), { note: v }); break;
      case 'setting': DB.setSetting(key, v); break;
      case 'ex-field': if (sh && sh.type === 'ex-edit') sh.draft[key] = v; break;
      case 'week-name': if (sh && sh.type === 'day-edit') sh.draft.name = v; break;
      case 'week-item': if (sh && sh.type === 'day-edit' && sh.draft.items[+t.getAttribute('data-i')]) sh.draft.items[+t.getAttribute('data-i')][key] = v; break;
      case 'week-copy': if (sh) sh.copyTo = v; break;
      case 'week-apply-date': if (sh) sh.applyDate = v; break;
      case 'rest-sec': if (sh) sh.sec = v; break;
      case 'day-note': if (sh) sh.text = v; break;
      case 'import-text': if (sh) sh.text = v; break;
      case 'import-file':
        if (!sh || !t.files || !t.files[0]) break;
        (function (file) {
          var rd = new FileReader();
          rd.onload = function () { sh.text = String(rd.result || ''); var ta = $('importText'); if (ta) ta.value = sh.text; toast('已读取文件，点「导入」确认'); };
          rd.readAsText(file);
        })(t.files[0]);
        break;
    }
  }
  function onInput(e) {
    var t = e.target, k = t.getAttribute('data-in');
    if (k === 'lib-query') { V.libQuery = t.value; var box = $('libList'); if (box) box.innerHTML = libRows(libFiltered()); }
    else if (k === 'pick-query') {
      var sh = topSheet();
      if (sh && sh.type === 'pick') { sh.q = t.value; var b = $('pickList'); if (b) b.innerHTML = pickRows(pickFiltered(sh), sh); }
    }
  }

  /* ---------- 时钟：计时与休息倒计时只改文字，不整页重绘 ---------- */
  function tick() {
    var el = $('timerText');
    if (el && DB.getDay(V.date)) { var txt = mmss(DB.elapsed(V.date)); if (el.textContent !== txt) el.textContent = txt; }
    if (!rest.running) return;
    var left = restLeft();
    if (left <= 0) { stopRest(); beep(); buzz(); toast('休息结束，下一组'); if (V.tab === 'today') render(); return; }
    var rt = $('restText'); if (rt) rt.textContent = mmss(left);
    var rf = $('restFill'); if (rf) rf.style.width = restPct() + '%';
  }

  function route() {
    var h = (location.hash || '#today').slice(1);
    if (['today', 'plan', 'stats', 'mine', 'body'].indexOf(h) < 0) h = 'today';
    if (h === 'today') { ensureToday(); if (V.tab !== 'today') { V.date = D.todayStr(); V.expanded = {}; } }
    V.tab = h;
    render();
    window.scrollTo(0, 0);
  }
  function go(tab) {
    if (location.hash === '#' + tab) { V.tab = tab; render(); window.scrollTo(0, 0); }
    else location.hash = '#' + tab;
  }

  /* 第一次打开时，按周计划把今天的训练自动生成出来；每天只尝试一次，之后不再自动覆盖 */
  function ensureToday() {
    var today = D.todayStr();
    if (DB.getDay(today) || DB.getMeta('autoFilled') === today) return;
    DB.setMeta('autoFilled', today);
    var plan = DB.getWeekly()[D.weekdayKey(today)];
    if (plan && plan.items.length) DB.fillFromWeekly(today);
  }

  function init() {
    DB.init();
    V.date = D.todayStr();
    ensureToday();
    if (DB.adapterName() === 'memory') toast('当前浏览器无法保存数据');
    if (!location.hash) location.hash = '#today';
    route();
    document.addEventListener('click', function (e) {
      if (e.target === $('sheetRoot')) { closeSheet(); return; }
      var el = e.target.closest ? e.target.closest('[data-act]') : null;
      if (!el || el.disabled) return;
      act(el.getAttribute('data-act'), el.dataset);
    });
    document.addEventListener('change', onChange);
    document.addEventListener('input', onInput);
    document.addEventListener('submit', function (e) {
      var f = e.target;
      if (!f || f.id !== 'bodyForm') return;
      e.preventDefault();
      var fd = new FormData(f);
      var r = DB.addBody({ date: fd.get('date'), weight: fd.get('weight'), waist: fd.get('waist'), fat: fd.get('fat'), note: fd.get('note') });
      if (r.error) { toast(r.error); return; }
      toast('已保存'); render();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && topSheet()) closeSheet(); });
    window.addEventListener('hashchange', route);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      if (V.tab === 'today' && V.date !== D.todayStr() && !DB.getDay(V.date)) V.date = D.todayStr();
      render();
    });
    setInterval(tick, 250);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
/* ===== UI-END ===== */