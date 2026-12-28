/**
 * Beginner journey — walks the app the way a total beginner would, in a fresh
 * browser profile, and records what is actually on screen at each step.
 * It does not fix anything; it produces the evidence the review is based on.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '..');
const PORT = 8200;
const BASE = process.env.BASE || 'http://127.0.0.1:' + PORT + '/';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((r) => srv.listen(PORT, '127.0.0.1', () => r(srv)));
}

function text(s, n = 700) {
  return (s || '').replace(/\s+/g, ' ').trim().slice(0, n);
}

(async () => {
  const srv = await serve();
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  const out = {};
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));

  const snap = async (name) => {
    out[name] = await page.evaluate(() => ({
      url: location.hash,
      h1: (document.querySelector('#view h1, #view h2') || {}).textContent || '',
      text: document.querySelector('#view').innerText,
      buttons: Array.from(document.querySelectorAll('#view button, #view a.btn')).map((b) => b.textContent.trim()).filter(Boolean),
      links: Array.from(document.querySelectorAll('#view a.item')).slice(0, 8).map((a) => a.textContent.replace(/\s+/g, ' ').trim().slice(0, 70))
    }));
    return out[name];
  };

  // 1. first open
  await page.goto(BASE + 'index.html', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.goto(BASE + 'index.html#/', { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('#view').innerHTML.length > 1500, { timeout: 30000 });
  await snap('01_home');

  // 2. the obvious first action
  const firstCta = await page.evaluate(() => {
    const a = Array.from(document.querySelectorAll('#view a, #view button')).find((x) => /ابدأ|المرحلة صفر/.test(x.textContent));
    return a ? a.textContent.replace(/\s+/g, ' ').trim() : null;
  });
  out.firstCta = firstCta;
  await page.evaluate(() => {
    const a = Array.from(document.querySelectorAll('#view a')).find((x) => /المرحلة صفر|افتح/.test(x.textContent));
    if (a) a.click();
  });
  await page.waitForFunction(() => location.hash.indexOf('entry') >= 0 || document.querySelectorAll('#view .item').length > 10, { timeout: 15000 });
  await snap('02_entry');

  // 3. first lesson
  await page.evaluate(() => {
    const a = Array.from(document.querySelectorAll('#view a.item')).find((x) => /P0-01|إيه هي كورة القدم/.test(x.textContent));
    if (a) a.click();
  });
  await page.waitForFunction(() => document.querySelectorAll('#view details.sec').length >= 13, { timeout: 20000 });
  await snap('03_lesson');
  out.lessonMeta = await page.evaluate(() => ({
    sections: Array.from(document.querySelectorAll('#view details.sec summary')).map((s) => s.textContent.replace(/\s+/g, ' ').trim()),
    openCount: document.querySelectorAll('#view details[open]').length,
    hasNextLesson: !!Array.from(document.querySelectorAll('#view a')).find((a) => /الدرس (اللي )?بعد|التالي/.test(a.textContent)),
    hasTaskLink: !!Array.from(document.querySelectorAll('#view a')).find((a) => /مهمة/.test(a.textContent)),
    hasGlossary: /المصطلحات/.test(document.querySelector('#view').innerText)
  }));

  // 4. can a beginner find the field task?
  out.taskFromLesson = await page.evaluate(() => {
    const a = Array.from(document.querySelectorAll('#view a')).find((x) => /#\/task\//.test(x.getAttribute('href') || ''));
    return a ? a.textContent.trim() : null;
  });

  // 5. quiz
  await page.evaluate(() => { location.hash = '#/quiz/P0-01'; });
  await page.waitForSelector('[data-reveal="0"]', { timeout: 20000 });
  await snap('05_quiz');
  const q = await page.evaluate(() => ({
    count: document.querySelectorAll('#view .q-card').length,
    scoreShown: (document.querySelector('#score') || {}).textContent,
    hasSave: !!document.querySelector('#save-score')
  }));
  out.quiz = q;
  out.quizDebug = [];
  for (let i = 0; i < q.count; i++) {
    const present = await page.evaluate((k) => document.querySelectorAll(`[data-reveal="${k}"]`).length, i);
    out.quizDebug.push({ i, present });
    if (!present) continue;
    await page.evaluate((sel) => { const el = document.querySelector(sel); if (el) el.scrollIntoView({ block: 'center' }); }, '[data-reveal="' + i + '"]');
    await new Promise((r) => setTimeout(r, 80));
    await page.click('[data-reveal="' + i + '"]');
    await new Promise((r) => setTimeout(r, 120));
    await page.evaluate((sel) => { const el = document.querySelector(sel); if (el) el.scrollIntoView({ block: 'center' }); }, '[data-grade="' + i + '"][data-ok="1"]');
    await new Promise((r) => setTimeout(r, 80));
    const g = await page.$('[data-grade="' + i + '"][data-ok="1"]');
    if (g) await g.click();
    await new Promise((r) => setTimeout(r, 120));
    out.quizDebug.push({ i: i, after: await page.evaluate(() => location.hash) });
  }
  out.beforeSave = await page.evaluate(() => ({ hash: location.hash, hasBtn: !!document.querySelector('#save-score') }));
  if (out.beforeSave.hasBtn) await page.click('#save-score');
  await new Promise((r) => setTimeout(r, 500));
  out.quizAfter = await page.evaluate(() => ({
    score: (document.querySelector('#score') || {}).textContent,
    state: JSON.parse(localStorage.getItem('mca.state.v1')).quiz,
    feedback: /اتحفظت/.test(document.body.innerText)
  }));

  // 6. mark the lesson read, then reload (as if the app was closed)
  await page.evaluate(() => { location.hash = '#/lesson/P0-01'; });
  await page.waitForSelector('[data-done]', { timeout: 20000 });
  await page.click('[data-done]');
  await new Promise((r) => setTimeout(r, 400));
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('#view').innerHTML.length > 800, { timeout: 20000 });
  await page.evaluate(() => { location.hash = '#/'; });
  await new Promise((r) => setTimeout(r, 600));
  await snap('06_home_after');
  out.afterReload = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('mca.state.v1'));
    const t = document.querySelector('#view').innerText;
    return {
      lessonsDone: Object.keys(st.lessons).length,
      quizSaved: Object.keys(st.quiz).length,
      homeShowsResume: /كمّل من حيث وقفت/.test(t),
      homeShowsCount: /\/\s*٢٥|٢٥\s*خلصتهم|١\s*\/\s*٢٥/.test(t)
    };
  });

  // 7. what does the beginner see after finishing a lesson? (dead end check)
  await page.evaluate(() => { location.hash = '#/lesson/P0-01'; });
  await page.waitForSelector('details.sec', { timeout: 20000 });
  out.endOfLesson = await page.evaluate(() => {
    const secs = document.querySelectorAll('#view details.sec');
    const last = secs[secs.length - 1];
    const tail = document.querySelector('#view').innerText.slice(-400);
    return { tail, nextButtons: Array.from(document.querySelectorAll('#view a.btn')).map((a) => a.textContent.trim()) };
  });

  out.errors = errs;
  require('fs').writeFileSync('/tmp/journey.json', JSON.stringify(out, null, 2));
  console.log(JSON.stringify({
    firstCta: out.firstCta,
    lessonMeta: out.lessonMeta,
    taskFromLesson: out.taskFromLesson,
    quiz: out.quiz,
    quizDebug: out.quizDebug,
    quizAfter: out.quizAfter,
    afterReload: out.afterReload,
    endOfLessonButtons: out.endOfLesson.nextButtons,
    endOfLessonTail: text(out.endOfLesson.tail, 300),
    errors: errs
  }, null, 2));
  await browser.close();
  srv.close();
})();
