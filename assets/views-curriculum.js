/* Views: home, curriculum tree, lesson placeholders, about. */
window.App = window.App || {};
window.App.views = window.App.views || {};
(function (A) {
  'use strict';
  function esc(s) { return MD.esc(s == null ? '' : String(s)); }

  function ring(pct, size) {
    var r = 26, c = 2 * Math.PI * r;
    var off = c * (1 - Math.min(1, pct / 100));
    return '<svg class="ring" viewBox="0 0 64 64" width="' + (size || 64) + '" height="' + (size || 64) + '">' +
      '<circle class="bg" cx="32" cy="32" r="' + r + '"></circle>' +
      '<circle class="fg" cx="32" cy="32" r="' + r + '" stroke-dasharray="' + c.toFixed(1) +
      '" stroke-dashoffset="' + off.toFixed(1) + '"></circle></svg>';
  }

  function stageProgress(s) {
    var total = s.lessonCount;
    if (!total) return 0;
    var done = 0;
    s.units.forEach(function (u) {
      u.lessons.forEach(function (l) { if (l.lessonId && A.lessonDone(l.lessonId)) done++; });
    });
    return A.pct(done, total);
  }

  function entryCard() {
    var d = A.data.entry;
    var done = d.lessons.filter(function (e) { return A.lessonDone(e.id); }).length;
    return '<div class="card card-pad" style="margin-top:16px;border-color:#cfe6d8;background:linear-gradient(180deg,#f3faf5,#ffffff)">' +
      '<div class="row wrap" style="gap:6px;margin-bottom:6px">' + A.chip('البداية', 'brand') +
      A.chip('٢٥ درسًا بنص كامل') + '</div>' +
      '<h2 style="font-size:16px;margin-bottom:4px">المرحلة صفر — مدخل اللعبة والسلامة</h2>' +
      '<p class="small muted" style="margin:0 0 12px">من أول «إيه هي كورة القدم» لحد خطة حصة كاملة. ده الجزء اللي تقدر تقراه وتشتغل عليه النهاردة.</p>' +
      '<div class="row-between"><span class="tiny muted">' + A.fmt(done) + ' / ' + A.fmt(d.count) + ' خلصتهم</span>' +
      '<a class="btn primary sm" href="#/entry">افتح المرحلة صفر</a></div>' +
      '<div class="bar" style="margin-top:10px"><i style="width:' + A.pct(done, d.count) + '%"></i></div></div>';
  }

  function mclBlock() {
    var mcl = A.idx.index.filter(function (x) { return x.id.indexOf('MCL-') === 0; });
    if (!mcl.length) return '';
    var rows = mcl.map(function (x) {
      return '<a class="item" href="#/lesson/' + esc(x.id) + '"><div class="idx">' + esc(x.id.replace('MCL-', '')) + '</div>' +
        '<div class="body"><h3>' + esc(x.title) + '</h3><div class="sub">' + A.chip(x.id, 'ghost') +
        (x.compNum ? '<span>كفاءة ' + A.fmt(x.compNum) + '</span>' : '') +
        '<span>' + A.fmt(x.qCount) + ' أسئلة</span></div></div></a>';
    }).join('');
    return '<div class="section-title"><h2>دروس كفاءات مضافة</h2><span class="tiny muted">' + A.fmt(mcl.length) + ' دروس</span></div>' +
      '<p class="tiny muted" style="margin:-4px 0 10px">دروس بتفتح كفاءات مش موجودة في خريطة الـ٣٣٥، وعشان كده مش متحطّة جوه مرحلة.</p>' +
      '<div class="list">' + rows + '</div>';
  }

  /* ------------------------------- home ------------------------------- */
  A.views.home = function () {
    var m = A.data.meta.counts;
    var written = m.lessonsWithText;
    var done = A.doneCount();
    var pct = A.pct(done, written);
    var st = Store.get();
    var meas = st.measurements.length;

    var resume = '';
    if (st.last && st.last.route && st.last.route.indexOf('#/lesson/') === 0) {
      var lid = st.last.route.split('/')[2];
      var L = A.idx.text[lid];
      if (L) {
        resume = '<a class="item" href="#/lesson/' + esc(lid) + '">' +
          '<div class="idx">↩</div><div class="body"><h3>كمّل من حيث وقفت</h3>' +
          '<div class="sub">' + esc(L.title) + '</div></div></a>';
      }
    }

    var stages = A.data.curriculum.stages.map(function (s) {
      var p = stageProgress(s);
      return '<a class="item" href="#/stage/' + s.num + '">' +
        '<div class="idx">' + A.fmt(s.num) + '</div>' +
        '<div class="body"><h3>' + esc(s.title) + '</h3>' +
        '<div class="sub"><span>' + A.fmt(s.units.length) + ' وحدة</span><span>' +
        A.fmt(s.lessonCount) + ' درس متاح</span>' +
        (s.suspendedCount ? '<span class="chip ghost">' + A.fmt(s.suspendedCount) + ' معزول</span>' : '') +
        '</div><div class="bar" style="margin-top:8px"><i style="width:' + p + '%"></i></div></div>' +
        '<div class="tiny muted nowrap">' + p + '%</div></a>';
    }).join('');

    var firstRun = done === 0 ? '<div class="card card-pad" style="margin-top:14px">' +
      '<h2 style="font-size:15px;margin-bottom:8px">أول مرة تفتح التطبيق؟ تلات خطوات</h2>' +
      '<ol class="small" style="padding-inline-start:18px;margin:0">' +
        '<li>افتح <b>المرحلة صفر</b> واقرا أول درس (قراية ١٥ دقيقة).</li>' +
        '<li>نفّذ المهمة التطبيقية اللي في آخر الدرس، وبعدها اختبر نفسك في ٧ أسئلة.</li>' +
        '<li>علّم الدرس كمقروء — تقدمك بيتحفظ على جهازك لوحده.</li>' +
      '</ol></div>' : '';

    return '' +
      '<section class="hero">' +
        '<div class="row-between" style="align-items:flex-start">' +
          '<div>' +
            '<h1>أهلًا يا محمد</h1>' +
            '<p>منهج إعداد مدرب كرة قدم من الصفر — ٨ مراحل · ٦٩ وحدة.</p>' +
          '</div>' +
          ring(pct) +
        '</div>' +
        '<div class="hero-stats">' +
          '<div><b>' + A.fmt(done) + '/' + A.fmt(written) + '</b><span>درس خلصته</span></div>' +
          '<div><b>' + A.fmt(m.tasks) + '</b><span>مهمة ميدانية</span></div>' +
          '<div><b>' + A.fmt(m.competencies) + '</b><span>كفاءة</span></div>' +
        '</div>' +
      '</section>' +
      firstRun +
      '<div class="stat-grid" style="margin-top:14px">' +
        '<div class="stat"><b>' + A.fmt(m.lessonsVisible) + '</b><span>درس في المنهج المتاح</span></div>' +
        '<div class="stat"><b>' + A.fmt(written) + '</b><span>درس بنص كامل</span></div>' +
        '<div class="stat"><b>' + A.fmt(m.questions) + '</b><span>سؤال تحقق</span></div>' +
        '<div class="stat"><b>' + A.fmt(m.diagrams) + '</b><span>رسمة</span></div>' +
      '</div>' +

      '<div class="card card-pad" style="margin-top:14px;border-color:#f0dfb6;background:#fffdf7">' +
        '<div class="row" style="gap:8px;margin-bottom:4px">' + A.chip('الحالة الحقيقية', 'gold') + '</div>' +
        '<p class="small" style="margin:0">' + A.fmt(meas) + ' قياس مسجّل على متعلم حقيقي · ' +
        'التغطية كلها على الورق · ' + A.fmt(m.lessonsSuspended) + ' درسًا معزولة (محتواها من تطبيق مِضمار القديم وحقوقه غير محسومة) مش ظاهرة في التطبيق.</p>' +
      '</div>' +

      (resume ? '<div class="section-title"><h2>متابعة</h2></div><div class="list">' + resume + '</div>' : '') +

      entryCard() +
      '<div class="section-title"><h2>خريطة المنهج</h2><a href="#/curriculum">الكل</a></div>' +
      '<div class="list">' + stages + '</div>' +

      '<div class="section-title"><h2>روابط سريعة</h2></div>' +
      '<div class="grid-2">' +
        '<a class="item" href="#/tasks"><div class="idx">✓</div><div class="body"><h3>المهام الميدانية</h3><div class="sub">' + A.fmt(m.tasks) + ' مهمة</div></div></a>' +
        '<a class="item" href="#/competencies"><div class="idx">◎</div><div class="body"><h3>خريطة الكفاءات</h3><div class="sub">' + A.fmt(m.competencies) + ' كفاءة</div></div></a>' +
        '<a class="item" href="#/measure"><div class="idx">◔</div><div class="body"><h3>القياس</h3><div class="sub">' + A.fmt(m.measurements) + ' مؤشر وعتبة</div></div></a>' +
        '<a class="item" href="#/quiz"><div class="idx">؟</div><div class="body"><h3>اختبر نفسك</h3><div class="sub">' + A.fmt(m.questions) + ' سؤال</div></div></a>' +
      '</div>' +
      '<a class="btn block" style="margin-top:10px" href="#/lessons">فهرس الدروس ال٣١</a>' +
      '<div class="tiny muted center" style="margin-top:18px">MIDMAR COACH ACADEMY · نسخة ' + esc((A.data.meta.version || '1.0.0')) + '</div>';
  };


  /* --------------------------- entry (phase 0) --------------------------- */
  A.views.entry = function () {
    var d = A.data.entry;
    var groups = {};
    d.lessons.forEach(function (e) {
      var k = e.thread;
      (groups[k] = groups[k] || []).push(e);
    });
    var blocks = d.threads.map(function (t) {
      var list = groups[t.name] || [];
      if (!list.length) return '';
      var rows = list.map(function (e) {
        var done = A.lessonDone(e.id);
        return '<a class="item" href="#/lesson/' + esc(e.id) + '">' +
          '<div class="idx">' + (done ? '✓' : A.fmt(e.n)) + '</div><div class="body">' +
          '<h3>' + esc(e.title) + '</h3>' +
          '<div class="sub">' + A.chip(e.level, 'ghost') + '<span>' + esc(e.id) + '</span></div>' +
          '</div></a>';
      }).join('');
      return '<div class="section-title"><h2>' + esc(t.name) + '</h2><span class="tiny muted">' +
        A.fmt(list.length) + ' دروس</span></div><div class="list">' + rows + '</div>';
    }).join('');

    var done = d.lessons.filter(function (e) { return A.lessonDone(e.id); }).length;
    return '<h1 style="font-size:18px">المرحلة صفر — ابدأ من هنا</h1>' +
      '<p class="small muted">' + A.fmt(d.count) + ' درسًا مدخلًا، كل واحد بنص كامل: ١٣ عنصر + ٧ أسئلة + رسمة. <a href="#/lessons">فهرس كل الدروس</a></p>' +
      '<div class="card card-pad" style="margin-top:10px;background:#f8fbf9">' +
        '<p class="small" style="margin:0"><b>الخيوط الثمانية</b> = المواضيع اللي المنهج كله مبني عليها: القوانين والسلامة · علوم الجسم · علوم اللاعب · علم التدريب · اللعبة · عين المدرب · التخصصات · القيادة. كل درس هنا واقع تحت خيط، والترتيب بيمشي من الأسهل للأصعب.</p>' +
      '</div>' +
      '<div class="card card-pad" style="margin-top:12px"><div class="row-between">' +
        '<b class="small">' + A.fmt(done) + ' من ' + A.fmt(d.count) + ' خلصتهم</b>' +
        '<a class="btn sm primary" href="#/lesson/P0-01">ابدأ من الدرس الأول</a></div>' +
        '<div class="bar" style="margin-top:10px"><i style="width:' + A.pct(done, d.count) + '%"></i></div></div>' +
      blocks;
  };

  /* ---------------------------- curriculum ---------------------------- */
  A.views.curriculum = function () {
    var m = A.data.meta.counts;
    var rows = A.data.curriculum.stages.map(function (s) {
      var p = stageProgress(s);
      return '<a class="item" href="#/stage/' + s.num + '">' +
        '<div class="idx">' + A.fmt(s.num) + '</div><div class="body">' +
        '<h3>' + esc(s.title) + ' ' + (s.warn ? '<span class="chip gold">ترتيب محل خلاف</span>' : '') + '</h3>' +
        '<div class="sub"><span>' + esc(s.level || '') + '</span><span>' + A.fmt(s.units.length) + ' وحدة</span>' +
        '<span>' + A.fmt(s.lessonCount) + ' درس متاح</span>' +
        (s.suspendedCount ? '<span>' + A.fmt(s.suspendedCount) + ' معزول</span>' : '') + '</div>' +
        '<div class="bar" style="margin-top:8px"><i style="width:' + p + '%"></i></div>' +
        '</div><div class="tiny muted nowrap">' + p + '%</div></a>';
    }).join('');

    return '<h1 style="font-size:18px;margin-bottom:4px">المنهج</h1>' +
      '<p class="small muted">' + A.fmt(m.stages) + ' مراحل · ' + A.fmt(m.units) + ' وحدة · ' +
      A.fmt(m.lessonsInMap) + ' درسًا في الخريطة. المتاح للقراءة دلوقتي: ' + A.fmt(m.lessonsVisible) +
      ' درسًا، منهم ' + A.fmt(m.lessonsWithText) + ' بنص كامل.</p>' +
      '<div class="list" style="margin-top:14px">' + rows + '</div>' +
      '<div class="card card-pad" style="margin-top:14px;background:#fffdf7;border-color:#f0dfb6">' +
        '<b class="small">المرحلة ٠ في الخريطة كل دروسها معزولة</b>' +
        '<p class="small" style="margin:6px 0 10px">المحتوى الجاهز بتاعها مكتوب ومختلف عن صفوف الخريطة: ٢٥ درسًا كاملة بنصها في طبقة «المرحلة صفر».</p>' +
        '<a class="btn sm primary" href="#/entry">افتح المرحلة صفر (٢٥ درسًا)</a></div>' +
      mclBlock() +
      '<p class="tiny muted" style="margin-top:16px">الـ' + A.fmt(m.lessonsSuspended) +
      ' درسًا المعزولة مش ظاهرة هنا ولا في أي صفحة: محتواها مصدره تطبيق مِضمار القديم وحقوقه غير محسومة. الأماكن محفوظة في الخريطة، والعنوان والمستوى والمتطلبات بس هما اللي بيتعرضوا.</p>';
  };

  /* ------------------------------- stage ------------------------------- */
  A.views.stage = function (parts) {
    var s = A.idx.stage[Number(parts[0])];
    if (!s) return '<div class="empty">المرحلة مش موجودة</div>';
    var units = s.units.map(function (u) {
      var written = u.lessons.filter(function (l) { return l.lessonId; }).length;
      return '<a class="item" href="#/unit/' + esc(u.uid) + '">' +
        '<div class="idx">' + esc(u.code.replace('U', '')) + '</div><div class="body">' +
        '<h3>' + esc(u.title) + (u.warn ? ' <span class="chip gold">⚠</span>' : '') + '</h3>' +
        '<div class="sub"><span>' + esc(u.domain) + '</span><span>' + esc(u.level) + '</span>' +
        '<span>' + A.fmt(u.lessons.length) + ' درس متاح</span>' +
        (written ? '<span class="chip brand">' + A.fmt(written) + ' بنص</span>' : '') +
        (u.suspendedCount ? '<span class="chip ghost">' + A.fmt(u.suspendedCount) + ' معزول</span>' : '') +
        '</div></div></a>';
    }).join('');

    return '<div class="row" style="gap:8px;margin-bottom:6px"><a class="chip" href="#/curriculum">← المنهج</a></div>' +
      '<h1 style="font-size:18px">المرحلة ' + A.fmt(s.num) + ' · ' + esc(s.title) + '</h1>' +
      '<p class="small muted">' + esc(s.level || '') + (s.weeks ? ' · ' + A.fmt(s.weeks) + ' أسبوع' : '') +
      ' · المتطلب: ' + esc(s.prereq || '—') + '</p>' +
      (s.exitProof ? '<div class="card card-pad" style="margin:12px 0"><div class="tiny muted">إثبات الخروج من المرحلة</div><p class="small" style="margin:4px 0 0">' + esc(s.exitProof) + '</p></div>' : '') +
      '<div class="list" style="margin-top:12px">' + units + '</div>';
  };

  /* -------------------------------- unit -------------------------------- */
  A.views.unit = function (parts) {
    var u = A.idx.unit[parts[0]];
    if (!u) return '<div class="empty">الوحدة مش موجودة</div>';
    var rows = u.lessons.map(function (l, i) {
      var has = !!l.lessonId;
      var href = has ? '#/lesson/' + esc(l.lessonId) : '#/plan/' + esc(l.code);
      var done = has && A.lessonDone(l.lessonId);
      return '<a class="item' + (has ? '' : ' locked') + '" href="' + href + '">' +
        '<div class="idx">' + (done ? '✓' : A.fmt(i + 1)) + '</div><div class="body">' +
        '<h3>' + esc(l.title) + '</h3>' +
        '<div class="sub">' + (has ? '<span class="chip brand">نص كامل</span>' : '<span class="chip">قيد الإعداد</span>') +
        (l.compNum ? '<span>كفاءة ' + A.fmt(l.compNum) + '</span>' : '') +
        '</div></div><div class="tiny muted">›</div></a>';
    }).join('');

    return '<div class="row" style="gap:8px;margin-bottom:6px"><a class="chip" href="#/stage/' + u.stageNum + '">← المرحلة</a></div>' +
      '<h1 style="font-size:18px">' + esc(u.code) + ' · ' + esc(u.title) + '</h1>' +
      '<p class="small muted">' + esc(u.domain) + ' · ' + esc(u.level) + ' · ' + A.fmt(u.lessons.length) + ' درس متاح</p>' +
      (u.suspendedCount ? '<p class="tiny muted">' + A.fmt(u.suspendedCount) + ' درسًا في الوحدة دي معزولة (حقوق غير محسومة) ومش ظاهرة.</p>' : '') +
      (u.lessons.length ? '' : '<div class="card card-pad" style="margin-top:12px"><b class="small">مفيش درس متاح في الوحدة دي</b>' +
        '<p class="small muted" style="margin:6px 0 10px">كل صفوفها معزولة لحد ما تتحدد الحقوق. اللي تقدر تقراه دلوقتي هو المرحلة صفر.</p>' +
        '<a class="btn sm primary" href="#/entry">المرحلة صفر</a></div>') +
      '<div class="list" style="margin-top:12px">' + rows + '</div>';
  };

  /* ------------------------- placeholder lesson ------------------------- */
  A.views.plan = function (parts) {
    var code = parts[0];
    var l = A.idx.lesson[code];
    if (!l) return '<div class="empty">الدرس مش موجود</div>';
    var c = l.compNum ? A.idx.comp[l.compNum] : null;
    return '<div class="row" style="gap:8px;margin-bottom:6px"><a class="chip" href="#/unit/' + esc(l.unitUid) + '">← الوحدة</a></div>' +
      '<div class="card card-pad">' +
        '<div class="row wrap" style="gap:6px;margin-bottom:8px">' + A.chip('مكان محفوظ في المنهج') +
        A.chip(l.level, 'ghost') + A.chip(l.domain, 'ghost') + '</div>' +
        '<h1 style="font-size:17px">' + esc(l.title) + '</h1>' +
        '<p class="tiny muted" dir="ltr" style="text-align:right">' + esc(l.code) + '</p>' +
        '<p class="small" style="margin-top:10px">المحتوى لسه مش مكتوب. المكان ده محجوز في المنهج بترتيبه ومتطلباته، ومش بيتعرض كأنه درس جاهز.</p>' +
        '<table class="meta-table">' +
          '<tr><td>المتطلب السابق</td><td>' + esc(l.prereq || '—') + '</td></tr>' +
          '<tr><td>بيفتح بعده</td><td>' + esc(l.opens || '—') + '</td></tr>' +
          '<tr><td>النتيجة المستهدفة</td><td>' + esc(l.outcome || '—') + '</td></tr>' +
          (c ? '<tr><td>الكفاءة</td><td><a href="#/competency/' + c.n + '">' + A.fmt(c.n) + ' · ' + esc(c.text) + '</a></td></tr>' : '') +
        '</table>' +
      '</div>';
  };

  /* --------------------------- all written lessons --------------------------- */
  A.views.lessons = function () {
    var all = A.idx.index;
    var entry = all.filter(function (x) { return x.id.indexOf('P0-') === 0; });
    var mcl = all.filter(function (x) { return x.id.indexOf('MCL-') === 0; });

    function row(x) {
      var done = A.lessonDone(x.id);
      return '<a class="item" data-text="' + esc((x.id + ' ' + x.title).toLowerCase()) + '" href="#/lesson/' + esc(x.id) + '">' +
        '<div class="idx">' + (done ? '✓' : esc(x.id.replace('P0-', '').replace('MCL-', ''))) + '</div>' +
        '<div class="body"><h3>' + esc(x.title) + '</h3>' +
        '<div class="sub">' + A.chip(x.id, 'ghost') +
          (x.compNum ? '<span>كفاءة ' + A.fmt(x.compNum) + '</span>' : '') +
          '<span>' + A.fmt(x.qCount) + ' أسئلة</span>' +
          (done ? A.chip('خلصته', 'brand') : '') +
        '</div></div></a>';
    }

    return '<h1 style="font-size:18px;margin-bottom:4px">فهرس الدروس</h1>' +
      '<p class="small muted">' + A.fmt(all.length) + ' درسًا عندهم نص كامل — دول اللي تقدر تقراهم وتختبر نفسك فيهم دلوقتي. ' +
      'الباقي في خريطة المنهج أماكن محفوظة من غير نص.</p>' +
      '<div class="searchbar" style="margin-top:12px"><span class="mag">⌕</span>' +
      '<input type="search" id="les-q" placeholder="دوّر باسم الدرس أو كوده" autocomplete="off"></div>' +
      '<div class="section-title"><h2>المرحلة صفر</h2><span class="tiny muted">' + A.fmt(entry.length) + ' درسًا</span></div>' +
      '<div class="list" id="les-a">' + entry.map(row).join('') + '</div>' +
      '<div class="section-title"><h2>دروس كفاءات مضافة</h2><span class="tiny muted">' + A.fmt(mcl.length) + ' دروس</span></div>' +
      '<div class="list" id="les-b">' + mcl.map(row).join('') + '</div>';
  };

  A.afterLessons = function (root) {
    var q = root.querySelector('#les-q');
    if (!q) return;
    var items = Array.prototype.slice.call(root.querySelectorAll('.list .item'));
    q.addEventListener('input', function () {
      var v = q.value.trim().toLowerCase();
      items.forEach(function (it) {
        it.style.display = (!v || it.getAttribute('data-text').indexOf(v) >= 0) ? '' : 'none';
      });
    });
  };

  /* -------------------------------- about -------------------------------- */
  A.views.about = function () {
    var m = A.data.meta.counts;
    return '<h1 style="font-size:18px">عن التطبيق</h1>' +
      '<div class="card card-pad" style="margin-top:10px">' +
        '<p class="small">MIDMAR COACH ACADEMY — تطبيق مستقل بيبني منهج إعداد مدرب كرة قدم من الصفر. ' +
        'مش تطبيق مِضمار، ومش نسخة منه، ومش COACH ENGLISH.</p>' +
        '<p class="small">بيشتغل أوفلاين بعد أول فتح: المنهج كله بينزل على الجهاز مرة واحدة.</p>' +
      '</div>' +
      '<div class="section-title"><h2>الأرقام</h2></div>' +
      '<div class="stat-grid">' +
        '<div class="stat"><b>' + A.fmt(m.stages) + '</b><span>مرحلة</span></div>' +
        '<div class="stat"><b>' + A.fmt(m.units) + '</b><span>وحدة</span></div>' +
        '<div class="stat"><b>' + A.fmt(m.lessonsInMap) + '</b><span>درس في الخريطة</span></div>' +
        '<div class="stat"><b>' + A.fmt(m.lessonsWithText) + '</b><span>درس بنص كامل</span></div>' +
        '<div class="stat"><b>' + A.fmt(m.competencies) + '</b><span>كفاءة</span></div>' +
        '<div class="stat"><b>' + A.fmt(m.tasks) + '</b><span>مهمة ميدانية</span></div>' +
        '<div class="stat"><b>' + A.fmt(m.questions) + '</b><span>سؤال</span></div>' +
        '<div class="stat"><b>' + A.fmt(m.diagrams) + '</b><span>رسمة</span></div>' +
      '</div>' +
      '<div class="section-title"><h2>حدود لازم تتعرف</h2></div>' +
      '<div class="card card-pad small">' +
        '<ul style="padding-inline-start:18px;margin:0">' +
          '<li>٠ قياس على متعلم حقيقي. كل اللي في التطبيق تغطية على الورق.</li>' +
          '<li>' + A.fmt(m.lessonsSuspended) + ' درسًا معزولة: محتواها من تطبيق مِضمار القديم وحقوقه غير محسومة — مش في التطبيق أصلًا.</li>' +
          '<li>الـ' + A.fmt(m.lessonsWithText) + ' درس اللي بنص كامل اتكتبوا واتدققوا، بس لسه محتاجين مراجعة علمية ومراجعة لغة قبل النشر.</li>' +
          '<li>الـ٦ دروس MCL بتفتح كفاءات مش موجودة في خريطة الـ٣٣٥.</li>' +
          '<li>التطبيق ده PWA: بيتثبت على الشاشة الرئيسية من المتصفح، ومش APK.</li>' +
        '</ul>' +
      '</div>' +
      '<div class="section-title"><h2>مصادر البيانات</h2></div>' +
      '<div class="card card-pad tiny muted" dir="ltr" style="text-align:left;line-height:1.9">' +
        A.data.meta.sources.map(function (s) { return esc(s); }).join('<br>') +
      '</div>' +
      '<p class="tiny muted center" style="margin-top:14px">البيانات اتولدت في ' + esc(A.data.meta.generatedAt) + '</p>';
  };
})(window.App);
