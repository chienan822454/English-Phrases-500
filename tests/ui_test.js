// 介面測試（Playwright／Chromium）：node tests/ui_test.js 網站網址
const { chromium } = require('playwright');
const URL0 = process.argv[2] || 'http://localhost:8080/';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('✗ ' + m) } else console.log('✓ ' + m) };
(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-TW' });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  // 測試用的朗讀（很快念完）和語音辨識（回傳 window.__say 的內容）
  await p.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', { value: { speak(u) { setTimeout(() => u.onend && u.onend(), 5) }, cancel() {}, getVoices: () => [{ name: 'Test US', lang: 'en-US' }, { name: 'Test TW', lang: 'zh-TW' }], onvoiceschanged: null }, configurable: true });
    window.SpeechSynthesisUtterance = function (t) { this.text = t };
    // 新版 Chromium 也有不加前綴的 SpeechRecognition，兩個都換成測試用的
    window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { setTimeout(() => { this.onresult && this.onresult({ results: [[{ transcript: window.__say || '' }]] }); this.onend && this.onend() }, 20) } abort() {} stop() {} };
  });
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
  ok((await p.locator('#study').innerText()).includes('口說練習') && await p.locator('#nxDlg').count() === 1, '做完會建議下一步（口說練習、對話、聽力播放）');
  ok(await p.locator('#nxWeak').count() === 1, '做完會建議練常忘的片語（答錯過的）');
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
  // 🎤 口說練習（看中文說英文）
  await p.click('.tabs button[data-pg="today"]');
  await p.click('#goSpeak');
  ok((await p.locator('#study').innerText()).includes('看中文說英文'), '口說練習：先看中文');
  await p.click('#fc [data-a="hint"]');
  ok((await p.locator('.hintline').innerText()).includes('_'), '口說練習：💡 提示只給第一個字母');
  await p.evaluate(() => { window.__say = 'banana' });
  await p.click('#fc [data-a="sayen"]');
  await p.waitForFunction(() => document.querySelector('#say') && document.querySelector('#say').textContent.includes('聽到'));
  ok(await p.locator('#stOk').count() === 0 && (await p.locator('#say').innerText()).includes('再說一次'), '口說練習：沒說對先不給答案，可以看提示再說一次');
  let spoke = 0, perfect = 0, quiet = false;
  for (let k = 0; k < 40 && await p.locator('#stEnd').count() === 0; k++) {
    if (k === 3 && await p.locator('#fc [data-a="quiet"]').count()) {
      // 🤫 現在不方便說話：這次改成看英文想中文
      await p.click('#fc [data-a="quiet"]');
      quiet = await p.locator('#fc .en').count() === 1 && await p.locator('#fc [data-a="sayen"]').count() === 0;
    }
    if (await p.locator('#fc [data-a="sayen"]').count()) {
      await p.evaluate(() => { window.__say = BYID[S.q[0]].p });
      await p.click('#fc [data-a="sayen"]');
      await p.waitForSelector('#stOk');
      spoke++; if ((await p.locator('#fc').innerText()).includes('100 分')) perfect++;
    } else if (await p.locator('#stFlip').count()) await p.click('#stFlip');
    await p.click('#stOk');
  }
  ok(spoke >= 3 && perfect === spoke, `口說練習：說對就 100 分（${perfect}/${spoke}）`);
  ok(quiet, '口說練習：🤫 不方便說話時改看英文');
  // 評分：人名地名不算、數字、單複數、同音字都算對；說錯的字還是扣分
  const sc = await p.evaluate(() => [scoreSpeech("I'm from Taichung. How about you?", ["I'm from tai chung how about you"]).score, scoreSpeech('It takes about five minutes on foot.', ['it takes about 5 minute on foot']).score, scoreSpeech("Nice to meet you, too. I'm Ben.", ["nice to meet you two I'm Benn"]).score, scoreSpeech('Here you are.', ['hear you are']).score, scoreSpeech('look for', ['look after']).score]);
  ok(sc.slice(0, 4).every(x => x === 100) && sc[4] < 80, `評分公平：常見辨識差異算對、說錯的字扣分（${sc.join('/')}）`);
  await p.click('#stEnd');
  // 🎭 日常對話
  await p.click('.tabs button[data-pg="dlg"]');
  ok(await p.locator('#pg-dlg .dl').count() === 22, '對話頁：22 段對話');
  await p.locator('#pg-dlg .dl[data-id="greet-1"]').click();
  await p.click('#dListen');
  await p.waitForSelector('#dListen', { timeout: 15000 });
  ok(true, '對話：🎧 聽整段播完');
  await p.click('#dRole0');
  ok((await p.locator('.turn .prompt').innerText()).length > 0, 'Role Play：輪到你時，要說的句子直接顯示在下方');
  let wrongStays = null;
  for (let k = 0; k < 20 && await p.locator('#dEnd').count() === 0; k++) {
    await p.waitForSelector('#dMic, #dEnd', { timeout: 15000 });
    if (await p.locator('#dEnd').count()) break;
    const i = await p.evaluate(() => D.i);
    if (wrongStays === null) {
      // 說錯：留在這一句（不自動跳），可以再說一次
      await p.evaluate(() => { window.__say = 'banana apple' });
      await p.click('#dMic');
      await p.waitForFunction(() => document.querySelector('#dSay') && document.querySelector('#dSay').textContent.includes('分'));
      await p.waitForTimeout(1600);
      wrongStays = await p.evaluate(i0 => D.i === i0 && D.mode === 'role', i);
    }
    // 說對：1.2 秒後自動換下一句
    await p.evaluate(() => { window.__say = D.d.l[D.i][1] });
    await p.click('#dMic');
    await p.waitForFunction(i0 => !D || D.i !== i0 || D.mode === 'done', i, { timeout: 8000 });
  }
  ok(wrongStays === true, 'Role Play：說錯不會自動跳下一句');
  ok((await p.locator('#dEnd').innerText()).includes('平均 100 分'), '對話 Role Play：每句都說對，平均 100 分');
  ok(await p.evaluate(() => store.dlg['greet-1'].best === 100), '對話成績有記錄');
  ok(await p.locator('#dNextDlg').count() === 1, '對話練好後可以直接「▶ 下一段」');
  await p.click('#dBack');
  ok((await p.locator('#pg-dlg .dl[data-id="greet-1"]').innerText()).includes('最佳 100 分'), '對話列表顯示最佳分數');
  // 🎧 聽力自動播放
  await p.click('.tabs button[data-pg="today"]');
  await p.click('#goListen');
  ok((await p.locator('#study').innerText()).includes('1 / '), '聽力播放：從第 1 個開始');
  await p.waitForFunction(() => /・2 \//.test(document.querySelector('#study').innerText), null, { timeout: 15000 });
  ok(true, '聽力播放：自動換到下一個');
  await p.click('#lsGap');
  ok(await p.evaluate(() => store.set.lsGap === true), '聽力播放：🗣 跟讀模式可以打開');
  await p.click('#lsGap');
  await p.click('#lsPause');
  ok((await p.locator('#lsPause').innerText()).includes('繼續'), '聽力播放：可以暫停');
  await p.click('#lsNext');
  ok((await p.locator('#study').innerText()).includes('3 / '), '聽力播放：⏭ 下一個');
  await p.click('#lsX');
  ok(await p.locator('#study').isHidden(), '聽力播放：結束');
  // 🎯 3 個月聊天計畫
  ok((await p.locator('#pg-today').innerText()).includes('3 個月聊天計畫') && await p.locator('#planToday').count() === 1, '今日頁：可以開始 3 個月計畫');
  await p.click('#planToday');
  ok((await p.locator('#pg-today').innerText()).includes('第 1 週（共 13 週）') && (await p.locator('#pg-today').innerText()).includes('本週主題'), '計畫：第 1 週、本週主題');
  await p.evaluate(() => { store.plan.start = addDays(today(), -28); save(); render() });
  const planTxt = await p.locator('#pg-today').innerText();
  ok(planTxt.includes('第 5 週') && planTxt.includes('落後') && planTxt.includes('下一個檢查點'), '計畫：算出第幾週、落後多少、下一個檢查點');
  await p.click('#planDlg');
  ok(await p.evaluate(() => D && D.d.c === 'plan'), '計畫：🎭 本週對話打開本週主題的對話');
  await p.click('#dX');
  await p.click('#planPh');
  ok(await p.evaluate(() => S && S.q.every(id => BYID[id].c === 'plan')), '計畫：▶ 練本週主題片語');
  await p.click('#stX');
  // 🔄 有新版本時的「立即更新」
  await p.evaluate(() => showUpdate());
  ok((await p.locator('#upd').innerText()).includes('立即更新'), '新版本提示有「立即更新」');
  await p.click('#updX');
  // 例句填空都能出題（抽查：有填空的題目，空格位置正確）
  const cz = await p.evaluate(() => { let n = 0; const bad = []; P.forEach(x => { const c = clozeOf(x); if (c) { n++; if (!c.includes('＿')) bad.push(x.p) } }); return { n, bad } });
  ok(cz.n >= 380 && !cz.bad.length, `例句填空可出題 ${cz.n} 個`);
  // 進度頁與備份
  // 💾 備份提醒：學過 30 個以上、還沒備份過 → 今日頁提醒
  await p.evaluate(() => { P.slice(0, 40).forEach(x => { if (!rec(x.id)) grade(x.id, true) }) });
  await p.click('.tabs button[data-pg="today"]');
  ok((await p.locator('#pg-today').innerText()).includes('記得備份'), '今日頁：學過 30 個以上還沒備份會提醒');
  await p.click('#goBackup');
  ok((await p.locator('#bkLast').innerText()).includes('還沒匯出過'), '去備份：顯示還沒匯出過');
  ok((await p.locator('#pg-stats').innerText()).includes('各級別'), '進度頁');
  // 🎤 麥克風測試、結束計畫
  await p.evaluate(() => { window.__say = 'hello' });
  await p.click('#sMic');
  await p.waitForFunction(() => document.querySelector('#sMicRes').textContent.includes('聽到'));
  ok((await p.locator('#sMicRes').innerText()).includes('可以用'), '設定：🎤 麥克風測試');
  p.once('dialog', d => d.accept());
  await p.click('#sPlanEnd');
  ok(await p.evaluate(() => store.plan === null), '設定：可以結束 3 個月計畫');
  ok((await p.locator('#pg-stats').innerText()).includes('常忘的片語') && await p.locator('#wkSpeak').count() === 1, '進度頁：常忘的片語清單和練習按鈕');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#bExp')]);
  ok(/phrases500_backup_\d{4}-\d\d-\d\d\.json/.test(dl.suggestedFilename()), '匯出備份檔名');
  ok(await p.evaluate(() => store.lastBackup === today()) && (await p.locator('#bkLast').innerText()).includes('上次匯出'), '匯出後記下備份日期');
  await p.click('.tabs button[data-pg="today"]');
  ok(!(await p.locator('#pg-today').innerText()).includes('記得備份'), '備份後今日頁不再提醒');
  await p.click('.tabs button[data-pg="stats"]');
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
  // 📱 iPhone：靜音模式提醒、語音辨識要打開聽寫
  const ctxI = await b.newContext({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  const pi = await ctxI.newPage();
  await pi.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: { speak(u) { setTimeout(() => u.onend && u.onend(), 5) }, cancel() {}, getVoices: () => [] }, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t } });
  await pi.goto(URL0);
  ok(await pi.evaluate(() => IOS && recErr('service-not-allowed').includes('啟用聽寫') && recErr('not-allowed').includes('網站設定')), 'iPhone：語音辨識錯誤會說明要打開聽寫、允許麥克風');
  await pi.click('#goListen');
  ok((await pi.locator('#study').innerText()).includes('靜音'), 'iPhone：聽力播放提醒關掉靜音模式');
  await ctxI.close();
  // 舊版的學習紀錄（只有舊片語編號）在新版照常顯示
  const p2 = await ctx.newPage();
  await p2.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: { speak() {}, cancel() {}, getVoices: () => [], onvoiceschanged: null }, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t } });
  await p2.goto(URL0);
  await p2.evaluate(() => localStorage.setItem('phrases500v1', JSON.stringify({ v: 1, s: { 1: { st: 3, due: '2099-01-01', n: 3, ok: 3, ng: 0 }, 2: { st: 6, due: '2099-01-01', n: 6, ok: 6, ng: 0 } }, fav: [3], days: {}, quiz: [], set: { lv: 1, newN: 10, rate: 0.9, fs: 17, theme: 'auto' } })));
  await p2.reload();
  ok((await p2.locator('#pg-today').innerText()).includes(`2 / ${NP}`), '舊版學習紀錄在新版照常顯示');
  await p2.waitForSelector('#toast.on', { timeout: 5000 }).catch(() => {});
  ok((await p2.locator('#toast').innerText()).includes('已更新到 V'), '更新後第一次開啟：顯示這版的新功能');
  await p2.close();
  ok(!errs.length, '沒有程式錯誤' + (errs.length ? '：' + errs.join(' | ') : ''));
  await b.close(); process.exit(fail ? 1 : 0);
})();
