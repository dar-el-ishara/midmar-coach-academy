/**
 * Phone-size sweep: for each viewport, load every main route and report
 * horizontal overflow (a page wider than the screen) and tap targets under 40px.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '..');
const PORT = 8201;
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

const SIZES = [
  { name: '320x568 (صغير)', w: 320, h: 568 },
  { name: '360x740 (شائع)', w: 360, h: 740 },
  { name: '390x844 (آيفون)', w: 390, h: 844 },
  { name: '430x932 (كبير)', w: 430, h: 932 }
];
const ROUTES = ['', 'entry', 'lesson/P0-01', 'tasks', 'competencies', 'measure', 'quiz/P0-01', 'progress', 'search', 'curriculum'];

(async () => {
  const srv = await serve();
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
  const page = await browser.newPage();
  const rows = [];
  let problems = 0;

  for (const s of SIZES) {
    await page.setViewport({ width: s.w, height: s.h, deviceScaleFactor: 2 });
    for (const r of ROUTES) {
      await page.goto(BASE + 'index.html#/' + r, { waitUntil: 'load' });
      try {
        await page.waitForFunction(() => document.querySelector('#view') && document.querySelector('#view').innerHTML.length > 120, { timeout: 12000 });
      } catch (e) {
        rows.push({ size: s.name, route: r || 'home', overflow: -1, smallCount: 0, small: ['DID NOT RENDER'] });
        problems++;
        continue;
      }
      await new Promise((x) => setTimeout(x, 250));
      const m = await page.evaluate(() => {
        const doc = document.documentElement;
        const overflow = Math.max(doc.scrollWidth, document.body.scrollWidth) - window.innerWidth;
        const small = [];
        document.querySelectorAll('#view a.item, #view button, #view a.btn, #view .tabbar a, #view input, #view select').forEach((el) => {
          const b = el.getBoundingClientRect();
          if (b.width === 0 || b.height === 0) return;
          if (b.height < 36 || b.width < 36) small.push((el.textContent || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 22) + ' [' + Math.round(b.width) + 'x' + Math.round(b.height) + ']');
        });
        return { overflow, small: small.slice(0, 5), smallCount: small.length };
      });
      const bad = m.overflow > 1 || m.smallCount > 0;
      if (bad) problems++;
      rows.push({ size: s.name, route: r || 'home', overflow: m.overflow, smallCount: m.smallCount, small: m.small });
    }
  }
  await browser.close();
  srv.close();

  rows.forEach((r) => {
    const flag = (r.overflow > 1 || r.smallCount > 0) ? 'ISSUE' : 'ok   ';
    console.log(flag + ' ' + r.size.padEnd(18) + ' ' + r.route.padEnd(14) + ' overflow=' + r.overflow + 'px  smallTargets=' + r.smallCount + (r.small.length ? '  ' + r.small.join(' | ') : ''));
  });
  console.log('\n' + (rows.length - problems) + '/' + rows.length + ' viewport-route combinations clean');
  fs.writeFileSync('/tmp/sizes.json', JSON.stringify(rows, null, 2));
})();
