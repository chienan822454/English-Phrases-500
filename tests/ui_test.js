// 介面測試（Playwright／Chromium）：node tests/ui_test.js 網站網址
const { chromium } = require('playwright');
const URL0 = process.argv[2] || 'http://localhost:8080/';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('✗ ' + m) } else console.log('✓ ' + m) };
(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-TW' });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: { speak() {}, cancel() {}, getVoices: () => [], onvoiceschanged: null }, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t } });
  await p.goto(URL0);
  ok(await p.locator('#lvPick .chip').count() === 5, '今日頁：五個級別');
  const NP = await p.evaluate(() => window.PH.length), C2 = await p.evaluate(() => window.PH.filter(r => r[2] <= 2).length);
  ok((await p.locator('#pg-today').innerText()).includes(`下一個目標：學完 ${C2} 個（入門＋基礎）`), `今日頁目標依字庫計算（${C2} 個）`);
  ok((await p.locator('#pg-today').innerText()).includes(`0 / ${NP}`), `今日頁進度 0 / ${NP}`);
  ok((await p.locator('#lvPick').innerText()).includes('熟練'), '級別名稱正確');
  await p.click('#lvPick .chip[data-lv="3"]');
  ok(await p.locator('#lvPick .chip.on').getAttribute('data-lv') === '3', '可以切換級別');
  await p.click('#lvPick .chip[data-lv="1"]');
  // 學習卡片
  await p.click('#goStudy');
  ok(await p.locator('#study').isVisible(), '開始今天的學習');
  for (let i = 0; i < 10; i++) { await p.click('#stFlip'); await p.click(i % 3 ? '#stOk' : '#stNo'); }
  let guard = 0; while (await p.locator('#stFlip').count() && guard++ < 20) { await p.click('#stFlip'); await p.click('#stOk'); }
  ok((await p.locator('#study').innerText()).includes('完成'), '學完一輪');
  await p.click('#stEnd');
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('phrases500v1')));
  ok(Object.keys(st.s).length === 10, `學習紀錄 10 個（${Object.keys(st.s).length}）`);
  ok(await p.evaluate(ids => ids.every(id => window.PH[id - 1][2] === 1), Object.keys(st.s).map(Number)), '新片語來自選定的入門級');
  // 片語頁
  await p.click('.tabs button[data-pg="list"]');
  ok((await p.locator('#fcount').innerText()).includes(String(NP)), `片語頁共 ${NP} 個`);
  ok(await p.locator('#fc_ option').count() === 12, '情境選單：全部＋十一種情境');
  await p.selectOption('#fc_', 'chat');
  ok((await p.locator('#fcount').innerText()).includes('40'), '聊天常用短語 40 個');
  await p.selectOption('#fc_', '');
  await p.click('#flv .chip[data-lv="5"]');
  const n5 = await p.evaluate(() => window.PH.filter(r => r[2] === 5).length);
  ok((await p.locator('#fcount').innerText()).includes(String(n5)), '篩選熟練級');
  await p.fill('#fq', 'rain check');
  ok(await p.locator('#phRows .ph').count() === 0, '熟練級找不到進階級的 rain check');
  await p.click('#flv .chip[data-lv="0"]');
  ok(await p.locator('#phRows .ph').count() === 1, '全部級別搜尋得到 rain check');
  await p.fill('#fq', '');
  await p.locator('#phRows .ph').first().locator('button[data-a="fav"]').click();
  await p.selectOption('#fst', 'fav');
  ok(await p.locator('#phRows .ph').count() === 1, '收藏篩選');
  await p.selectOption('#fst', '');
  ok(await p.locator('#phRows > button[data-a="more"]').count() === 1, '顯示更多按鈕');
  await p.click('#phRows > button[data-a="more"]');
  ok(await p.locator('#phRows .ph').count() === 80, '顯示更多後 80 個');
  // 測驗
  await p.click('.tabs button[data-pg="quiz"]');
  await p.click('#qGo');
  for (let i = 0; i < 10; i++) { await p.locator('#qOpts .opt').first().click(); await p.click('#qN'); }
  ok((await p.locator('#study').innerText()).includes('測驗結果'), '測驗 10 題完成');
  await p.click('#qEnd');
  // 例句填空都能出題（抽查：有填空的題目，空格位置正確）
  const cz = await p.evaluate(() => { let n = 0; const bad = []; P.forEach(x => { const c = clozeOf(x); if (c) { n++; if (!c.includes('＿')) bad.push(x.p) } }); return { n, bad } });
  ok(cz.n >= 380 && !cz.bad.length, `例句填空可出題 ${cz.n} 個`);
  // 進度頁與備份
  await p.click('.tabs button[data-pg="stats"]');
  ok((await p.locator('#pg-stats').innerText()).includes('各級別'), '進度頁');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#bExp')]);
  ok(/phrases500_backup_\d{4}-\d\d-\d\d\.json/.test(dl.suggestedFilename()), '匯出備份檔名');
  await p.selectOption('#sTh', 'dark');
  ok(await p.evaluate(() => document.documentElement.classList.contains('dark')), '深色模式');
  // 重新開啟後紀錄還在
  await p.reload();
  ok(await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('phrases500v1')).s).length) >= 10, '重新開啟後紀錄還在');
  // 離線
  await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
  await ctx.setOffline(true); await p.reload();
  ok(await p.locator('#lvPick .chip').count() === 5, '離線也能開啟');
  await ctx.setOffline(false);
  // 寬度沒有超出手機畫面
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), '手機畫面沒有橫向捲動');
  // 舊版的學習紀錄（只有舊片語編號）在新版照常顯示
  const p2 = await ctx.newPage();
  await p2.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: { speak() {}, cancel() {}, getVoices: () => [], onvoiceschanged: null }, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t } });
  await p2.goto(URL0);
  await p2.evaluate(() => localStorage.setItem('phrases500v1', JSON.stringify({ v: 1, s: { 1: { st: 3, due: '2099-01-01', n: 3, ok: 3, ng: 0 }, 2: { st: 6, due: '2099-01-01', n: 6, ok: 6, ng: 0 } }, fav: [3], days: {}, quiz: [], set: { lv: 1, newN: 10, rate: 0.9, fs: 17, theme: 'auto' } })));
  await p2.reload();
  ok((await p2.locator('#pg-today').innerText()).includes(`2 / ${NP}`), '舊版學習紀錄在新版照常顯示');
  await p2.close();
  ok(!errs.length, '沒有程式錯誤' + (errs.length ? '：' + errs.join(' | ') : ''));
  await b.close(); process.exit(fail ? 1 : 0);
})();
