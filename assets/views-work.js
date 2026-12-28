/* Views: field tasks, competency map, measurement log, progress/backup, search. */
window.App = window.App || {};
window.App.views = window.App.views || {};
(function (A) {
  'use strict';
  function esc(s) { return MD.esc(s == null ? '' : String(s)); }

  /* -------------------------------- tasks -------------------------------- */
  A.views.tasks = function (parts, params) {
    var m = A.data.meta.counts;
    var stages = A.data.curriculum.stages.map(function (s) {
      return '<button class="chip" data-stage="' + s.num + '">مرحلة ' + A.fmt(s.num) + '</button>';
    }).join('');
    var rows = A.data.tasks.tasks.map(function (t) {
      var comps = (t.comps || []).slice(0, 4).map(function (c) {
        return '<span class="chip ghost">ك' + A.fmt(c) + '</span>';
      }).join(' ');
      return '<a class="item" data-stage="' + (t.stage == null ? '' : t.stage) + '" data-text="' +
        esc((t.id + ' ' + t.title + ' ' + (t.comps || []).join(' ')).toLowerCase()) + '" href="#/task/' + esc(t.id) + '">' +
        '<div class="idx">' + esc(t.id) + '</div><div class="body"><h3>' + esc(t.title) + '</h3>' +
        '<div class="sub"><span>مرحلة ' + A.fmt(t.stage == null ? '—' : t.stage) + '</span>' + comps + '</div>' +
        '</div></a>';
    }).join('');

    return '<h1 style="font-size:18px;margin-bottom:4px">المهام الميدانية</h1>' +
      '<p class="small muted">' + A.fmt(m.tasks) + ' مهمة. كل مهمة مربوطة بكفاءات ومخرج ومعيار نجاح.</p>' +
      '<div class="searchbar" style="margin-top:12px"><span class="mag">⌕</span>' +
      '<input type="search" id="task-q" placeholder="دوّر برقم المهمة أو كلمة" autocomplete="off"></div>' +
      '<div class="pill-row"><button class="chip brand" data-stage="all">الكل</button>' + stages + '</div>' +
      '<div class="list" id="task-list">' + rows + '</div>' +
      '<div class="empty" id="task-empty" hidden>مفيش نتائج</div>';
  };

  A.afterTasks = function (root) {
    var q = root.querySelector('#task-q');
    var list = root.querySelector('#task-list');
    var items = Array.prototype.slice.call(list.querySelectorAll('.item'));
    var empty = root.querySelector('#task-empty');
    var stage = 'all';
    var text = '';

    function apply() {
      var shown = 0;
      items.forEach(function (it) {
        var okStage = stage === 'all' || it.getAttribute('data-stage') === String(stage);
        var okText = !text || it.getAttribute('data-text').indexOf(text) >= 0;
        var vis = okStage && okText;
        it.style.display = vis ? '' : 'none';
        if (vis) shown++;
      });
      empty.hidden = shown > 0;
    }

    q.addEventListener('input', function () { text = q.value.trim().toLowerCase(); apply(); });
    root.querySelectorAll('[data-stage]').forEach(function (b) {
      if (b.tagName !== 'BUTTON') return;
      b.addEventListener('click', function () {
        stage = b.getAttribute('data-stage');
        root.querySelectorAll('button[data-stage]').forEach(function (x) {
          x.classList.toggle('brand', x === b);
        });
        apply();
      });
    });
  };

  A.views.task = function (parts) {
    var t = A.idx.task[parts[0]];
    if (!t) return '<div class="empty">المهمة مش موجودة</div>';
    var comps = (t.comps || []).map(function (n) {
      var c = A.idx.comp[n];
      return '<a class="chip brand" href="#/competency/' + n + '">كفاءة ' + A.fmt(n) + (c ? ' · ' + esc(c.text.slice(0, 34)) : '') + '</a>';
    }).join(' ');

    var base = [
      ['الناتج المطلوب', t.output],
      ['معيار التقييم', t.criteria],
      ['إزاي يُقاس', t.measure],
      ['متى يُعد ناجحًا', t.threshold],
      ['الوحدات المرتبطة', t.units],
      ['الخيط', t.thread],
      ['الطبقة', t.layer],
      ['حالة الربط', t.linkStatus],
      ['ملاحظة', t.note]
    ].filter(function (r) { return r[1]; });

    var rows = base.map(function (r) {
      return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>';
    }).join('');

    var details = (t.details || []).map(function (d) {
      return '<div style="padding:9px 0;border-bottom:1px dashed var(--line)">' +
        '<div class="tiny muted" style="font-weight:700">' + esc(d.label) + '</div>' +
        '<div class="small">' + esc(d.value) + '</div></div>';
    }).join('');

    return '<div class="row" style="gap:8px;margin-bottom:6px"><a class="chip" href="#/tasks">← المهام</a></div>' +
      '<div class="lesson-head">' +
        '<div class="row wrap" style="gap:6px;margin-bottom:8px">' + A.chip(t.id, 'brand') +
          (t.stage != null ? A.chip('مرحلة ' + A.fmt(t.stage), 'ghost') : '') + '</div>' +
        '<h1>' + esc(t.title) + '</h1>' +
        '<div class="row wrap" style="gap:6px;margin-top:10px">' + comps + '</div>' +
        '<table class="meta-table" style="margin-top:12px">' + rows + '</table>' +
      '</div>' +
      (details ? '<div class="card card-pad" style="margin-top:12px"><h2 style="font-size:14px;margin-bottom:4px">التنفيذ</h2>' + details + '</div>' : '');
  };

  /* ----------------------------- competencies ----------------------------- */
  A.views.competencies = function () {
    var m = A.data.meta.counts;
    var rows = A.data.competencies.competencies.map(function (c) {
      return '<a class="item" data-has="' + (c.hasLessonText ? '1' : '0') + '" data-text="' +
        esc((c.n + ' ' + c.text + ' ' + c.domain).toLowerCase()) + '" href="#/competency/' + c.n + '">' +
        '<div class="idx">' + A.fmt(c.n) + '</div><div class="body">' +
        '<h3>' + esc(c.text) + '</h3>' +
        '<div class="sub"><span>' + esc(c.domain) + '</span><span>' + esc(c.level) + '</span>' +
        (c.hasLessonText ? '<span class="chip brand">درس بنص</span>' : '<span class="chip">بلا نص</span>') +
        (c.taskIds && c.taskIds.length ? '<span class="chip ghost">' + esc(c.taskIds[0]) + '</span>' : '') +
        '</div></div></a>';
    }).join('');

    return '<h1 style="font-size:18px;margin-bottom:4px">خريطة الكفاءات</h1>' +
      '<p class="small muted">' + A.fmt(m.competencies) + ' كفاءة · ' + A.fmt(m.competenciesWithLessonText) +
      ' عندها درس بنص · ' + A.fmt(m.competenciesWithoutLessonText) + ' بلا نص مربوط.</p>' +
      '<div class="searchbar" style="margin-top:12px"><span class="mag">⌕</span>' +
      '<input type="search" id="comp-q" placeholder="دوّر بكلمة أو رقم" autocomplete="off"></div>' +
      '<div class="pill-row">' +
        '<button class="chip brand" data-has="all">الكل</button>' +
        '<button class="chip" data-has="1">عندها درس بنص</button>' +
        '<button class="chip" data-has="0">بلا نص</button>' +
      '</div>' +
      '<div class="list" id="comp-list">' + rows + '</div>';
  };

  A.afterCompetencies = function (root) {
    var q = root.querySelector('#comp-q');
    var items = Array.prototype.slice.call(root.querySelectorAll('#comp-list .item'));
    var has = 'all', text = '';
    function apply() {
      items.forEach(function (it) {
        var okH = has === 'all' || it.getAttribute('data-has') === has;
        var okT = !text || it.getAttribute('data-text').indexOf(text) >= 0;
        it.style.display = (okH && okT) ? '' : 'none';
      });
    }
    q.addEventListener('input', function () { text = q.value.trim().toLowerCase(); apply(); });
    root.querySelectorAll('button[data-has]').forEach(function (b) {
      b.addEventListener('click', function () {
        has = b.getAttribute('data-has');
        root.querySelectorAll('button[data-has]').forEach(function (x) { x.classList.toggle('brand', x === b); });
        apply();
      });
    });
  };

  A.views.competency = function (parts) {
    var c = A.idx.comp[Number(parts[0])];
    if (!c) return '<div class="empty">الكفاءة مش موجودة</div>';
    var meas = A.idx.meas[c.n];
    var lessons = (c.writtenLessons || []).map(function (id) {
      var L = A.idx.text[id];
      return '<a class="item" href="#/lesson/' + esc(id) + '"><div class="idx">▤</div><div class="body">' +
        '<h3>' + esc(L ? L.title : id) + '</h3><div class="sub"><span>' + esc(id) + '</span>' +
        (L && !L.inMap ? '<span class="chip gold">خارج الخريطة</span>' : '') + '</div></div></a>';
    }).join('');
    var tasks = (c.task || '').split('·').map(function (x) { return x.trim(); }).filter(function (x) { return A.idx.task[x]; })
      .map(function (x) { return '<a class="chip brand" href="#/task/' + esc(x) + '">' + esc(x) + '</a>'; }).join(' ');

    var rows = [
      ['المجال', c.domain], ['المستوى', c.level], ['تصنيف الدليل', c.evidenceClass],
      ['عدد الدروس في الخريطة', c.lessonCount ? String(c.lessonCount) : ''],
      ['المراحل', c.stages], ['المتطلبات السابقة', c.prereqText],
      ['طريقة القياس', c.measure], ['متى يُعد ناجحًا', c.success],
      ['معيار الأداء قبل الانتقال', c.performanceGate],
      ['حالة السند', c.evidenceStatus], ['درجة الدليل', c.evidenceGrade],
      ['السند', c.evidenceSource], ['تغطية ورقية كاملة؟ (درس + مهمة + قياس)', c.coverage], ['ناقص إيه', c.missing],
      ['تعديل ٢٨/١٢', c.amendment], ['مبرر التعديل', c.amendmentWhy]
    ].filter(function (r) { return r[1] && r[1] !== '—'; }).map(function (r) {
      return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>';
    }).join('');

    return '<div class="row" style="gap:8px;margin-bottom:6px"><a class="chip" href="#/competencies">← الكفاءات</a></div>' +
      '<div class="lesson-head">' +
        '<div class="row wrap" style="gap:6px;margin-bottom:8px">' + A.chip('كفاءة ' + A.fmt(c.n), 'brand') +
          (c.hasLessonText ? A.chip('درس بنص', 'brand') : A.chip('بلا نص مربوط')) +
          (c.hasTask ? A.chip('مهمة') : A.chip('بلا مهمة', 'danger')) +
          (c.hasMeasurement ? A.chip('قياس') : A.chip('بلا قياس', 'danger')) + '</div>' +
        '<h1>' + esc(c.text) + '</h1>' +
        '<div class="row wrap" style="gap:6px;margin-top:10px">' + tasks + '</div>' +
        '<table class="meta-table" style="margin-top:12px">' + rows + '</table>' +
        '<p class="tiny" style="margin:10px 0 0;background:#fffdf7;border:1px solid #f0dfb6;border-radius:10px;padding:8px 10px">' +
          '<b>«تغطية ورقية»</b> معناها إن الدرس والمهمة والقياس موجودين على الورق — مش إن حد اكتسب الكفاءة. ' +
          'القياس على متعلم حقيقي لحد دلوقتي: <b>٠</b>.</p>' +
      '</div>' +
      (meas ? '<div class="card card-pad" style="margin-top:12px"><h2 style="font-size:14px;margin-bottom:6px">القياس</h2>' +
        '<p class="small" style="margin:0 0 6px"><b>المؤشر:</b> ' + esc(meas.indicator) + '</p>' +
        '<p class="small" style="margin:0 0 6px"><b>العتبة:</b> ' + esc(meas.threshold) + '</p>' +
        '<p class="small" style="margin:0 0 6px"><b>إزاي تتحقق:</b> ' + esc(meas.howToVerify) + '</p>' +
        '<p class="tiny muted" style="margin:0"><b>سند العتبة:</b> ' + esc(meas.evidence) + '</p>' +
        '<a class="btn sm" style="margin-top:10px" href="#/measure">سجّل قياس</a></div>' : '') +
      (lessons ? '<div class="section-title"><h2>الدروس المكتوبة</h2></div><div class="list">' + lessons + '</div>' : '') +
      '<p class="tiny muted" style="margin-top:14px">الأكواد في خريطة الـ٣٣٥: ' +
      esc((c.lessonCodes || []).join(' · ') || '—') + '</p>';
  };

  /* ------------------------------ measurement ------------------------------ */
  A.views.measure = function () {
    var m = A.data.meta.counts;
    var st = Store.get();
    var rows = A.data.measurements.measurements.map(function (x) {
      var rec = st.measurements.filter(function (r) { return r.comp === x.n; });
      return '<a class="item" href="#/competency/' + x.n + '">' +
        '<div class="idx">' + A.fmt(x.n) + '</div><div class="body">' +
        '<h3>' + esc(x.text) + '</h3>' +
        '<div class="sub"><span>' + esc(x.indicator) + '</span><span class="chip gold">' + esc(x.threshold) + '</span>' +
        (rec.length ? '<span class="chip brand">' + A.fmt(rec.length) + ' قياس مسجّل</span>' : '') +
        '</div></div></a>';
    }).join('');

    var opts = A.data.measurements.measurements.map(function (x) {
      return '<option value="' + x.n + '">' + A.fmt(x.n) + ' · ' + esc(x.text.slice(0, 48)) + '</option>';
    }).join('');

    var logged = st.measurements.slice().reverse().map(function (r, i) {
      return '<div class="item"><div class="idx">' + A.fmt(r.comp) + '</div><div class="body">' +
        '<h3>' + esc(r.learner || 'بدون اسم') + '</h3>' +
        '<div class="sub"><span>' + esc(r.date || '') + '</span>' +
        '<span class="chip ' + (r.achieved ? 'brand' : 'danger') + '">' + (r.achieved ? 'حقّق العتبة' : 'لم يحقق') + '</span>' +
        (r.note ? '<span>' + esc(r.note) + '</span>' : '') + '</div></div>' +
        '<button class="btn sm ghost" data-del="' + (st.measurements.length - 1 - i) + '">حذف</button></div>';
    }).join('');

    return '<h1 style="font-size:18px;margin-bottom:4px">القياس</h1>' +
      '<p class="small muted">' + A.fmt(m.measurements) + ' كفاءة ليها مؤشر وعتبة على الورق · ' +
      A.fmt(st.measurements.length) + ' قياس مسجّل على متعلم حقيقي.</p>' +
      '<div class="card card-pad" style="margin-top:12px">' +
        '<h2 style="font-size:14px;margin-bottom:10px">سجّل قياس</h2>' +
        '<label class="field"><span>الكفاءة</span><select id="m-comp">' + opts + '</select></label>' +
        '<div class="grid-2">' +
          '<label class="field"><span>اسم المتعلم</span><input type="text" id="m-learner" placeholder="مثال: يوسف"></label>' +
          '<label class="field"><span>التاريخ</span><input type="date" id="m-date"></label>' +
        '</div>' +
        '<label class="field"><span>النتيجة</span><select id="m-achieved">' +
          '<option value="1">حقّق العتبة</option><option value="0">لم يحقق</option></select></label>' +
        '<label class="field"><span>ملاحظة (اختياري)</span><textarea id="m-note" placeholder="إيه اللي شفته بالظبط"></textarea></label>' +
        '<button class="btn primary block" id="m-save">احفظ القياس</button>' +
      '</div>' +
      (logged ? '<div class="section-title"><h2>القياسات المسجّلة</h2></div><div class="list">' + logged + '</div>' : '') +
      '<div class="section-title"><h2>الـ٤٩ مؤشر وعتبة</h2></div>' +
      '<div class="list">' + rows + '</div>';
  };

  A.afterMeasure = function (root) {
    var d = root.querySelector('#m-date');
    if (d && !d.value) d.value = new Date().toISOString().slice(0, 10);
    var save = root.querySelector('#m-save');
    if (save) save.addEventListener('click', function () {
      var st = Store.get();
      st.measurements.push({
        comp: Number(root.querySelector('#m-comp').value),
        learner: root.querySelector('#m-learner').value.trim(),
        date: root.querySelector('#m-date').value,
        achieved: root.querySelector('#m-achieved').value === '1',
        note: root.querySelector('#m-note').value.trim()
      });
      Store.save();
      A.toast('اتسجّل القياس');
      A.render();
    });
    root.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var st = Store.get();
        st.measurements.splice(Number(b.getAttribute('data-del')), 1);
        Store.save();
        A.render();
      });
    });
  };

  /* -------------------------------- progress -------------------------------- */
  A.views.progress = function () {
    var st = Store.get();
    var m = A.data.meta.counts;
    var done = A.doneCount();
    var quizDone = Object.keys(st.quiz).length;
    var quizScore = Object.keys(st.quiz).reduce(function (a, k) { return a + st.quiz[k].correct; }, 0);
    var quizTotal = Object.keys(st.quiz).reduce(function (a, k) { return a + st.quiz[k].total; }, 0);

    var doneList = Object.keys(st.lessons).filter(function (k) { return st.lessons[k].done; }).map(function (k) {
      var L = A.idx.text[k];
      return '<a class="item" href="#/lesson/' + esc(k) + '"><div class="idx">✓</div><div class="body">' +
        '<h3>' + esc(L ? L.title : k) + '</h3><div class="sub"><span>' + esc(k) + '</span></div></div></a>';
    }).join('');

    var quizList = Object.keys(st.quiz).map(function (k) {
      var L = A.idx.text[k];
      return '<a class="item" href="#/quiz/' + esc(k) + '"><div class="idx">؟</div><div class="body">' +
        '<h3>' + esc(L ? L.title : k) + '</h3><div class="sub"><span>' + A.fmt(st.quiz[k].correct) + '/' +
        A.fmt(st.quiz[k].total) + '</span></div></div></a>';
    }).join('');

    return '<h1 style="font-size:18px;margin-bottom:10px">تقدمي</h1>' +
      '<div class="stat-grid">' +
        '<div class="stat"><b>' + A.fmt(done) + '/' + A.fmt(m.lessonsWithText) + '</b><span>درس مقروء</span></div>' +
        '<div class="stat"><b>' + A.fmt(quizDone) + '</b><span>اختبار</span></div>' +
        '<div class="stat"><b>' + (quizTotal ? A.fmt(Math.round(quizScore / quizTotal * 100)) + '%' : '—') + '</b><span>متوسط الإجابات</span></div>' +
        '<div class="stat"><b>' + A.fmt(st.measurements.length) + '</b><span>قياس مسجّل</span></div>' +
      '</div>' +
      '<div class="card card-pad" style="margin-top:14px">' +
        '<h2 style="font-size:14px;margin-bottom:6px">النسخ الاحتياطي</h2>' +
        '<p class="tiny muted">تقدمك كله على الجهاز ده بس. صدّره كملف تحتفظ به، واستورده على أي جهاز تاني.</p>' +
        '<div class="row wrap" style="gap:8px;margin-top:10px">' +
          '<button class="btn primary sm" id="exp">صدّر نسخة</button>' +
          '<label class="btn sm" style="cursor:pointer">استورد نسخة<input type="file" id="imp" accept="application/json" hidden></label>' +
          '<button class="btn danger sm" id="reset">امسح التقدم</button>' +
        '</div>' +
        '<p class="tiny muted" id="imp-note" style="margin:8px 0 0"></p>' +
      '</div>' +
      (doneList ? '<div class="section-title"><h2>الدروس اللي خلصتها</h2></div><div class="list">' + doneList + '</div>' : '') +
      (quizList ? '<div class="section-title"><h2>نتايج الاختبارات</h2></div><div class="list">' + quizList + '</div>' : '');
  };

  A.afterProgress = function (root) {
    var exp = root.querySelector('#exp');
    if (exp) exp.addEventListener('click', function () {
      var data = Store.exportState();
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'midmar-ca-progress-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      A.toast('اتصدّرت النسخة');
    });
    var imp = root.querySelector('#imp');
    if (imp) imp.addEventListener('change', function () {
      var f = imp.files && imp.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        try {
          Store.importState(JSON.parse(fr.result));
          A.toast('اتستوردت النسخة');
          A.render();
        } catch (e) {
          var n = root.querySelector('#imp-note');
          if (n) n.textContent = 'الملف مش صالح: ' + e.message;
        }
      };
      fr.readAsText(f);
    });
    var reset = root.querySelector('#reset');
    if (reset) reset.addEventListener('click', function () {
      if (confirm('هتمسح كل التقدم على الجهاز ده. متأكد؟')) {
        Store.reset();
        A.toast('اتمسح التقدم');
        A.render();
      }
    });
  };

  /* -------------------------------- search -------------------------------- */
  A.views.search = function (parts, params) {
    return '<h1 style="font-size:18px;margin-bottom:10px">بحث</h1>' +
      '<div class="searchbar"><span class="mag">⌕</span>' +
      '<input type="search" id="gq" placeholder="كلمة في الدروس أو المهام أو الكفاءات" value="' +
      esc(params.q || '') + '" autocomplete="off"></div>' +
      '<div id="gres"></div>';
  };

  A.afterSearch = function (root) {
    var input = root.querySelector('#gq');
    var out = root.querySelector('#gres');
    var timer = null;

    function search(q) {
      q = q.trim();
      if (q.length < 2) { out.innerHTML = '<p class="empty">اكتب حرفين على الأقل</p>'; return; }
      var needle = q.toLowerCase();
      var res = [];

      A.idx.index.forEach(function (L) {
        if (L.title.toLowerCase().indexOf(needle) >= 0) {
          res.push({ kind: 'درس', title: L.title, sub: L.id, href: '#/lesson/' + L.id, rank: 3 });
        }
      });
      A.data.tasks.tasks.forEach(function (t) {
        if ((t.title + ' ' + (t.output || '')).toLowerCase().indexOf(needle) >= 0) {
          res.push({ kind: 'مهمة', title: t.title, sub: t.id, href: '#/task/' + t.id, rank: 2 });
        }
      });
      A.data.competencies.competencies.forEach(function (c) {
        if ((c.text + ' ' + c.domain).toLowerCase().indexOf(needle) >= 0) {
          res.push({ kind: 'كفاءة', title: c.text, sub: 'ك' + c.n, href: '#/competency/' + c.n, rank: 2 });
        }
      });
      Object.keys(A.idx.text).forEach(function (id) {
        var L = A.idx.text[id];
        if (L.title.toLowerCase().indexOf(needle) >= 0) return; // already listed
        for (var i = 0; i < L.sections.length; i++) {
          var s = L.sections[i];
          var pos = s.md.toLowerCase().indexOf(needle);
          if (pos >= 0) {
            var start = Math.max(0, pos - 60);
            res.push({
              kind: 'داخل درس', title: L.title, sub: s.title,
              snippet: (start > 0 ? '…' : '') + s.md.slice(start, pos + 90).replace(/\s+/g, ' ') + '…',
              href: '#/lesson/' + id, rank: 1
            });
            break;
          }
        }
      });

      res.sort(function (a, b) { return b.rank - a.rank; });
      res = res.slice(0, 40);
      if (!res.length) { out.innerHTML = '<p class="empty">مفيش نتائج لـ«' + esc(q) + '»</p>'; return; }
      out.innerHTML = '<p class="tiny muted">' + A.fmt(res.length) + ' نتيجة</p><div class="list">' +
        res.map(function (r) {
          return '<a class="item" href="' + r.href + '"><div class="idx">' + esc(r.kind.slice(0, 2)) + '</div>' +
            '<div class="body"><h3>' + esc(r.title) + '</h3><div class="sub"><span>' + esc(r.kind) + '</span>' +
            '<span>' + esc(r.sub) + '</span></div>' +
            (r.snippet ? '<div class="tiny muted" style="margin-top:4px">' + esc(r.snippet) + '</div>' : '') +
            '</div></a>';
        }).join('') + '</div>';
    }

    input.addEventListener('input', function () {
      clearTimeout(timer);
      var v = input.value;
      timer = setTimeout(function () { search(v); }, 160);
    });
    if (input.value) search(input.value);
    else out.innerHTML = '<p class="empty">دوّر في ' + A.fmt(A.data.meta.counts.lessonsWithText) + ' درس و' +
      A.fmt(A.data.meta.counts.tasks) + ' مهمة و' + A.fmt(A.data.meta.counts.competencies) + ' كفاءة</p>';
  };
})(window.App);
