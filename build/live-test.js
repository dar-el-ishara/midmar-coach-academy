/**
 * Check the PUBLISHED site (GitHub Pages) in headless Chrome:
 * loads over HTTPS, registers the service worker, caches everything,
 * and still renders after the network is cut.
 */
const puppeteer = require('puppeteer-core');
const BASE = process.env.BASE || 'https://dar-el-ishara.github.io/midmar-coach-academy/';
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail: detail === undefined ? '' : String(detail) });
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  — ' + detail : ''));
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });

  try {
    const resp = await page.goto(BASE + 'index.html#/', { waitUntil: 'load' });
    check('published page responds', resp && resp.status() === 200, 'status=' + (resp && resp.status()));
    await page.waitForFunction(() => document.querySelector('#view') && document.querySelector('#view').innerHTML.length > 1500, { timeout: 30000 });
    const home = await page.evaluate(() => ({
      len: document.querySelector('#view').innerHTML.length,
      cards: document.querySelectorAll('#view .item').length,
      title: document.title
    }));
    check('home renders live', home.len > 1500 && home.cards > 5, 'len=' + home.len + ' cards=' + home.cards + ' title=' + home.title);

    const sw = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const t0 = Date.now();
      while ((!reg.active || reg.active.state !== 'activated') && Date.now() - t0 < 10000) {
        await new Promise((r) => setTimeout(r, 100));
      }
      const names = await caches.keys();
      const c = await caches.open(names[0]);
      const keys = (await c.keys()).length;
      return { state: reg.active && reg.active.state, scope: reg.scope, cache: names[0], entries: keys };
    });
    check('service worker active on live site', sw.state === 'activated', sw.cache + ' entries=' + sw.entries);

    await page.setOfflineMode(true);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('#view') && document.querySelector('#view').innerHTML.length > 1500, { timeout: 30000 });
    const off = await page.evaluate(() => ({ len: document.querySelector('#view').innerHTML.length, hero: /أهلًا/.test(document.querySelector('#view').innerHTML) }));
    check('offline reload of the live site', off.hero, 'len=' + off.len);

    await page.goto(BASE + 'index.html#/lesson/P0-01', { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelectorAll('#view details.sec').length >= 13, { timeout: 30000 });
    const les = await page.evaluate(() => ({
      secs: document.querySelectorAll('#view details.sec').length,
      h1: document.querySelector('#view h1').textContent.trim().slice(0, 40),
      questions: document.querySelectorAll('#view .sec').length
    }));
    check('offline lesson from the live site', les.secs >= 13, les.secs + ' sections — ' + les.h1);

    await page.setOfflineMode(false);
    check('no page errors on live', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) {
    check('live run completed', false, e.message);
  } finally {
    await browser.close();
  }
  const failed = results.filter((r) => !r.ok);
  console.log('\n' + (results.length - failed.length) + '/' + results.length + ' passed');
  process.exit(failed.length ? 1 : 0);
})();
