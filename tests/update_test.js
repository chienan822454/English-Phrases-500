// 更新測試：模擬「發布新版本」，確認 App 會出現「🔄 有新版本 → 立即更新」，按下去就換成新版。
// 伺服器跟 GitHub Pages 一樣讓瀏覽器快取 10 分鐘（Cache-Control: max-age=600），
// 用來確認離線快取不會拿到瀏覽器快取裡的舊檔案。
// 用法：node tests/update_test.js 網站資料夾
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = path.resolve(process.argv[2] || '.');
let over = {};  // 模擬新版本：網址路徑 → 內容
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(dir, p);
  let body = over[p];
  if (body === undefined) { if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end() } body = fs.readFileSync(f) }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' });
  res.end(body);
});
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('✗ ' + m) } else console.log('✓ ' + m) };
srv.listen(0, '127.0.0.1', async () => {
  const url = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  try {
    const p = await (await b.newContext()).newPage();
    await p.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: { speak() {}, cancel() {}, getVoices: () => [] }, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t } });
    await p.goto(url);
    await p.waitForFunction(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller), null, { timeout: 20000 });
    await p.reload();
    const v0 = await p.evaluate(() => APP_VERSION);
    // 模擬發布新版本 9.9.9（app.js、index.html、sw.js 都換了）
    const rd = f => fs.readFileSync(path.join(dir, f), 'utf8');
    over = {
      '/app.js': rd('app.js').replace(/const APP_VERSION='[^']+'/, "const APP_VERSION='9.9.9'"),
      '/index.html': rd('index.html').replace(/<small id="appVer">[^<]*<\/small>/, '<small id="appVer">V9.9.9</small>'),
      '/sw.js': rd('sw.js').replace(/const CACHE='[^']+'/, "const CACHE='phrases500-v9-9-9'"),
    };
    await p.reload();
    ok(await p.evaluate(() => APP_VERSION) === v0, `新版本發布後第一次開啟，先顯示離線快取的舊版（${v0}）`);
    await p.waitForSelector('#upd', { timeout: 20000 });
    ok(true, '出現「🔄 有新版本 → 立即更新」');
    await Promise.all([p.waitForNavigation(), p.click('#updGo')]);
    await p.waitForFunction(() => typeof APP_VERSION === 'string');
    const v1 = await p.evaluate(() => APP_VERSION);
    ok(v1 === '9.9.9', `按「立即更新」後換成新版（${v1}）`);
    ok((await p.locator('#appVer').innerText()) === 'V9.9.9', '畫面上的版本號也是新版');
  } catch (e) { fail++; console.log('✗ 更新測試中斷：' + e.message.split('\n')[0]) }
  await b.close(); srv.close(); process.exit(fail ? 1 : 0);
});
