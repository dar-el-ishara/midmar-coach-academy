/* MIDMAR COACH ACADEMY — core: data loading, helpers, hash router. */
(function (global) {
  'use strict';

  var A = global.App = global.App || {};
  A.views = A.views || {};
  A.data = {};
  A.idx = {};

  /* ---------------- helpers ---------------- */
  function esc(s) { return MD.esc(s == null ? '' : String(s)); }
  A.esc = esc;

  A.go = function (hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  };

  A.fmt = function (n) {
    try { return new Intl.NumberFormat('ar-EG').format(n); } catch (e) { return String(n); }
  };

  A.chip = function (text, kind) {
    return '<span class="chip' + (kind ? ' ' + kind : '') + '">' + esc(text) + '</span>';
  };

  A.toast = function (msg) {
    var t = document.getElementById('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(A._toast);
    A._toast = setTimeout(function () { t.hidden = true; }, 2200);
  };

  A.pct = function (a, b) { return b ? Math.round((a / b) * 100) : 0; };

  A.doneCount = function () {
    var st = Store.get();
    return Object.keys(st.lessons).filter(function (k) { return st.lessons[k] && st.lessons[k].done; }).length;
  };

  A.lessonDone = function (id) {
    var l = Store.get().lessons[id];
    return !!(l && l.done);
  };

  A.setDone = function (id, on) {
    var st = Store.get();
    if (on) st.lessons[id] = { done: true, at: new Date().toISOString() };
    else delete st.lessons[id];
    Store.save();
  };

  /* ---------------- data ---------------- */
  var FILES = ['meta', 'curriculum', 'lessons', 'lesson-index', 'competencies', 'tasks', 'measurements', 'entry', 'coverage'];

  A.load = function () {
    return Promise.all(FILES.map(function (f) {
      return fetch('data/' + f + '.json', { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error(f + ': ' + r.status); return r.json(); })
        .then(function (j) { A.data[f] = j; });
    })).then(buildIndexes);
  };

  function buildIndexes() {
    var d = A.data;
    A.idx.stage = {};
    d.curriculum.stages.forEach(function (s) { A.idx.stage[s.num] = s; });

    A.idx.unit = {};
    A.idx.unitList = [];
    d.curriculum.stages.forEach(function (s) {
      s.units.forEach(function (u) {
        var uid = 'S' + s.num + '-' + u.code;
        u.uid = uid; u.stageNum = s.num;
        A.idx.unit[uid] = u;
        A.idx.unitList.push(u);
      });
    });

    A.idx.lesson = {};       // map code -> lesson entry in curriculum
    d.curriculum.stages.forEach(function (s) {
      s.units.forEach(function (u) {
        u.lessons.forEach(function (l) {
          l.unitUid = u.uid; l.stageNum = s.num;
          A.idx.lesson[l.code] = l;
        });
      });
    });

    A.idx.text = d.lessons.lessons;                       // lessonId -> full lesson
    A.idx.index = d['lesson-index'].lessons;              // array
    A.idx.comp = {};
    d.competencies.competencies.forEach(function (c) { A.idx.comp[c.n] = c; });
    A.idx.task = {};
    d.tasks.tasks.forEach(function (t) { A.idx.task[t.id] = t; });
    A.idx.entry = {};
    (d.entry.lessons || []).forEach(function (e) { A.idx.entry[e.id] = e; });
    A.idx.cov = {};
    (d.coverage.rows || []).forEach(function (r) { A.idx.cov[r.n] = r; });
    A.idx.meas = {};
    d.measurements.measurements.forEach(function (m) { A.idx.meas[m.n] = m; });

    // text lesson id by map code
    A.idx.byCode = {};
    Object.keys(A.idx.text).forEach(function (id) {
      var L = A.idx.text[id];
      if (L.mapCode) A.idx.byCode[L.mapCode] = id;
    });
  }

  /* ---------------- navigation helpers ---------------- */
  A.nextLesson = function (id) {
    var e = A.idx.entry[id];
    if (e) {
      var list = A.data.entry.lessons;
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === id && list[i + 1]) return { id: list[i + 1].id, title: list[i + 1].title };
      }
      return null;
    }
    var L = A.idx.text[id];
    if (L && L.mapCode) {
      var m = A.idx.lesson[L.mapCode];
      var u = m && A.idx.unit[m.unitUid];
      if (!u) return null;
      for (var k = 0; k < u.lessons.length; k++) {
        if (u.lessons[k].code === L.mapCode) {
          var nx = u.lessons[k + 1];
          return nx && nx.lessonId ? { id: nx.lessonId, title: nx.title } : null;
        }
      }
    }
    return null;
  };

  /* ---------------- router ---------------- */
  function parseHash() {
    var h = (location.hash || '#/').replace(/^#/, '');
    var qs = '';
    var qi = h.indexOf('?');
    if (qi >= 0) { qs = h.slice(qi + 1); h = h.slice(0, qi); }
    var parts = h.split('/').filter(Boolean).map(decodeURIComponent);
    var params = {};
    qs.split('&').filter(Boolean).forEach(function (kv) {
      var p = kv.split('=');
      params[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' '));
    });
    return { parts: parts, params: params };
  }

  function render() {
    var r = parseHash();
    var route = r.parts[0] || 'home';
    var view = A.views[route] || A.views.home;
    var viewEl = document.getElementById('view');
    var out;
    try {
      out = view(r.parts.slice(1), r.params);
    } catch (e) {
      console.error(e);
      out = '<div class="card card-pad"><h2>حصل خطأ في الصفحة</h2><p class="small muted">' +
        esc(e.message) + '</p><a class="btn" href="#/">رجوع للرئيسية</a></div>';
    }
    viewEl.innerHTML = out;
    viewEl.scrollTop = 0;
    window.scrollTo(0, 0);

    // active tab
    var map = { home: 'home', curriculum: 'curriculum', stage: 'curriculum', unit: 'curriculum',
      lesson: 'curriculum', plan: 'curriculum', entry: 'curriculum', lessons: 'curriculum', tasks: 'tasks', task: 'tasks',
      competencies: 'competencies', competency: 'competencies', measure: 'competencies',
      progress: 'progress', quiz: 'curriculum' };
    var active = map[route] || '';
    Array.prototype.forEach.call(document.querySelectorAll('.tabbar a'), function (a) {
      a.classList.toggle('active', a.getAttribute('data-tab') === active);
    });

    // remember where the reader was
    var st = Store.get();
    if (route !== 'home') {
      st.last = { route: location.hash, title: document.title, at: new Date().toISOString() };
      Store.save();
    }

    var hooks = { tasks: A.afterTasks, competencies: A.afterCompetencies,
      measure: A.afterMeasure, progress: A.afterProgress, search: A.afterSearch,
      lessons: A.afterLessons };
    if (route === 'lesson') A.afterRender = function () { A.afterLesson(viewEl, r.params); };
    else if (route === 'quiz') A.afterRender = function () { A.afterQuiz(viewEl, r.parts.slice(1)); };
    else if (hooks[route]) A.afterRender = function () { hooks[route](viewEl, r.parts.slice(1), r.params); };

    if (A.afterRender) { try { A.afterRender(r); } catch (e) { console.error(e); } }
    A.afterRender = null;
  }
  A.render = render;

  /* ---------------- boot ---------------- */
  function boot() {
    A.load().then(function () {
      document.getElementById('app-loading').hidden = true;
      document.getElementById('app-loading').style.display = 'none';
      document.getElementById('topbar').hidden = false;
      document.getElementById('tabbar').hidden = false;
      document.getElementById('view').hidden = false;
      render();
      window.addEventListener('hashchange', render);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('sw', e); });
      }
    }).catch(function (e) {
      console.error(e);
      document.getElementById('app-loading').innerHTML =
        '<div class="card card-pad" style="max-width:360px;text-align:center">' +
        '<h2 style="font-size:16px;margin-bottom:8px">الملفات مفيش تحميل</h2>' +
        '<p class="small muted">التطبيق محتاج أول فتح وهو متصل بالإنترنت عشان ينزّل المنهج.</p>' +
        '<p class="tiny muted">' + esc(e.message) + '</p></div>';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
