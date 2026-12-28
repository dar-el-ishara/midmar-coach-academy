/* Views: lesson reader and the self-check quiz. */
window.App = window.App || {};
window.App.views = window.App.views || {};
(function (A) {
  'use strict';
  function esc(s) { return MD.esc(s == null ? '' : String(s)); }

  function diagramBlock(d) {
    return '<div class="card card-pad" style="margin:10px 0;background:#fbfcfb">' +
      '<div class="row" style="gap:6px;margin-bottom:8px">' + A.chip(d.kind === 'exercise-map' ? 'خريطة التمرين' : 'رسمة', 'brand') +
      '<b class="small">' + esc(d.title) + '</b></div>' +
      '<div class="diagram"><pre>' + esc(d.art) + '</pre></div>' +
      (d.key ? '<div class="prose small" style="margin-top:10px">' + MD.render(d.key) + '</div>' : '') +
      (d.howToRead ? '<div class="prose small" style="margin-top:6px"><b>اقرأ الرسمة:</b> ' + MD.render(d.howToRead) + '</div>' : '') +
      '</div>';
  }

  function nextStepCard(id) {
    var L = A.idx.text[id];
    var next = A.nextLesson(id);
    var done = A.lessonDone(id);
    return '<div class="card card-pad" style="margin-top:16px;border-color:#cfe6d8;background:#f6fbf8">' +
      '<h2 style="font-size:15px;margin-bottom:8px">الخطوة اللي بعدها</h2>' +
      '<ol class="small" style="padding-inline-start:18px;margin:0 0 12px">' +
        '<li>نفّذ <b>المهمة التطبيقية</b> اللي في قسم E13 فوق — هي اللي بتحوّل القراية لتنفيذ.</li>' +
        '<li>اختبر نفسك في الدرس (' + A.fmt(L.questions.length) + ' أسئلة).</li>' +
        '<li>علّم الدرس كمقروء عشان يتحسب في تقدمك.</li>' +
      '</ol>' +
      '<div class="row wrap" style="gap:8px">' +
        '<a class="btn sm" href="#/quiz/' + esc(id) + '">اختبر نفسك</a>' +
        '<button class="btn sm ' + (done ? '' : 'primary') + '" data-done="' + esc(id) + '">' +
          (done ? 'شيل علامة الإنجاز' : 'علّم كمقروء') + '</button>' +
        (next ? '<a class="btn sm primary" href="#/lesson/' + esc(next.id) + '">اللي بعده: ' + esc(next.title.slice(0, 24)) + ' ←</a>' : '') +
      '</div>' +
      '<p class="tiny muted" style="margin:10px 0 0">المهام الميدانية الـ٨٢ مربوطة بالكفاءات مش بالدرس ده — شوفها من <a href="#/tasks">صفحة المهام</a>.</p>' +
    '</div>';
  }

  /* ------------------------------- lesson ------------------------------- */
  A.views.lesson = function (parts, params) {
    var id = parts[0];
    var L = A.idx.text[id];
    if (!L) return '<div class="empty">الدرس مش موجود</div>';
    var c = L.compNum ? A.idx.comp[L.compNum] : null;
    var done = A.lessonDone(id);
    var q = (Store.get().quiz[id] || null);

    var meta = L.meta || {};
    var E = A.idx.entry[id] || null;
    var rows = [
      ['المستوى', E ? E.level : meta.level],
      ['الخيط', E ? E.thread : ''],
      ['المجال', meta['domain_no / domain_name']],
      ['المتطلب السابق', E ? E.prereq : meta.prerequisites],
      ['المدة التقديرية', meta.estimated_minutes],
      ['الكفاءة', c ? ('كفاءة ' + A.fmt(c.n) + ': ' + c.text) : meta.competency_ref],
      ['حالة النص', meta['version / status']]
    ].filter(function (r) { return r[1]; }).map(function (r) {
      return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>';
    }).join('');

    var secs = L.sections.map(function (s, i) {
      var m = /^E(\d+)/.exec(s.title);
      var eid = m ? ('E' + m[1]) : '•';
      var title = m ? s.title.replace(/^E\d+\s*·\s*/, '') : s.title;
      var body = MD.render(s.md);
      if (/^E12/.test(s.title)) {
        body += '<a class="btn primary block" style="margin-top:10px" href="#/quiz/' + esc(id) + '">اختبر نفسك في الدرس (' +
          A.fmt(L.questions.length) + ' أسئلة)</a>';
      }
      return '<details class="sec"' + (i === 0 ? ' open' : '') + '>' +
        '<summary><span class="eid">' + esc(eid) + '</span><span class="grow">' + esc(title) + '</span>' +
        '<span class="arrow">▾</span></summary>' +
        '<div class="sec-body prose">' + body + '</div></details>';
    }).join('');

    var taskLinks = (c && c.task ? c.task.split('·').map(function (t) { return t.trim(); }).filter(Boolean) : [])
      .filter(function (t) { return A.idx.task[t]; })
      .map(function (t) {
        return '<a class="chip brand" href="#/task/' + esc(t) + '">مهمة ' + esc(t) + '</a>';
      }).join(' ');

    return '<div class="row" style="gap:8px;margin-bottom:6px">' +
      (L.mapCode ? '<a class="chip" href="#/unit/' + esc((A.idx.lesson[L.mapCode] || {}).unitUid || '') + '">← الوحدة</a>'
        : (A.idx.entry[id] ? '<a class="chip" href="#/entry">← المرحلة صفر</a>' : '<a class="chip" href="#/curriculum">← المنهج</a>')) +
      '</div>' +
      '<div class="lesson-head">' +
        '<div class="row wrap" style="gap:6px;margin-bottom:8px">' +
          A.chip(L.inMap ? 'داخل خريطة الـ٣٣٥' : 'خارج الخريطة · كفاءة مضافة', L.inMap ? 'brand' : 'gold') +
          (E ? A.chip(E.thread, 'ghost') : '') +
          (done ? A.chip('خلصته', 'brand') : '') +
        '</div>' +
        '<h1>' + esc(L.title) + '</h1>' +
        '<p class="tiny muted" dir="ltr" style="text-align:right">' + esc(L.mapCode || L.id) + '</p>' +
        '<table class="meta-table" style="margin-top:8px">' + rows + '</table>' +
        '<div class="row wrap" style="gap:8px;margin-top:14px">' +
          '<button class="btn ' + (done ? '' : 'primary') + ' sm" data-done="' + esc(id) + '">' +
            (done ? 'شيل علامة الإنجاز' : 'علّم كمقروء') + '</button>' +
          '<a class="btn sm" href="#/quiz/' + esc(id) + '">اختبر نفسك</a>' +
          (q ? '<span class="chip ghost">آخر نتيجة: ' + A.fmt(q.correct) + '/' + A.fmt(q.total) + '</span>' : '') +
        '</div>' +
        (taskLinks ? '<div class="row wrap" style="gap:6px;margin-top:10px"><span class="tiny muted">المهمة الميدانية:</span>' + taskLinks + '</div>' : '') +
      '</div>' +
      '<div style="margin-top:12px">' + secs + '</div>' +
      nextStepCard(id) +
      '<div class="tiny muted center" style="margin:18px 0 8px">المصدر: ' + esc(L.source) + '</div>';

    // handled in afterRender
  };

  A.afterLesson = function (root, params) {
    if (params && params.s) {
      var want = String(params.s).toUpperCase();
      Array.prototype.forEach.call(root.querySelectorAll('details.sec'), function (d) {
        var tag = d.querySelector('.eid');
        if (tag && tag.textContent.trim().toUpperCase() === want) {
          d.open = true;
        }
      });
    }
    var btn = root.querySelector('[data-done]');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-done');
      var on = !A.lessonDone(id);
      A.setDone(id, on);
      A.toast(on ? 'اتسجّل كمقروء' : 'شيلنا العلامة');
      A.render();
    });
  };

  /* -------------------------------- quiz -------------------------------- */
  A.views.quiz = function (parts) {
    if (!parts.length) {
      var st = Store.get();
      var rows = A.idx.index.map(function (L) {
        var q = st.quiz[L.id];
        return '<a class="item" href="#/quiz/' + esc(L.id) + '">' +
          '<div class="idx">؟</div><div class="body"><h3>' + esc(L.title) + '</h3>' +
          '<div class="sub"><span>' + A.fmt(L.qCount) + ' سؤال</span>' +
          (q ? '<span class="chip brand">' + A.fmt(q.correct) + '/' + A.fmt(q.total) + '</span>' : '') +
          '</div></div></a>';
      }).join('');
      return '<h1 style="font-size:18px;margin-bottom:4px">اختبر نفسك</h1>' +
        '<p class="small muted">' + A.fmt(A.data.meta.counts.questions) + ' سؤال تحقق على ' +
        A.fmt(A.data.meta.counts.lessonsWithText) + ' درس. الأسئلة تقييم ذاتي: تقرا، تجاوب، تشوف الإجابة النموذجية، وتسجّل نتيجتك.</p>' +
        '<div class="list" style="margin-top:14px">' + rows + '</div>';
    }

    var id = parts[0];
    var L = A.idx.text[id];
    if (!L) return '<div class="empty">الدرس مش موجود</div>';
    var cards = L.questions.map(function (q, i) {
      var opts = '';
      if (q.options && q.options.length) {
        opts = '<div class="opts" data-q="' + i + '">' + q.options.map(function (o) {
          return '<button class="opt" data-key="' + esc(o.key) + '"><b>' + esc(o.key) + ')</b> ' + esc(o.text) + '</button>';
        }).join('') + '</div>';
      }
      return '<div class="q-card" data-q="' + i + '">' +
        '<div class="q-head">' + A.chip(q.id) + (q.type ? A.chip(q.type, 'ghost') : '') + '</div>' +
        '<div class="q-prompt">' + esc(q.prompt) + '</div>' + opts +
        '<button class="btn sm" data-reveal="' + i + '">شوف الإجابة</button>' +
        '<div class="answer" data-answer="' + i + '" hidden>' +
          (q.answer ? '<p style="margin:0 0 6px"><b>الإجابة:</b> ' + esc(q.answer) + '</p>' : '') +
          (q.model ? '<p style="margin:0 0 6px"><b>الإجابة النموذجية:</b> ' + esc(q.model) + '</p>' : '') +
          (q.surface ? '<p style="margin:0;color:#8a5b5b"><b>إجابة سطحية:</b> ' + esc(q.surface) + '</p>' : '') +
          '<div class="row" style="gap:8px;margin-top:10px">' +
            '<button class="btn sm" data-grade="' + i + '" data-ok="1">أجبت صح</button>' +
            '<button class="btn sm ghost" data-grade="' + i + '" data-ok="0">أجبت غلط</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    return '<div class="row" style="gap:8px;margin-bottom:6px"><a class="chip" href="#/quiz">← كل الاختبارات</a>' +
      '<a class="chip" href="#/lesson/' + esc(id) + '">الدرس</a></div>' +
      '<h1 style="font-size:17px">' + esc(L.title) + '</h1>' +
      '<p class="small muted">' + A.fmt(L.questions.length) + ' أسئلة · تقييم ذاتي</p>' +
      '<div class="card card-pad" id="quiz-bar" style="position:sticky;top:52px;z-index:15;margin:12px 0;background:#fff;border-color:#cfe6d8">' +
        '<div class="row-between"><div><b id="score">0</b> / ' + A.fmt(L.questions.length) + ' <span class="tiny muted">أجبتهم صح</span></div>' +
        '<button class="btn primary sm" id="save-score">احفظ النتيجة</button></div>' +
        '<div id="result" hidden style="margin-top:10px;border-top:1px dashed var(--line);padding-top:10px"></div>' +
      '</div>' +
      '<div class="stack">' + cards + '</div>';
  };

  A.afterQuiz = function (root, parts) {
    var id = parts[0];
    var L = A.idx.text[id];
    if (!L) return;
    var graded = {};

    function refresh() {
      var n = Object.keys(graded).filter(function (k) { return graded[k]; }).length;
      var el = document.getElementById('score');
      if (el) el.textContent = A.fmt(n);
    }

    root.addEventListener('click', function (e) {
      var t = e.target.closest('button');
      if (!t) return;
      var rev = t.getAttribute('data-reveal');
      if (rev !== null) {
        var box = root.querySelector('[data-answer="' + rev + '"]');
        if (box) box.hidden = !box.hidden;
        return;
      }
      var g = t.getAttribute('data-grade');
      if (g !== null) {
        graded[g] = t.getAttribute('data-ok') === '1';
        var card = t.closest('.q-card');
        card.style.borderColor = graded[g] ? '#7bbf99' : '#e2b4b4';
        refresh();
        return;
      }
      var key = t.getAttribute('data-key');
      if (key) {
        var wrap = t.closest('.opts');
        var i = wrap.getAttribute('data-q');
        var q = L.questions[Number(i)];
        var correct = q.answer ? q.answer.replace(/[.\s]/g, '') : '';
        Array.prototype.forEach.call(wrap.querySelectorAll('.opt'), function (o) {
          var k = o.getAttribute('data-key');
          o.classList.toggle('ok', k === correct);
          o.classList.toggle('bad', k === key && k !== correct);
        });
        var ans = root.querySelector('[data-answer="' + i + '"]');
        if (ans) ans.hidden = false;
        return;
      }
      if (t.id === 'save-score') {
        var n = Object.keys(graded).filter(function (k) { return graded[k]; }).length;
        var st = Store.get();
        st.quiz[id] = { correct: n, total: L.questions.length, at: new Date().toISOString() };
        Store.save();
        A.toast('اتحفظت: ' + n + ' من ' + L.questions.length);
        var res = root.querySelector('#result');
        var nxt = A.nextLesson(id);
        if (res) {
          res.hidden = false;
          res.innerHTML = '<div class="row-between"><b>نتيجتك: ' + A.fmt(n) + ' من ' + A.fmt(L.questions.length) + '</b>' +
            '<span class="chip brand">اتحفظت</span></div>' +
            '<p class="tiny muted" style="margin:6px 0 8px">ده تقييم ذاتي: إنت اللي حكمت على إجابتك. الأسئلة مش بتتصحح لوحدها.</p>' +
            '<div class="row wrap" style="gap:8px"><a class="btn sm" href="#/lesson/' + esc(id) + '">ارجع للدرس</a>' +
            (nxt ? '<a class="btn sm primary" href="#/lesson/' + esc(nxt.id) + '">اللي بعده: ' + esc(nxt.title.slice(0, 22)) + ' ←</a>' : '') +
            '</div>';
        }
      }
    });
  };
})(window.App);
