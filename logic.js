/* ===== LOGIC-BEGIN：数据层与纯逻辑（不依赖 DOM，可整体移植到小程序） ===== */
var LOGIC = (function () {
  'use strict';

  var KEY = 'fitlog.v1';
  var BACKUP_KEY = 'fitlog.v1.bak';
  var GROUPS = ['胸', '背', '腿', '肩', '手臂', '核心', '有氧', '全身'];
  var EQUIPS = ['自重', '哑铃', '杠铃', '器械', '绳索', '其他'];
  var UNITS = ['kg', '次', '秒', '分钟', '米'];
  var WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

  /* ---------- 日期工具（全部按本地时区处理，避免跨时区错位） ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayStr(now) { return fmtDate(now || new Date()); }
  function parseDate(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { var d = parseDate(s); d.setDate(d.getDate() + n); return fmtDate(d); }
  function weekdayKey(s) { var w = parseDate(s).getDay(); return String(w === 0 ? 7 : w); }
  function weekdayCN(s) { return WEEKDAYS[+weekdayKey(s) - 1]; }
  function diffDays(a, b) { return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86400000); }
  function monthDay(s) { var p = String(s).split('-'); return (+p[1]) + '月' + (+p[2]) + '日'; }
  function weekStart(s) { return addDays(s, 1 - (+weekdayKey(s))); }
  function isDateStr(s) { s = String(s); return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s) && fmtDate(parseDate(s)) === s; }

  /* ---------- 预置动作库：[名称, 部位, 器械, 组数, 次数, 重量, 单位] ---------- */
  var PRESETS = [
    ['平板杠铃卧推', '胸', '杠铃', 4, 8, 60, 'kg'],
    ['上斜哑铃卧推', '胸', '哑铃', 4, 10, 20, 'kg'],
    ['平板哑铃卧推', '胸', '哑铃', 4, 10, 22, 'kg'],
    ['俯卧撑', '胸', '自重', 3, 15, 0, '次'],
    ['夹胸（绳索）', '胸', '绳索', 3, 12, 15, 'kg'],
    ['双杠臂屈伸', '胸', '自重', 3, 10, 0, '次'],
    ['引体向上', '背', '自重', 4, 8, 0, '次'],
    ['高位下拉', '背', '器械', 4, 10, 45, 'kg'],
    ['坐姿划船', '背', '器械', 4, 10, 40, 'kg'],
    ['杠铃划船', '背', '杠铃', 4, 8, 50, 'kg'],
    ['单臂哑铃划船', '背', '哑铃', 3, 10, 18, 'kg'],
    ['直臂下压', '背', '绳索', 3, 15, 12, 'kg'],
    ['杠铃深蹲', '腿', '杠铃', 4, 6, 80, 'kg'],
    ['罗马尼亚硬拉', '腿', '杠铃', 4, 8, 70, 'kg'],
    ['腿举', '腿', '器械', 4, 10, 120, 'kg'],
    ['保加利亚分腿蹲', '腿', '哑铃', 3, 10, 12, 'kg'],
    ['腿弯举', '腿', '器械', 3, 12, 35, 'kg'],
    ['腿屈伸', '腿', '器械', 3, 12, 40, 'kg'],
    ['提踵', '腿', '器械', 4, 15, 40, 'kg'],
    ['站姿杠铃推举', '肩', '杠铃', 4, 8, 35, 'kg'],
    ['坐姿哑铃推举', '肩', '哑铃', 4, 10, 16, 'kg'],
    ['哑铃侧平举', '肩', '哑铃', 4, 15, 8, 'kg'],
    ['俯身飞鸟', '肩', '哑铃', 3, 15, 6, 'kg'],
    ['面拉', '肩', '绳索', 3, 15, 15, 'kg'],
    ['杠铃弯举', '手臂', '杠铃', 3, 12, 25, 'kg'],
    ['哑铃交替弯举', '手臂', '哑铃', 3, 12, 10, 'kg'],
    ['绳索下压', '手臂', '绳索', 3, 12, 20, 'kg'],
    ['仰卧臂屈伸', '手臂', '哑铃', 3, 12, 10, 'kg'],
    ['平板支撑', '核心', '自重', 3, 60, 0, '秒'],
    ['卷腹', '核心', '自重', 3, 20, 0, '次'],
    ['悬垂举腿', '核心', '自重', 3, 12, 0, '次'],
    ['俄罗斯转体', '核心', '哑铃', 3, 20, 6, 'kg'],
    ['跳绳', '有氧', '自重', 3, 180, 0, '次'],
    ['跑步', '有氧', '其他', 1, 30, 0, '分钟'],
    ['椭圆机', '有氧', '器械', 1, 30, 0, '分钟'],
    ['划船机', '有氧', '器械', 1, 20, 0, '分钟']
  ];

  /* ---------- 预置周计划（可在「计划」页修改） ---------- */
  var DEFAULT_WEEKLY = {
    '1': { name: '上肢推', picks: ['平板杠铃卧推', '上斜哑铃卧推', '站姿杠铃推举', '哑铃侧平举', '绳索下压'] },
    '2': { name: '上肢拉', picks: ['引体向上', '高位下拉', '坐姿划船', '杠铃弯举', '面拉'] },
    '3': { name: '休息', picks: [] },
    '4': { name: '下肢', picks: ['杠铃深蹲', '罗马尼亚硬拉', '腿举', '腿弯举', '平板支撑'] },
    '5': { name: '休息', picks: [] },
    '6': { name: '全身', picks: ['平板哑铃卧推', '单臂哑铃划船', '保加利亚分腿蹲', '坐姿哑铃推举', '卷腹', '跳绳'] },
    '7': { name: '休息', picks: [] }
  };

  /* ---------- 小工具 ---------- */
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function num(v, d) { var n = parseFloat(v); return isFinite(n) ? n : (d || 0); }
  function clampInt(v, lo, hi, d) { var n = Math.round(num(v, d)); if (n < lo) n = lo; if (n > hi) n = hi; return n; }
  function str(v, max) { return String(v == null ? '' : v).slice(0, max); }
  function find(arr, id) { for (var i = 0; i < arr.length; i++) { if (arr[i].id === id) return arr[i]; } return null; }
  function indexOfId(arr, id) { for (var i = 0; i < arr.length; i++) { if (arr[i].id === id) return i; } return -1; }
  function pickIn(list, v, d) { return list.indexOf(v) >= 0 ? v : d; }

  /* ---------- 存储适配器：换掉它就能把数据层搬到小程序或云端 ---------- */
  function LocalAdapter() {
    return {
      name: 'localStorage',
      get: function (k) { try { var raw = window.localStorage.getItem(k); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } },
      set: function (k, v) { window.localStorage.setItem(k, JSON.stringify(v)); },
      remove: function (k) { try { window.localStorage.removeItem(k); } catch (e) {} }
    };
  }
  function WxAdapter() { /* 小程序端：把 wx.getStorageSync / setStorageSync 接进来即可 */
    return {
      name: 'wx',
      get: function (k) { try { var v = wx.getStorageSync(k); return v === '' ? null : v; } catch (e) { return null; } },
      set: function (k, v) { wx.setStorageSync(k, v); },
      remove: function (k) { try { wx.removeStorageSync(k); } catch (e) {} }
    };
  }
  function MemoryAdapter() { /* 测试用：数据只在内存里 */
    var m = {};
    return {
      name: 'memory',
      get: function (k) { return k in m ? JSON.parse(m[k]) : null; },
      set: function (k, v) { m[k] = JSON.stringify(v); },
      remove: function (k) { delete m[k]; }
    };
  }
  function pickAdapter() {
    if (typeof wx !== 'undefined' && typeof wx.getStorageSync === 'function') return WxAdapter();
    if (typeof window !== 'undefined' && window.localStorage) return LocalAdapter();
    return MemoryAdapter();
  }

  /* ---------- 默认数据与结构校验 ---------- */
  function seed() {
    var s = {
      version: 1, exercises: [], weekly: {}, days: {}, body: [],
      settings: { restSec: 90, autoRest: true, sound: true, vibrate: true, partialCounts: false },
      meta: { createdAt: Date.now(), lastWrite: 0 }
    };
    PRESETS.forEach(function (p, i) {
      s.exercises.push({ id: 'p' + (i + 1), name: p[0], group: p[1], equip: p[2], defSets: p[3], defReps: p[4], defWeight: p[5], unit: p[6], note: '', builtin: true });
    });
    var byName = {};
    s.exercises.forEach(function (e) { byName[e.name] = e; });
    Object.keys(DEFAULT_WEEKLY).forEach(function (k) {
      var d = DEFAULT_WEEKLY[k];
      s.weekly[k] = {
        name: d.name,
        items: d.picks.filter(function (n) { return byName[n]; }).map(function (n) {
          var e = byName[n];
          return { exId: e.id, sets: e.defSets, reps: e.defReps, weight: e.defWeight, rest: 90 };
        })
      };
    });
    return s;
  }

  function normSet(s) {
    s = s || {};
    return {
      reps: s.reps == null ? null : Math.max(0, num(s.reps, 0)),
      weight: s.weight == null ? null : Math.max(0, num(s.weight, 0)),
      done: !!s.done,
      at: s.at ? num(s.at, 0) : null
    };
  }
  function normDayItem(it, idx) {
    it = it || {};
    var n = clampInt(it.targetSets, 1, 30, 3);
    var sets = Array.isArray(it.sets) ? it.sets.slice(0, n).map(normSet) : [];
    while (sets.length < n) sets.push(normSet(null));
    return {
      id: str(it.id, 40) || ('i' + idx + '_' + Math.random().toString(36).slice(2, 6)),
      exId: str(it.exId, 40), name: str(it.name, 40) || '未命名动作',
      group: pickIn(GROUPS, it.group, '全身'), unit: pickIn(UNITS, it.unit, 'kg'),
      targetSets: n, targetReps: clampInt(it.targetReps, 0, 9999, 10),
      targetWeight: Math.max(0, num(it.targetWeight, 0)), rest: clampInt(it.rest, 0, 900, 90),
      sets: sets, status: it.status === 'skipped' ? 'skipped' : 'todo', note: str(it.note, 200)
    };
  }
  function normWeekItem(p) {
    p = p || {};
    return { exId: str(p.exId, 40), sets: clampInt(p.sets, 1, 30, 3), reps: clampInt(p.reps, 0, 9999, 10), weight: Math.max(0, num(p.weight, 0)), rest: clampInt(p.rest, 0, 900, 90) };
  }
  function normDay(d, date) {
    d = d || {};
    var t = d.timer || {};
    return {
      date: date, planName: str(d.planName, 20), flag: (d.flag === 'done' || d.flag === 'skipped') ? d.flag : null,
      note: str(d.note, 500),
      timer: { running: !!t.running, startAt: t.startAt ? num(t.startAt, 0) : null, acc: Math.max(0, num(t.acc, 0)) },
      items: Array.isArray(d.items) ? d.items.slice(0, 60).map(function (it, i) { return normDayItem(it, i); }) : []
    };
  }
  function normBody(b, idx) {
    b = b || {};
    return {
      id: str(b.id, 40) || ('b' + idx + '_' + Math.random().toString(36).slice(2, 6)),
      date: isDateStr(b.date) ? String(b.date) : todayStr(),
      weight: Math.max(0, num(b.weight, 0)), waist: b.waist == null || b.waist === '' ? null : Math.max(0, num(b.waist, 0)),
      fat: b.fat == null || b.fat === '' ? null : Math.max(0, num(b.fat, 0)), note: str(b.note, 200)
    };
  }
  /* 把任意来源的对象收敛成合法状态；不合法则返回错误，不写库 */
  function normalize(raw) {
    if (!raw || typeof raw !== 'object') return { error: '不是有效的备份数据' };
    if (!Array.isArray(raw.exercises)) return { error: '备份里没有动作库' };
    if (!raw.days || typeof raw.days !== 'object') return { error: '备份里没有训练记录' };
    var s = seed();
    var seen = {};
    s.exercises = raw.exercises.slice(0, 500).map(function (e, i) {
      e = e || {};
      var id = str(e.id, 40) || ('x' + i);
      if (seen[id]) id = id + '_' + i;
      seen[id] = true;
      return {
        id: id, name: str(e.name, 40) || ('动作' + (i + 1)), group: pickIn(GROUPS, e.group, '全身'),
        equip: pickIn(EQUIPS, e.equip, '其他'), unit: pickIn(UNITS, e.unit, 'kg'),
        defSets: clampInt(e.defSets, 1, 30, 3), defReps: clampInt(e.defReps, 0, 9999, 10),
        defWeight: Math.max(0, num(e.defWeight, 0)), note: str(e.note, 200), builtin: !!e.builtin
      };
    });
    var wk = raw.weekly && typeof raw.weekly === 'object' ? raw.weekly : {};
    Object.keys(DEFAULT_WEEKLY).forEach(function (k) {
      var d = wk[k] || {};
      s.weekly[k] = {
        name: str(d.name, 20) || DEFAULT_WEEKLY[k].name,
        items: Array.isArray(d.items) ? d.items.slice(0, 40).map(normWeekItem).filter(function (p) { return seen[p.exId]; }) : []
      };
    });
    s.days = {};
    Object.keys(raw.days).slice(0, 5000).forEach(function (k) {
      if (isDateStr(k)) s.days[k] = normDay(raw.days[k], k);
    });
    s.body = Array.isArray(raw.body) ? raw.body.slice(0, 5000).map(normBody).filter(function (b) { return b.weight > 0; }) : [];
    var st = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    s.settings = {
      restSec: clampInt(st.restSec, 5, 900, 90), autoRest: st.autoRest !== false, sound: st.sound !== false,
      vibrate: st.vibrate !== false, partialCounts: !!st.partialCounts
    };
    if (raw.meta && raw.meta.createdAt) s.meta.createdAt = num(raw.meta.createdAt, s.meta.createdAt);
    if (raw.meta && typeof raw.meta.autoFilled === 'string') s.meta.autoFilled = str(raw.meta.autoFilled, 20);
    return { data: s };
  }

  /* ---------- 数据访问层：页面只调用这里，不直接读写存储 ---------- */
  var adapter = null;
  var state = null;
  function persist() { state.meta.lastWrite = Date.now(); adapter.set(KEY, state); }

  function makeDayItem(ex, ov, restDefault) {
    ov = ov || {};
    var n = clampInt(ov.sets, 1, 30, ex.defSets || 3);
    var sets = [];
    for (var i = 0; i < n; i++) sets.push(normSet(null));
    return {
      id: uid('i'), exId: ex.id, name: ex.name, group: ex.group, unit: ex.unit,
      targetSets: n, targetReps: ov.reps == null ? ex.defReps : clampInt(ov.reps, 0, 9999, ex.defReps),
      targetWeight: ov.weight == null ? ex.defWeight : Math.max(0, num(ov.weight, ex.defWeight)),
      rest: ov.rest == null ? restDefault : clampInt(ov.rest, 0, 900, restDefault),
      sets: sets, status: 'todo', note: ''
    };
  }
  function fillFromWeekly(day, key) {
    var plan = state.weekly[key] || { name: '', items: [] };
    day.planName = str(plan.name, 20);
    day.items = plan.items.map(function (p) {
      var ex = find(state.exercises, p.exId);
      return ex ? makeDayItem(ex, p, state.settings.restSec) : null;
    }).filter(Boolean);
  }
  function pauseTimerInternal(day, now) {
    if (!day.timer.running) return;
    day.timer.acc += Math.max(0, ((now || Date.now()) - day.timer.startAt) / 1000);
    day.timer.running = false; day.timer.startAt = null;
  }

  var DB = {
    KEY: KEY, BACKUP_KEY: BACKUP_KEY,
    init: function (opt) {
      adapter = (opt && opt.adapter) || pickAdapter();
      var raw = adapter.get(KEY);
      var n = raw ? normalize(raw) : null;
      if (raw && n && !n.error) state = n.data;
      else { state = seed(); persist(); }
      return DB;
    },
    adapterName: function () { return adapter ? adapter.name : ''; },
    getMeta: function (k) { return (state.meta && state.meta[k]) || null; },
    setMeta: function (k, v) { state.meta[k] = v; persist(); },
    get state() { return state; },
    exportJSON: function () { return JSON.stringify(state, null, 2); },
    importJSON: function (text) {
      var raw;
      try { raw = JSON.parse(text); } catch (e) { return { error: '内容不是有效的 JSON' }; }
      var n = normalize(raw);
      if (n.error) return n;
      adapter.set(BACKUP_KEY, state);
      state = n.data; persist();
      return { data: state };
    },
    clearRecords: function () {
      adapter.set(BACKUP_KEY, state);
      state.days = {}; state.body = []; persist();
    },

    /* 动作库 */
    listExercises: function () { return state.exercises.slice(); },
    getExercise: function (id) { return find(state.exercises, id); },
    upsertExercise: function (e) {
      e = e || {};
      var name = str(e.name, 40).trim();
      if (!name) return { error: '动作名称不能为空' };
      var dup = state.exercises.some(function (x) { return x.id !== e.id && x.name === name; });
      if (dup) return { error: '已经有同名的动作了' };
      var old = e.id ? find(state.exercises, e.id) : null;
      var obj = {
        id: old ? old.id : uid('e'), name: name, group: pickIn(GROUPS, e.group, '全身'),
        equip: pickIn(EQUIPS, e.equip, '其他'), unit: pickIn(UNITS, e.unit, 'kg'),
        defSets: clampInt(e.defSets, 1, 30, 3), defReps: clampInt(e.defReps, 0, 9999, 10),
        defWeight: Math.max(0, num(e.defWeight, 0)), note: str(e.note, 200), builtin: old ? old.builtin : false
      };
      if (old) state.exercises[indexOfId(state.exercises, obj.id)] = obj; else state.exercises.push(obj);
      persist();
      return { data: obj };
    },
    deleteExercise: function (id) {
      var i = indexOfId(state.exercises, id);
      if (i < 0) return false;
      state.exercises.splice(i, 1);
      Object.keys(state.weekly).forEach(function (k) {
        state.weekly[k].items = state.weekly[k].items.filter(function (p) { return p.exId !== id; });
      });
      persist();
      return true;
    },
    restorePresets: function () {
      var have = {};
      state.exercises.forEach(function (e) { have[e.name] = true; });
      var n = 0;
      PRESETS.forEach(function (p) {
        if (have[p[0]]) return;
        state.exercises.push({ id: uid('p'), name: p[0], group: p[1], equip: p[2], defSets: p[3], defReps: p[4], defWeight: p[5], unit: p[6], note: '', builtin: true });
        n++;
      });
      persist();
      return n;
    },

    /* 周计划 */
    getWeekly: function () { return state.weekly; },
    setDayPlan: function (key, plan) {
      plan = plan || {};
      state.weekly[key] = {
        name: str(plan.name, 20).trim() || '未命名',
        items: (plan.items || []).slice(0, 40).map(normWeekItem).filter(function (p) { return !!find(state.exercises, p.exId); })
      };
      persist();
      return state.weekly[key];
    },
    copyDayPlan: function (from, to) {
      var a = state.weekly[from], b = state.weekly[to];
      if (!a || !b) return false;
      b.name = a.name;
      b.items = a.items.map(function (p) { return { exId: p.exId, sets: p.sets, reps: p.reps, weight: p.weight, rest: p.rest }; });
      persist();
      return true;
    },

    /* 每日记录 */
    getDay: function (date) { return state.days[date] || null; },
    ensureDay: function (date) {
      var d = state.days[date];
      if (d) return d;
      d = normDay({ planName: '', items: [] }, date);
      state.days[date] = d; persist();
      return d;
    },
    fillFromWeekly: function (date) {
      var d = DB.ensureDay(date);
      fillFromWeekly(d, weekdayKey(date));
      d.flag = null;
      persist();
      return d;
    },
    applyPlanToDate: function (date, key) {
      var d = DB.ensureDay(date);
      fillFromWeekly(d, key);
      d.flag = null;
      persist();
      return d;
    },
    addDayItem: function (date, exId, ov) {
      var ex = find(state.exercises, exId);
      if (!ex) return null;
      var d = DB.ensureDay(date);
      var it = makeDayItem(ex, ov, state.settings.restSec);
      d.items.push(it);
      if (d.flag === 'skipped') d.flag = null;
      persist();
      return it;
    },
    updateDayItem: function (date, itemId, patch) {
      var it = find(DB.ensureDay(date).items, itemId);
      if (!it) return null;
      patch = patch || {};
      if (patch.targetSets != null) {
        var n = clampInt(patch.targetSets, 1, 30, it.targetSets);
        var arr = it.sets.slice(0, n);
        while (arr.length < n) arr.push(normSet(null));
        it.sets = arr; it.targetSets = n;
      }
      if (patch.targetReps != null) it.targetReps = clampInt(patch.targetReps, 0, 9999, it.targetReps);
      if (patch.targetWeight != null) it.targetWeight = Math.max(0, num(patch.targetWeight, it.targetWeight));
      if (patch.rest != null) it.rest = clampInt(patch.rest, 0, 900, it.rest);
      if (patch.note != null) it.note = str(patch.note, 200);
      if (patch.status != null) it.status = patch.status === 'skipped' ? 'skipped' : 'todo';
      persist();
      return it;
    },
    removeDayItem: function (date, itemId) {
      var d = DB.ensureDay(date), i = indexOfId(d.items, itemId);
      if (i < 0) return false;
      d.items.splice(i, 1);
      persist();
      return true;
    },
    moveDayItem: function (date, itemId, dir) {
      var d = DB.ensureDay(date), i = indexOfId(d.items, itemId), j = i + (dir < 0 ? -1 : 1);
      if (i < 0 || j < 0 || j >= d.items.length) return false;
      var t = d.items[i]; d.items[i] = d.items[j]; d.items[j] = t;
      persist();
      return true;
    },
    toggleSet: function (date, itemId, idx, on) {
      var it = find(DB.ensureDay(date).items, itemId);
      if (!it || !it.sets[idx]) return null;
      var s = it.sets[idx];
      s.done = on == null ? !s.done : !!on;
      s.at = s.done ? Date.now() : null;
      if (it.status === 'skipped') it.status = 'todo';
      persist();
      return s;
    },
    setSetValue: function (date, itemId, idx, patch) {
      var it = find(DB.ensureDay(date).items, itemId);
      if (!it || !it.sets[idx]) return null;
      var s = it.sets[idx];
      if (patch.reps != null) s.reps = patch.reps === '' ? null : Math.max(0, num(patch.reps, 0));
      if (patch.weight != null) s.weight = patch.weight === '' ? null : Math.max(0, num(patch.weight, 0));
      persist();
      return s;
    },
    setDayFlag: function (date, flag) {
      var d = DB.ensureDay(date);
      d.flag = (flag === 'done' || flag === 'skipped') ? flag : null;
      if (d.flag === 'done') pauseTimerInternal(d);
      persist();
      return d;
    },
    setDayNote: function (date, note) { DB.ensureDay(date).note = str(note, 500); persist(); },
    clearDay: function (date) { delete state.days[date]; persist(); },

    /* 训练计时（按时间戳算，切后台也不会丢） */
    startTimer: function (date, now) {
      var d = DB.ensureDay(date);
      if (!d.timer.running) { d.timer.running = true; d.timer.startAt = now || Date.now(); }
      persist();
    },
    pauseTimer: function (date, now) { pauseTimerInternal(DB.ensureDay(date), now); persist(); },
    resetTimer: function (date) { var d = DB.ensureDay(date); d.timer = { running: false, startAt: null, acc: 0 }; persist(); },
    elapsed: function (date, now) {
      var d = state.days[date];
      if (!d) return 0;
      var t = d.timer;
      return Math.floor(t.acc + (t.running ? Math.max(0, ((now || Date.now()) - t.startAt) / 1000) : 0));
    },

    /* 体重围度 */
    listBody: function () {
      return state.body.slice().sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });
    },
    addBody: function (rec) {
      rec = rec || {};
      if (!isDateStr(rec.date)) return { error: '日期格式不对' };
      var w = num(rec.weight, 0);
      if (!(w > 0)) return { error: '体重要大于 0' };
      var old = state.body.filter(function (b) { return b.date === rec.date; })[0];
      var obj = {
        id: old ? old.id : uid('b'), date: rec.date, weight: Math.round(w * 10) / 10,
        waist: rec.waist === '' || rec.waist == null ? null : Math.round(num(rec.waist, 0) * 10) / 10,
        fat: rec.fat === '' || rec.fat == null ? null : Math.round(num(rec.fat, 0) * 10) / 10,
        note: str(rec.note, 200)
      };
      if (old) state.body[indexOfId(state.body, old.id)] = obj; else state.body.push(obj);
      persist();
      return { data: obj };
    },
    deleteBody: function (id) {
      var i = indexOfId(state.body, id);
      if (i < 0) return false;
      state.body.splice(i, 1); persist();
      return true;
    },

    /* 设置 */
    getSettings: function () { return state.settings; },
    setSetting: function (k, v) {
      var st = state.settings;
      if (k === 'restSec') st.restSec = clampInt(v, 5, 900, 90);
      else if (k === 'autoRest' || k === 'sound' || k === 'vibrate' || k === 'partialCounts') st[k] = !!v;
      persist();
      return st;
    }
  };

  /* ---------- 统计（纯函数） ---------- */
  var Stats = {
    itemProgress: function (it) {
      var done = 0;
      for (var i = 0; i < it.sets.length; i++) if (it.sets[i].done) done++;
      return { done: done, total: it.sets.length };
    },
    itemStatus: function (it) {
      if (it.status === 'skipped') return 'skipped';
      var p = Stats.itemProgress(it);
      if (p.total === 0 || p.done === 0) return 'todo';
      return p.done === p.total ? 'done' : 'partial';
    },
    dayProgress: function (day) {
      var done = 0, total = 0;
      if (day) day.items.forEach(function (it) { var p = Stats.itemProgress(it); done += p.done; total += p.total; });
      return { done: done, total: total };
    },
    dayStatus: function (day) {
      if (!day) return 'empty';
      if (day.flag === 'done') return 'done';
      if (day.flag === 'skipped') return 'skipped';
      if (!day.items.length) return 'empty';
      var all = true, any = false;
      day.items.forEach(function (it) {
        var st = Stats.itemStatus(it);
        if (st !== 'done' && st !== 'skipped') all = false;
        if (st === 'done' || st === 'partial') any = true;
      });
      if (all) return 'done';
      return any ? 'partial' : 'todo';
    },
    countsCheckin: function (day, partialCounts) {
      var st = Stats.dayStatus(day);
      return st === 'done' || (!!partialCounts && st === 'partial');
    },
    currentStreak: function (days, today, partialCounts) {
      var n = 0, d = today;
      if (!Stats.countsCheckin(days[d], partialCounts)) d = addDays(d, -1);
      while (Stats.countsCheckin(days[d], partialCounts)) { n++; d = addDays(d, -1); }
      return n;
    },
    longestStreak: function (days, partialCounts) {
      var keys = Object.keys(days).sort(), best = 0, run = 0, prev = null;
      keys.forEach(function (k) {
        if (Stats.countsCheckin(days[k], partialCounts)) {
          run = (prev && diffDays(prev, k) === 1) ? run + 1 : 1;
          prev = k;
          if (run > best) best = run;
        } else { run = 0; prev = null; }
      });
      return best;
    },
    weekProgress: function (days, today, partialCounts) {
      var start = weekStart(today), done = 0, total = diffDays(start, today) + 1;
      for (var d = start; d <= today; d = addDays(d, 1)) if (Stats.countsCheckin(days[d], partialCounts)) done++;
      return { done: done, total: total };
    },
    last28: function (days, today) {
      var out = [];
      for (var i = 27; i >= 0; i--) {
        var d = addDays(today, -i), day = days[d], st = Stats.dayStatus(day);
        out.push({ date: d, status: st, level: st === 'done' ? 2 : (st === 'partial' ? 1 : (st === 'skipped' ? 3 : 0)), sec: day ? Math.round(Stats.duration(day)) : 0 });
      }
      return out;
    },
    duration: function (day) {
      if (!day) return 0;
      var t = day.timer;
      return t.acc + (t.running ? Math.max(0, (Date.now() - t.startAt) / 1000) : 0);
    },
    last7Duration: function (days, today) {
      var out = [];
      for (var i = 6; i >= 0; i--) {
        var d = addDays(today, -i);
        out.push({ date: d, sec: Math.round(Stats.duration(days[d])) });
      }
      return out;
    },
    groupDistribution: function (days, today, span) {
      var map = {};
      for (var i = span - 1; i >= 0; i--) {
        var day = days[addDays(today, -i)];
        if (!day) continue;
        day.items.forEach(function (it) {
          var p = Stats.itemProgress(it);
          if (p.done > 0) map[it.group] = (map[it.group] || 0) + p.done;
        });
      }
      return Object.keys(map).map(function (g) { return { group: g, sets: map[g] }; })
        .sort(function (a, b) { return b.sets - a.sets || (a.group < b.group ? -1 : 1); });
    },
    summary: function (days, today, span, partialCounts) {
      var checkins = 0, sets = 0, sec = 0;
      for (var i = span - 1; i >= 0; i--) {
        var day = days[addDays(today, -i)];
        if (!day) continue;
        if (Stats.countsCheckin(day, partialCounts)) checkins++;
        var p = Stats.dayProgress(day);
        sets += p.done; sec += Stats.duration(day);
      }
      return { checkins: checkins, sets: sets, minutes: Math.round(sec / 60) };
    },
    bodyTrend: function (body, span, today) {
      var from = addDays(today, -(span - 1));
      var pts = body.filter(function (b) { return b.date >= from && b.date <= today; })
        .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      var all = body.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      var latest = all[0] || null, prev = all[1] || null;
      return {
        points: pts, latest: latest, prev: prev,
        delta: (latest && prev) ? Math.round((latest.weight - prev.weight) * 10) / 10 : null
      };
    }
  };

  return {
    KEY: KEY, GROUPS: GROUPS, EQUIPS: EQUIPS, UNITS: UNITS, WEEKDAYS: WEEKDAYS, PRESETS: PRESETS,
    Date: {
      todayStr: todayStr, fmtDate: fmtDate, parseDate: parseDate, addDays: addDays, weekdayKey: weekdayKey,
      weekdayCN: weekdayCN, diffDays: diffDays, monthDay: monthDay, weekStart: weekStart, isDateStr: isDateStr
    },
    adapters: { Local: LocalAdapter, Wx: WxAdapter, Memory: MemoryAdapter },
    normalize: normalize, seed: seed,
    DB: DB, Stats: Stats
  };
})();
/* ===== LOGIC-END ===== */