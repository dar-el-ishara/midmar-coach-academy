/**
 * MIDMAR COACH ACADEMY — offline + persistence test.
 * Runs the real app in headless Chrome against a local static server and checks:
 *   1. the service worker registers and activates
 *   2. every app asset and data file is in the cache
 *   3. the app still opens and renders after the network is cut
 *   4. progress is saved, survives a reload, and can be exported/imported
 * Prints one line per check and exits non-zero on failure.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const ROOT = path.resolve(__dirname, '..');
const PORT = 8199;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv'
};

const EXPECTED = [
  'index.html', 'manifest.webmanifest', 'assets/app.css', 'assets/md.js', 'assets/store.js',
  'assets/app.js', 'assets/views-curriculum.js', 'assets/views-lesson.js', 'assets/views-work.js',
  'data/meta.json', 'data/curriculum.json', 'data/lessons.json', 'data/lesson-index.json',
  'data/competencies.json', 'data/tasks.json', 'data/measurements.json',
  'icons/icon-192.png', 'icons/icon-512.png'
];

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail: detail === undefined ? '' : String(detail) });
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  — ' + detail : ''));
}

function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/' || p === '') p = '/index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end('not found'); return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(PORT, '127.0.0.1', () => r(server)));
}

(async () => {
  const server = await serve();
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  const consoleErrors = [];
  page.on('pageerror', (e) => consoleErrors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

  try {
    await page.goto(`http://127.0.0.1:${PORT}/index.html#/`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('#view') && document.querySelector('#view').innerHTML.length > 1500, { timeout: 20000 });
    check('home renders', true, (await page.$eval('#view', (e) => e.innerHTML.length)) + ' chars');

    // 1. service worker
    const sw = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const t0 = Date.now();
      while ((!reg.active || reg.active.state !== 'activated') && Date.now() - t0 < 8000) {
        await new Promise((r) => setTimeout(r, 100));
      }
      return { scope: reg.scope, state: reg.active && reg.active.state, controlled: !!navigator.serviceWorker.controller };
    });
    check('service worker active', sw.state === 'activated', 'state=' + sw.state + ' scope=' + sw.scope);

    // 2. cache contents
    const cache = await page.evaluate(async () => {
      const names = await caches.keys();
      const name = names[0];
      const c = await caches.open(name);
      const keys = (await c.keys()).map((r) => new URL(r.url).pathname.replace(/^\/+/, ''));
      return { names, keys };
    });
    const missing = EXPECTED.filter((f) => !cache.keys.some((k) => k === f || k.endsWith('/' + f)));
    check('all assets cached', missing.length === 0, 'cache=' + cache.names.join(',') + ' entries=' + cache.keys.length + (missing.length ? ' missing=' + missing.join(',') : ''));

    // 3. offline: cut the network, reload, the app must still come up
    await page.setOfflineMode(true);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('#view') && document.querySelector('#view').innerHTML.length > 1500, { timeout: 20000 });
    const offlineHome = await page.evaluate(() => ({
      len: document.querySelector('#view').innerHTML.length,
      title: document.title,
      hasHero: /أهلًا/.test(document.querySelector('#view').innerHTML),
      cards: document.querySelectorAll('#view .item').length
    }));
    check('offline: home renders', offlineHome.hasHero && offlineHome.len > 1500, 'len=' + offlineHome.len + ' cards=' + offlineHome.cards);

    // offline deep link: a lesson page straight from the cache
    await page.goto(`http://127.0.0.1:${PORT}/index.html#/lesson/P0-01`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelectorAll('#view details.sec').length > 5, { timeout: 20000 });
    const offLesson = await page.evaluate(() => ({
      secs: document.querySelectorAll('#view details.sec').length,
      h1: (document.querySelector('#view h1') || {}).textContent || '',
      qs: document.querySelectorAll('#view .sec').length
    }));
    check('offline: lesson opens', offLesson.secs >= 13, 'sections=' + offLesson.secs + ' title=' + offLesson.h1.slice(0, 30));

    // offline: tasks list and competency map
    await page.goto(`http://127.0.0.1:${PORT}/index.html#/tasks`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelectorAll('#task-list .item').length > 50, { timeout: 20000 });
    const t = await page.$eval('#task-list', (e) => e.querySelectorAll('.item').length);
    check('offline: 82 tasks listed', t === 82, t + ' items');

    // 4. progress: mark a lesson done, reload, it must still be done
    await page.goto(`http://127.0.0.1:${PORT}/index.html#/lesson/P0-01`, { waitUntil: 'load' });
    await page.waitForSelector('[data-done]', { timeout: 20000 });
    await page.click('[data-done]');
    await new Promise((r) => setTimeout(r, 400));
    const afterMark = await page.evaluate(() => JSON.parse(localStorage.getItem('mca.state.v1')));
    check('progress saved to localStorage', !!(afterMark.lessons && afterMark.lessons['P0-01'] && afterMark.lessons['P0-01'].done), JSON.stringify(Object.keys(afterMark.lessons || {})));

    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('[data-done]', { timeout: 20000 });
    const persisted = await page.evaluate(() => {
      const b = document.querySelector('[data-done]');
      return { label: b.textContent.trim(), cls: b.className };
    });
    check('progress survives reload', /شيل علامة/.test(persisted.label), persisted.label);

    // quiz score persists too
    await page.goto(`http://127.0.0.1:${PORT}/index.html#/quiz/P0-01`, { waitUntil: 'load' });
    await page.waitForSelector('[data-reveal="0"]', { timeout: 20000 });
    await page.click('[data-reveal="0"]');
    await page.waitForSelector('[data-grade="0"][data-ok="1"]', { timeout: 5000 });
    await page.click('[data-grade="0"][data-ok="1"]');
    await page.click('#save-score');
    await new Promise((r) => setTimeout(r, 400));
    const quizState = await page.evaluate(() => JSON.parse(localStorage.getItem('mca.state.v1')).quiz);
    check('quiz score saved', !!(quizState['P0-01'] && quizState['P0-01'].correct === 1), JSON.stringify(quizState));

    // export / import round-trip
    const roundTrip = await page.evaluate(() => {
      const snap = Store.exportState();
      const json = JSON.stringify(snap);
      Store.reset();
      const empty = Store.get();
      Store.importState(JSON.parse(json));
      const back = Store.get();
      return {
        before: Object.keys(snap.lessons).length,
        afterReset: Object.keys(empty.lessons).length,
        afterImport: Object.keys(back.lessons).length,
        bytes: json.length
      };
    });
    check('backup export/import round-trip', roundTrip.afterReset === 0 && roundTrip.afterImport === roundTrip.before, JSON.stringify(roundTrip));

    // measurement record
    await page.goto(`http://127.0.0.1:${PORT}/index.html#/measure`, { waitUntil: 'load' });
    await page.waitForSelector('#m-save', { timeout: 20000 });
    await page.type('#m-learner', 'اختبار آلي');
    await page.click('#m-save');
    await new Promise((r) => setTimeout(r, 500));
    const meas = await page.evaluate(() => JSON.parse(localStorage.getItem('mca.state.v1')).measurements);
    check('measurement recorded', meas.length === 1 && meas[0].learner === 'اختبار آلي', JSON.stringify(meas));

    // search works offline
    await page.goto(`http://127.0.0.1:${PORT}/index.html#/search`, { waitUntil: 'load' });
    await page.waitForSelector('#gq', { timeout: 20000 });
    await page.type('#gq', 'الملعب');
    await new Promise((r) => setTimeout(r, 700));
    const hits = await page.$$eval('#gres .item', (els) => els.length);
    check('search returns results offline', hits > 0, hits + ' results');

    check('no page errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  } catch (e) {
    check('test run completed', false, e.message);
  } finally {
    await browser.close();
    server.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log('\n' + (results.length - failed.length) + '/' + results.length + ' passed');
  fs.writeFileSync(path.join(__dirname, 'offline-test-report.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 2));
  process.exit(failed.length ? 1 : 0);
})();
