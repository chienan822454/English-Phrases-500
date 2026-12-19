// 介面測試（Playwright／Chromium）：node tests/ui_test.js 網站網址
// （含 V1.6.0 💬 追問模式：規則、打字和 🎤 完整一輪、辨識失敗改打字、晚到的辨識結果、離線、不存回答；
//  V1.6.1：🎤「說完了」保留剛才說的話、「取消」不要、啟動中／逾時、設定頁 🎙️ 錄音測試（Chromium 假麥克風＋模擬權限）；
//  V1.6.2：錄音測試等權限時頁面暫時變成背景（模擬 document.hidden）、權限在背景才拿到、▶ 播放錄音）
const { chromium } = require('playwright');
const URL0 = process.argv[2] || 'http://localhost:8080/';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('✗ ' + m) } else console.log('✓ ' + m) };
(async () => {
  // 假麥克風（Chromium 內建的測試音源）：錄音測試真的用 getUserMedia＋MediaRecorder 錄、播放；不是實體麥克風
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-TW' });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  // 測試用的朗讀（很快念完）和語音辨識（回傳 window.__say 的內容）
  await p.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', { value: { speak(u) { (window.__spoken = window.__spoken || []).push(u.text); setTimeout(() => u.onend && u.onend(), 5) }, cancel() {}, getVoices: () => [{ name: 'Test US', lang: 'en-US' }, { name: 'Test TW', lang: 'zh-TW' }], onvoiceschanged: null }, configurable: true });
    window.SpeechSynthesisUtterance = function (t) { this.text = t };
    // 新版 Chromium 也有不加前綴的 SpeechRecognition，兩個都換成測試用的
    // 一次辨識：先通知開始聽（onstart；__srNoStart＝一直沒開始），回傳 window.__say（__sayErr＝出錯、__sayDelay＝晚一點才回來）；
    // __sayHold＝一直聽，要按「說完了」（stop）才交回結果；abort 會像瀏覽器一樣晚一點送 aborted 錯誤和結束通知
    // 🎙️ 開口說用連續聽寫（continuous）：每次 start 依序用 window.__talk 的一段 {say:[句子], end:true＝說完自己停, err:錯誤}
    window.__srStarts = 0;
    window.SpeechRecognition = window.webkitSpeechRecognition = class {
      start() {
        window.__srStarts++;
        if (this.continuous) {
          const s = (window.__talk || []).shift() || { say: [] };
          setTimeout(() => {
            if (s.err) { this.onerror && this.onerror({ error: s.err }); this.onend && this.onend(); return }
            const res = (s.say || []).map(t => { const r = [{ transcript: t }]; r.isFinal = true; return r });
            if (res.length) this.onresult && this.onresult({ resultIndex: 0, results: res });
            if (s.end || this.stopReq) this.onend && this.onend(); else this.open = true;
          }, 30);
          return;
        }
        const say = window.__say || '', err = window.__sayErr;
        this.say = say;
        if (!window.__srNoStart) setTimeout(() => this.onstart && this.onstart(), 5);
        if (window.__sayHold) { this.held = true; return }
        setTimeout(() => { if (err) this.onerror && this.onerror({ error: err }); else this.onresult && this.onresult({ results: [[{ transcript: say }]] }); this.onend && this.onend() }, window.__sayDelay || 20)
      }
      abort() { this.open = false; window.__srAborts = (window.__srAborts || 0) + 1; if (!this.continuous) setTimeout(() => { this.onerror && this.onerror({ error: 'aborted' }); this.onend && this.onend() }, 15) }
      stop() {
        if (this.held) { this.held = false; setTimeout(() => { this.onresult && this.onresult({ results: [[{ transcript: this.say }]] }); this.onend && this.onend() }, 30); return }
        if (this.open) { this.open = false; setTimeout(() => this.onend && this.onend(), 10) } else this.stopReq = true
      }
    };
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
  // 🎙️ 開口說
  ok(await p.locator('#talkCard .tp').count() === 12, '對話頁：🎙️ 開口說 12 個主題（自我介紹＋11 種情境）');
  // App 找片語（你說的話）和 build.py（範例回答）的規則一致：範例回答標的片語 App 都找得到；App 多找到的只有檢查過、合理的（I was so happy＝I'm so happy）
  // 這題同字不同義、排除掉的片語（nx）App 一定也找得到（排除才有意義），但不算多找到
  const tk = await p.evaluate(() => { const miss = [], extra = []; TALK.forEach(t => { const js = findPhrases(t.a), nx = t.nx || []; t.ph.concat(nx).filter(id => !js.includes(id)).forEach(id => miss.push(t.id + ':' + BYID[id].p)); js.filter(id => !t.ph.includes(id) && !nx.includes(id)).forEach(id => extra.push(t.id + ':' + BYID[id].p)) }); return { n: TALK.length, miss, extra } });
  const okExtra = ["t-feel-4:I'm so happy."];
  ok(tk.n === 56 && !tk.miss.length && tk.extra.every(e => okExtra.includes(e)), `開口說 56 題：範例回答標的片語 App 都找得到${tk.miss.length || tk.extra.length ? '（少：' + tk.miss.join('、') + '；多：' + tk.extra.join('、') + '）' : ''}`);
  const fp = await p.evaluate(() => ['I ran into my old friend and we ended up eating out', 'Can you give me a ride home?', 'I looked it up online', "I'm sorry to hear that", 'I got stuck in traffic', 'She tried on two jackets', 'Do you want me to show you?'].map(s => findPhrases(s).map(id => BYID[id].p).join('/')));
  ok(fp.join('|') === "run into/end up/eat out|give someone a ride|look up|I'm sorry to hear that.|stuck in traffic|try on|", `找片語：過去式、someone、look it up、重疊只算長的、me to 不算 Me too（${fp.join(' | ')}）`);
  await p.locator('#talkCard .tp[data-tc="intro"]').click();
  ok((await p.locator('#study').innerText()).includes('Tell me about yourself'), '開口說：顯示題目（自我介紹）');
  await p.evaluate(() => { window.__srStarts = 0; window.__talk = [{ say: ['Hi my name is Alex'], end: true }, { say: ['I like to hang out with friends'] }] });
  await p.click('#tkGo');
  await p.waitForFunction(() => window.__srStarts >= 2 && document.querySelector('#tkLive') && document.querySelector('#tkLive').textContent.includes('hang out'), null, { timeout: 5000 });
  ok((await p.locator('#tkLive').innerText()).includes('Alex'), '開口說：辨識中途停了會自動接著聽，前面說的還在');
  await p.click('#tkStop');
  await p.waitForSelector('#tkAgain', { timeout: 5000 });
  const tr = await p.evaluate(() => ({ w: T.res.w, ph: T.res.ph.map(id => BYID[id].p).join('/'), txt: document.querySelector('#study').innerText }));
  ok(tr.w === 12 && tr.ph === 'my name is/hang out' && tr.txt.includes('用到的片語'), `開口說：說完顯示字數和用到的片語（${tr.w} 字：${tr.ph}）`);
  ok(await p.evaluate(() => store.talkLog.length === 1 && store.talkLog[0].tx.includes('Alex') && store.talk['t-intro-1'].n === 1), '開口說：紀錄存下來（自我介紹保留說的內容）');
  await p.click('#tkFin');
  ok(await p.locator('#study').isHidden() && (await p.locator('#talkCard').innerText()).includes('練過 1 / 56'), '開口說：完成後回到對話頁，顯示練過幾題');
  await p.locator('#talkCard .tp[data-tc="verbs"]').click();
  ok((await p.locator('#study').innerText()).includes('第 1 / 5 題'), '開口說：一個主題連續 5 題');
  await p.evaluate(() => { window.__talk = [{ say: ['I wake up at seven'], end: true }, { err: 'not-allowed' }, { say: ['and then I get up'] }] });
  await p.click('#tkGo');
  await p.waitForSelector('#tkResume', { timeout: 5000 });
  ok(!(await p.locator('.tkmsg').innerText()).includes('網站設定'), '開口說：自動接不上時（iPhone）停下來讓你按「繼續說」，不顯示權限說明');
  await p.click('#tkResume');
  await p.waitForFunction(() => document.querySelector('#tkLive') && document.querySelector('#tkLive').textContent.includes('get up'), null, { timeout: 5000 });
  await p.click('#tkStop');
  await p.waitForSelector('#tkNext', { timeout: 5000 });
  ok(await p.evaluate(() => T.res.ph.map(id => BYID[id].p).join('/') === 'wake up/get up'), '開口說：按「繼續說」接著說的內容也算進去');
  await p.click('#tkNext');
  ok((await p.locator('#study').innerText()).includes('第 2 / 5 題'), '開口說：下一題');
  await p.evaluate(() => { store.set.talkSec = 2; window.__talk = [{ say: ['I like to sleep in on Saturdays'] }] });
  await p.click('#tkGo');
  await p.waitForSelector('#tkNext', { timeout: 8000 });
  ok(await p.evaluate(() => T.res.sec === 2 && T.res.ph.includes(490)), '開口說：時間到自動停止、顯示結果');
  await p.evaluate(() => { store.set.talkSec = 60; save(); window.__talk = [{ err: 'service-not-allowed' }] });
  await p.click('#tkNext');
  await p.click('#tkGo');
  await p.waitForSelector('.tkmsg', { timeout: 5000 });
  ok(await p.locator('#tkGo').count() === 1 && (await p.locator('.tkmsg').innerText()).includes('語音辨識'), '開口說：一開始就不能辨識時，說明原因、可以再按一次');
  await p.evaluate(() => openTalk(['t-chat-1', 't-chat-2'], '測試'));
  for (let k = 0; k < 2; k++) {
    await p.evaluate(() => { window.__talk = [{ say: ['These days I watch videos by the way'] }] });
    await p.click('#tkGo');
    await p.waitForFunction(() => document.querySelector('#tkLive') && document.querySelector('#tkLive').textContent.includes('videos'), null, { timeout: 5000 });
    await p.click('#tkStop');
    await p.waitForSelector(k ? '#tkFin' : '#tkNext', { timeout: 5000 });
    await p.click(k ? '#tkFin' : '#tkNext');
  }
  ok((await p.locator('#study').innerText()).includes('完成 2 題'), '開口說：連續幾題做完，顯示總共說了多久、幾個字、用到的片語');
  await p.click('#tkDone');
  // V1.5.1 提示調整：補充說法只顯示文字（不連片語卡）、小提醒、同字不同義的片語不算用到；舊版的練習紀錄照常
  await p.evaluate(() => openTalk(['t-travel-2'], '測試'));
  const tv = await p.evaluate(() => ({ xp: [...document.querySelectorAll('#study .tkx .xp')].map(e => e.textContent), chips: [...document.querySelectorAll('#study [data-ph]')].map(e => e.textContent) }));
  ok(tv.xp.length === 3 && tv.xp[0].includes('on your right') && tv.xp.some(x => x.includes('show you on the map')) && tv.chips.join('/') === 'Go straight./Turn left.', `開口說：補充說法只顯示文字、不連到片語卡（${tv.xp.join('、')}）`);
  await p.click('#tkX');
  await p.evaluate(() => { store.talk['t-feel-3'] = { n: 1, best: 30, last: '2026-12-10' }; store.talkLog.push({ d: '2026-12-10', id: 't-feel-3', sec: 40, w: 30, ph: [118, 170, 410, 185] }); save(); openTalk(['t-feel-3'], '測試') });
  ok(!(await p.locator('#study .chips').first().innerText()).includes('Feel better') && (await p.locator('#study .tkx').innerText()).includes('feel better'), '開口說 t-feel-3：Feel better.（祝早日康復）不列為提示，feel better 是補充說法');
  await p.evaluate(() => { window.__talk = [{ say: ["I'm stressed out at work so I take a break and then I feel better"] }] });
  await p.click('#tkGo');
  await p.waitForFunction(() => document.querySelector('#tkLive') && document.querySelector('#tkLive').textContent.includes('better'), null, { timeout: 5000 });
  await p.click('#tkStop');
  await p.waitForSelector('#tkFin', { timeout: 5000 });
  const fb = await p.evaluate(() => ({ ph: T.res.ph.map(id => BYID[id].p), all: findPhrases(T.res.tx).map(id => BYID[id].p), n: store.talk['t-feel-3'].n, prev: !!T.res.prev }));
  ok(!fb.ph.includes('Feel better.') && fb.all.includes('Feel better.') && fb.ph.includes("I'm stressed out.") && fb.ph.includes('take a break'), `開口說：這題的 feel better 不算成 Feel better.（${fb.ph.join('/')}）`);
  ok(fb.n === 2 && fb.prev && (await p.locator('#study').innerText()).includes('上次'), '開口說：舊版的練習紀錄（同一個題目編號）照常接著算');
  await p.click('#tkFin');
  await p.evaluate(() => openTalk(['t-chat-4'], '測試'));
  await p.click('#study .tkm summary');
  ok((await p.locator('#study .tktip').innerText()).includes('Speaking of') && await p.locator('#study .tkx').count() === 0, '開口說：範例回答下面有小提醒（沒有補充說法的題目不顯示）');
  await p.click('#tkX');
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
  ok(await p.locator('#planTalk').count() === 1 && await p.locator('#planQuiz').count() === 1 && (await p.locator('#pg-today').innerText()).includes('本週學了'), '計畫：有 🎙️ 本週開口說、📝 本週小考，顯示本週學了幾天');
  await p.click('#planTalk');
  ok(await p.evaluate(() => T && T.ids.length === 5 && T.ids.every(id => TBYID[id].c === 'plan')), '計畫：🎙️ 本週開口說＝本週主題的 5 題');
  await p.click('#tkX');
  await p.click('#planQuiz');
  ok(await p.evaluate(() => Q && Q.label === '本週小考' && Q.items.length >= 10 && Q.items.every(it => rec(it.x.id))), '計畫：📝 本週小考考學過的片語');
  for (let k = 0; k < 25 && await p.locator('#qEnd').count() === 0; k++) { await p.locator('#qOpts .opt').first().click(); await p.click('#qN'); }
  ok((await p.locator('#study').innerText()).includes('本週小考結果'), '計畫：本週小考有結果');
  await p.click('#qEnd');
  ok((await p.locator('#pg-today').innerText()).includes('本週小考：最好'), '計畫卡顯示本週小考的成績');
  await p.evaluate(() => { store.plan.start = addDays(today(), -21); save(); render() });
  ok(await p.locator('#planIntro').count() === 1, '計畫：第 4 週有「🎙️ 檢查點：1 分鐘自我介紹」');
  await p.evaluate(() => { store.plan.start = addDays(today(), 3); save(); render() });
  ok((await p.locator('#pg-today').innerText()).includes('✅ 起點') && await p.locator('#planIntro').count() === 1, '計畫開始前：先做 1 分鐘自我介紹當起點（已做過會顯示）');
  await p.evaluate(() => { store.plan.start = addDays(today(), -28); save(); render() });
  ok(await p.locator('#goTalk').count() === 1, '今日頁：🎙️ 開口說建議');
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
  ok((await p.locator('#tkStats').innerText()).includes('自我介紹紀錄') && await p.locator('#tkStats details').count() === 1, '進度頁：🎙️ 開口說紀錄（自我介紹每次說了什麼）');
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
  // 💬 追問模式（離線也能用：打字＋內建規則，不用網路）
  await p.click('.tabs button[data-pg="dlg"]');
  ok(await p.locator('#fuCard .fut').count() === 5 && await p.locator('#talkCard .tp').count() === 12 && await p.locator('#fuCard .tp').count() === 0 && await p.evaluate(() => !navigator.onLine), '追問模式：離線時對話頁也有 💬 追問模式（5 題），和 🎙️ 開口說分開');
  ok(await p.evaluate(() => FU_TOPICS.every(t => TBYID[t.id] && t.r.length >= 5)), '追問模式：題目都是開口說裡現有的題目（編號對得到）');
  const fx = await p.evaluate(() => [
    ['t-greet-2', 'I watched a movie.'], ['t-greet-2', 'I stayed home.'], ['t-greet-2', 'I went hiking.'], ['t-greet-2', 'It was my birthday.'],
    ['t-greet-2', "I didn't go hiking. I stayed home."], ['t-greet-2', "i didn't go hiking i stayed home"], ['t-greet-2', 'I watched a movie with my friend'],
    ['t-greet-2', "I didn't go hiking."], ['t-greet-2', 'I wanted to go hiking, but it rained.'], ['t-greet-2', "I'm going to go hiking next weekend."],
    ['t-greet-2', 'I watched a movie and went shopping.'], ['t-greet-2', 'Not bad.'], ['t-greet-2', 'I was sick, so I stayed home.'],
    ['t-greet-2', ''], ['t-greet-2', '   '], ['t-greet-2', 'um'], ['t-greet-2', '我去爬山'],
    ['t-food-1', "I don't like spicy food. I like sushi."], ['t-food-1', 'I like sushi and ramen.'], ['t-travel-1', "I don't drive. I take the bus."],
    ['t-travel-1', 'I take the bus and then the MRT.'], ['t-verbs-2', "I don't like hiking. I like watching movies."], ['t-verbs-1', 'I eat breakfast and drink coffee.'],
    ['t-greet-2', 'I watched a documentary about hiking.'], ['t-greet-2', 'I live near the mountains.'], ['t-greet-2', 'I watched my little brother.'],
    ['t-greet-2', 'I hiked.'], ['t-greet-2', 'Hiking.'], ['t-greet-2', 'Hiking with my friends.'], ['t-greet-2', 'We went on a hike.'],
    ['t-verbs-2', 'I like to hike.'], ['t-verbs-2', 'I like hiking.'], ['t-verbs-2', 'I live near the mountains.'], ['t-verbs-2', 'I watch a lot of hiking videos.'], ['t-verbs-2', 'I watch my kids.'],
  ].map(([t, a]) => { const r = fuPick(t, a); return r.k + ':' + (r.en || '') }));
  const fe = ['rule:What did you watch?', 'rule:What did you do at home?', 'rule:Where did you go hiking?', 'generic:Can you tell me a little more?',
    'rule:What did you do at home?', 'rule:What did you do at home?', 'rule:What did you watch?',
    'instead:Oh, what did you do instead?', 'rule:Oh no. So what did you do?', 'generic:Can you tell me a little more?',
    'multi:Which part did you enjoy the most?', 'rule:Nice! What did you do?', 'rule:Oh no. Are you feeling better now?',
    'empty:', 'empty:', 'empty:', 'noEnglish:',
    'rule:How often do you eat it?', 'multi:Which one do you like the most?', 'rule:Is the bus usually on time?',
    'multi:How long does the whole trip take?', 'rule:What do you like to watch?', 'rule:Do you eat breakfast at home or on the way?',
    'rule:What did you watch?', 'generic:Can you tell me a little more?', 'rule:What did you do together?',
    'rule:Where did you go hiking?', 'rule:Where did you go hiking?', 'rule:Where did you go hiking?', 'rule:Where did you go hiking?',
    'rule:Where do you like to go hiking?', 'rule:Where do you like to go hiking?', 'generic:Can you tell me a little more?', 'rule:What do you like to watch?', 'rule:What do you usually do together?'];
  const fbad = fe.map((e, i) => fx[i] === e ? '' : `#${i} ${fx[i]}≠${e}`).filter(Boolean);
  ok(!fbad.length, '追問規則：看電影→What did you watch?、待在家→at home、爬山→Where did you go hiking?、否定、想做沒做、兩件事、聽不懂、空白；只提到山或爬山影片不問去哪裡爬山、watched my little brother 不問看了什麼' + (fbad.length ? '：' + fbad.join(' | ') : ''));
  ok(await p.evaluate(() => fuPick('t-greet-2', 'I watched a movie. '.repeat(40)).k === 'rule' && fuPick('t-greet-2', 'x'.repeat(400) + ' I watched a movie').k === 'generic'), '追問規則：回答最多看前 300 個字');
  const st0 = await p.evaluate(() => ({ keys: Object.keys(store).sort().join(), talk: JSON.stringify([store.talk, store.talkLog]), day: store.days[today()] || 0 }));
  await p.evaluate(() => { window.__srStarts = 0; window.__spoken = [] });
  await p.locator('#fuCard .fut').first().click();
  ok((await p.locator('#study').innerText()).includes('How was your weekend?') && (await p.locator('#study').innerText()).includes('你週末過得怎麼樣？'), '追問模式：顯示題目和中文');
  ok(await p.evaluate(() => window.__srStarts === 0 && window.__spoken.includes('How was your weekend?')), '追問模式：開始時念題目，不會自動開麥克風');
  await p.click('#fuGo');
  ok(await p.evaluate(() => FU.st === 'a1') && (await p.locator('#fuMsg').innerText()).includes('還沒有回答'), '追問模式：沒回答就送出，不會往下走');
  await p.fill('#fuIn', 'um'); await p.click('#fuGo');
  ok(await p.evaluate(() => FU.st === 'a1'), '追問模式：只有 um 不算回答');
  await p.fill('#fuIn', "I didn't go hiking. I stayed home."); await p.click('#fuGo');
  ok(await p.evaluate(() => FU.st === 'a2') && (await p.locator('#study').innerText()).includes('What did you do at home?'), "追問模式（打字）：I didn't go hiking. I stayed home. → What did you do at home?");
  await p.click('#fuEdit');
  ok(await p.inputValue('#fuIn') === "I didn't go hiking. I stayed home.", '追問模式：可以回去改剛才的回答（字還在）');
  await p.fill('#fuIn', 'I watched a movie with my friend <b>x</b>'); await p.click('#fuGo');
  ok((await p.locator('#study').innerText()).includes('What did you watch?'), '追問模式：改成 I watched a movie with my friend → What did you watch?');
  await p.click('#fuFin');
  ok(await p.evaluate(() => FU.st === 'a2') && (await p.locator('#fuMsg').innerText()).includes('還沒有回答'), '追問模式：第二個回答空白，不算完成');
  await p.fill('#fuIn', 'A comedy.'); await p.evaluate(() => { fuFin(); fuFin() });
  const fd = await p.evaluate(() => ({ st: FU.st, me: [...document.querySelectorAll('#study .fume')].map(e => e.textContent), b: document.querySelectorAll('#study .fume b').length, day: store.days[today()] || 0 }));
  ok(fd.st === 'done' && fd.me.join('|') === 'I watched a movie with my friend <b>x</b>|A comedy.' && fd.b === 0, '追問模式：完成一輪，回答原樣顯示（不當成 HTML）');
  ok(fd.day === st0.day + 1, '追問模式：連按兩次「完成」只算一次');
  ok((await p.locator('#study').innerText()).includes('How about you? How was your weekend?') && !/\d+ 分/.test(await p.locator('#study').innerText()), '追問模式：完成後建議把問題丟回去，不打分數');
  await p.click('#fuZh');
  ok(!(await p.locator('#study').innerText()).includes('你週末過得怎麼樣？'), '追問模式：可以關掉中文');
  await p.click('#fuZh');
  await p.click('#fuRe');
  ok(await p.evaluate(() => FU.st === 'a1') && await p.inputValue('#fuIn') === '', '追問模式：🔁 再答一次');
  // 🎤（測試用的語音辨識）：結果接在打好的字後面，不會自動送出
  await p.fill('#fuIn', 'Well,'); await p.evaluate(() => { window.__say = 'I went hiking'; window.__srStarts = 0 });
  await p.click('#fuMic');
  await p.waitForFunction(() => document.querySelector('#fuIn') && document.querySelector('#fuIn').value.includes('hiking'));
  ok(await p.inputValue('#fuIn') === 'Well, I went hiking' && await p.evaluate(() => FU.st === 'a1' && !FU.lis && window.__srStarts === 1), '追問模式 🎤：辨識結果接在打好的字後面，送出前可以改');
  await p.click('#fuGo');
  ok((await p.locator('#study').innerText()).includes('Where did you go hiking?'), '追問模式 🎤：I went hiking → Where did you go hiking?');
  await p.evaluate(() => { window.__say = '' });
  await p.fill('#fuIn', 'Near Taipei.'); await p.click('#fuMic');
  await p.waitForSelector('#fuMsg');
  ok((await p.locator('#fuMsg').innerText()).includes('沒有聽到') && await p.inputValue('#fuIn') === 'Near Taipei.' && await p.evaluate(() => FU.st === 'a2'), '追問模式 🎤：沒聽到聲音不算回答，打好的字還在');
  await p.evaluate(() => { window.__sayErr = 'network' });
  await p.click('#fuMic');
  await p.waitForFunction(() => document.querySelector('#fuMsg') && document.querySelector('#fuMsg').textContent.includes('網路'));
  ok((await p.locator('#fuMsg').innerText()).includes('打字') && await p.inputValue('#fuIn') === 'Near Taipei.', '追問模式 🎤：辨識失敗時說明原因、可以改用打字，打好的字還在');
  // V1.6.1：「■ 說完了」＝交回剛才說的話（放進框裡、接在打好的字後面、不自動送出）；「✕ 取消」＝這次不要
  await p.evaluate(() => { window.__sayErr = ''; window.__say = 'I read a book'; window.__sayHold = true; window.__spoken = [] });
  await p.fill('#fuIn', 'Near Taipei.'); await p.click('#fuMic');
  await p.waitForFunction(() => /說完了/.test(document.querySelector('#fuMic').textContent));
  ok(await p.locator('#study [data-a="sayQ"]').isDisabled() && await p.locator('#fuFin').isDisabled() && await p.locator('#fuCancel').isVisible() && await p.evaluate(() => FU.lis === 'listening' && document.querySelector('#fuIn').readOnly) && (await p.locator('#fuLive').innerText()).includes('正在聽'), '追問模式：正在聽的時候不能朗讀、不能送出，有「■ 說完了」和「✕ 取消」');
  await p.evaluate(() => fuFin());
  ok(await p.evaluate(() => FU.st === 'a2' && FU.lis === 'listening'), '追問模式：正在聽的時候不會送出');
  await p.click('#fuMic');
  ok(await p.evaluate(() => FU.lis === 'finishing') && await p.locator('#fuMic').isDisabled() && (await p.locator('#fuMic').innerText()).includes('轉成文字'), '追問模式：按「■ 說完了」後顯示「轉成文字中」');
  await p.waitForFunction(() => !FU.lis);
  ok(await p.inputValue('#fuIn') === 'Near Taipei. I read a book' && await p.evaluate(() => FU.st === 'a2' && !FU.mic && recNow === null) && (await p.locator('#fuMsg').innerText()).includes('已放進框裡'), '追問模式：按「■ 說完了」保留剛才說的話，接在打好的字後面，不自動送出');
  await p.waitForTimeout(100);
  ok(await p.inputValue('#fuIn') === 'Near Taipei. I read a book', '追問模式：說完了之後沒有重複放進框裡');
  await p.fill('#fuIn', 'Near Taipei.'); await p.evaluate(() => { window.__say = 'cancel me' });
  await p.click('#fuMic'); await p.waitForFunction(() => FU.lis === 'listening');
  await p.click('#fuCancel');
  await p.waitForTimeout(200);
  ok(await p.inputValue('#fuIn') === 'Near Taipei.' && await p.evaluate(() => !FU.lis && !FU.mic && recNow === null) && (await p.locator('#fuMsg').innerText()).includes('已取消') && await p.locator('#fuCancel').count() === 0, '追問模式：按「✕ 取消」不要這次說的，打好的字還在，晚到的 aborted 不顯示錯誤');
  // 自動結束（停一下）也保留內容；聽太久到時間上限＝自動說完了
  await p.evaluate(() => { REC_MS.listen = 150; window.__say = 'by bus' });
  await p.click('#fuMic');
  await p.waitForFunction(() => !FU.lis);
  ok(await p.inputValue('#fuIn') === 'Near Taipei. by bus', '追問模式：聽到時間上限會自動「說完了」，保留內容');
  await p.evaluate(() => { REC_MS.listen = 20000; window.__srNoStart = true });
  // 還在等權限／辨識服務開始：🎤 停用、可以取消；等太久顯示逾時，可以改打字
  await p.fill('#fuIn', 'Near Taipei.'); await p.click('#fuMic');
  ok(await p.evaluate(() => FU.lis === 'starting') && await p.locator('#fuMic').isDisabled() && (await p.locator('#fuMic').innerText()).includes('啟動麥克風') && (await p.locator('#fuLive').innerText()).includes('允許'), '追問模式：等麥克風權限時顯示「啟動麥克風」，提醒按允許');
  await p.click('#fuCancel'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => !FU.lis && recNow === null) && await p.inputValue('#fuIn') === 'Near Taipei.', '追問模式：啟動中也可以取消');
  await p.evaluate(() => { REC_MS.start = 200 });
  await p.click('#fuMic');
  await p.waitForFunction(() => document.querySelector('#fuMsg') && document.querySelector('#fuMsg').textContent.includes('等不到'), null, { timeout: 3000 }).catch(() => {});
  ok(await p.evaluate(() => !FU.lis && !FU.mic && recNow === null) && (await p.locator('#fuMsg').innerText()).includes('打字') && await p.inputValue('#fuIn') === 'Near Taipei.', '追問模式：辨識服務一直沒開始，到時間會停止、說明原因、可以改打字');
  await p.evaluate(() => { REC_MS.start = 30000; window.__sayHold = false; window.__srNoStart = false; window.__say = 'late words'; window.__sayDelay = 400 });
  await p.click('#fuMic'); await p.click('#fuSkip');
  await p.waitForTimeout(600);
  ok(await p.evaluate(() => FU.i === 1 && FU.st === 'a1' && FU.d1 === '' && !FU.lis) && (await p.locator('#study').innerText()).includes("What's your favorite food?"), '追問模式：換下一題，上一題晚到的辨識結果不會跑進新題目');
  await p.click('#fuMic'); await p.click('#fuX');
  await p.waitForTimeout(600);
  ok(await p.locator('#study').isHidden() && await p.evaluate(() => FU === null && recNow === null), '追問模式：聽到一半按 ✕ 結束，停掉麥克風、關閉畫面');
  // 結束後馬上重開同一題、又按 🎤：上一輪晚到的辨識結果不能跑進新的一輪（新一輪的 tok、題目、步驟都和上一輪一樣）
  await p.evaluate(() => { window.__say = 'old late words'; window.__sayDelay = 400 });
  await p.locator('#fuCard .fut').first().click(); await p.click('#fuMic'); await p.click('#fuX');
  await p.locator('#fuCard .fut').first().click();
  await p.evaluate(() => { window.__say = 'new words'; window.__sayDelay = 1500 });
  await p.click('#fuMic');
  await p.waitForTimeout(700);
  ok(await p.inputValue('#fuIn') === '' && await p.evaluate(() => FU.lis && FU.st === 'a1' && FU.i === 0), '追問模式：結束後馬上重開同一題，上一輪晚到的辨識結果不會跑進新的一輪（麥克風還在聽）');
  await p.waitForFunction(() => document.querySelector('#fuIn') && document.querySelector('#fuIn').value === 'new words', null, { timeout: 3000 }).catch(() => {});
  ok(await p.inputValue('#fuIn') === 'new words' && await p.evaluate(() => !FU.lis), '追問模式：新一輪自己的辨識結果照常放進框裡');
  await p.click('#fuX');
  await p.evaluate(() => { window.__say = ''; window.__sayDelay = 0 });
  const st1 = await p.evaluate(() => ({ keys: Object.keys(store).sort().join(), talk: JSON.stringify([store.talk, store.talkLog]), ls: localStorage.getItem('phrases500v1') }));
  ok(st1.keys === st0.keys && st1.talk === st0.talk && !/hiking|comedy|Taipei|movie with my friend/i.test(st1.ls), '追問模式：回答不存進學習紀錄和備份，開口說紀錄不受影響');
  await ctx.setOffline(false);
  // 寬度沒有超出手機畫面
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), '手機畫面沒有橫向捲動');
  // 🎙️ 錄音測試（進度 › 設定 › 麥克風）：Chromium 假麥克風真的錄、播放；停止後關掉麥克風、刪掉錄音（不是實體麥克風測試）
  const ctxM = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] });
  const pm = await ctxM.newPage(); pm.on('pageerror', e => errs.push(e.message));
  await pm.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', { value: { speak(u) { setTimeout(() => u.onend && u.onend(), 5) }, cancel() {}, getVoices: () => [] }, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t };
    // 記下每次拿到的麥克風音軌和建立／刪掉的錄音網址，檢查有沒有關掉、刪掉；__gum＝改用測試用的權限結果
    window.__tracks = []; window.__urls = []; window.__revoked = [];
    const md = navigator.mediaDevices, real = md.getUserMedia.bind(md); window.__real = real;
    // V1.6.2：模擬「權限提示讓頁面暫時變成背景」（document.hidden）；__mrN＝建立了幾個 MediaRecorder
    window.__hid = false; Object.defineProperty(document, 'hidden', { get: () => window.__hid, configurable: true });
    Object.defineProperty(document, 'visibilityState', { get: () => window.__hid ? 'hidden' : 'visible', configurable: true });
    const MR = window.MediaRecorder; window.__mrN = 0; window.MediaRecorder = new Proxy(MR, { construct(t, a) { window.__mrN++; return new t(...a) } });
    md.getUserMedia = c => (window.__gum ? window.__gum(c) : real(c)).then(st => { st.getTracks().forEach(t => window.__tracks.push(t)); return st });
    const cu = URL.createObjectURL, ru = URL.revokeObjectURL;
    URL.createObjectURL = o => { const u = cu(o); window.__urls.push(u); return u }; URL.revokeObjectURL = u => { window.__revoked.push(u); ru(u) };
  });
  await pm.goto(URL0);
  await pm.click('.tabs button[data-pg="stats"]');
  ok(await pm.locator('#micSet').isVisible() && (await pm.locator('#sRec').innerText()).includes('錄音測試') && (await pm.locator('#sMic').innerText()).includes('辨識測試'), '設定：麥克風有「🎙️ 錄音測試」和「🔤 辨識測試」兩種');
  await pm.click('#sRec');
  await pm.waitForFunction(() => document.querySelector('#sRecRes').textContent.includes('錄音中'), null, { timeout: 5000 }).catch(() => {});
  ok(await pm.evaluate(() => MT && MT.ph === 'rec' && MT.rec.state === 'recording' && __tracks.length === 1 && __tracks[0].readyState === 'live') && await pm.locator('#sRec').isDisabled() && await pm.locator('#sRecStop').isVisible(), '錄音測試：允許後開始錄音（假麥克風），可以按「■ 停止」');
  await pm.waitForTimeout(1200);
  await pm.click('#sRecStop');
  await pm.waitForFunction(() => !document.querySelector('#sRecPlay').hidden, null, { timeout: 5000 }).catch(() => {});
  const rm = await pm.evaluate(() => { const a = document.querySelector('#sRecPlay'); return { src: a.src, url: __urls[0], ended: __tracks.every(t => t.readyState === 'ended'), mt: MT, del: !document.querySelector('#sRecDel').hidden, msg: document.querySelector('#sRecRes').textContent } });
  ok(rm.src.startsWith('blob:') && rm.src === rm.url && rm.ended && rm.mt === null && rm.del && rm.msg.includes('錄好了'), '錄音測試：停止後關掉麥克風，顯示播放器（錄音只在這個畫面）');
  const pl = await pm.evaluate(() => { const a = document.querySelector('#sRecPlay'); a.muted = true; return a.play().then(() => new Promise(r => setTimeout(() => r({ t: a.currentTime, err: a.error && a.error.code }), 500))).catch(e => ({ err: String(e) })) });
  ok(!pl.err && pl.t > 0, `錄音測試：錄到的聲音可以播放（${pl.t ? pl.t.toFixed(2) + ' 秒' : JSON.stringify(pl)}）`);
  await pm.click('#sRecDel');
  ok(await pm.evaluate(() => { const a = document.querySelector('#sRecPlay'); return a.hidden && !a.getAttribute('src') && __revoked.includes(__urls[0]) && mtUrl === '' }) && (await pm.locator('#sRecRes').innerText()).includes('已刪掉'), '錄音測試：「🗑 刪掉錄音」刪掉錄音、隱藏播放器');
  // 錄到一半換頁：馬上關掉麥克風
  await pm.click('#sRec');
  await pm.waitForFunction(() => MT && MT.ph === 'rec', null, { timeout: 5000 }).catch(() => {});
  await pm.click('.tabs button[data-pg="today"]');
  await pm.waitForTimeout(100);
  ok(await pm.evaluate(() => MT === null && __tracks.length === 2 && __tracks.every(t => t.readyState === 'ended') && mtUrl === ''), '錄音測試：錄到一半換頁，馬上關掉麥克風、不留錄音');
  // 錄好了、還沒刪就換頁：錄音也刪掉
  await pm.click('.tabs button[data-pg="stats"]'); await pm.evaluate(() => { MT_MS.rec = 600 });
  await pm.click('#sRec');
  await pm.waitForFunction(() => !document.querySelector('#sRecPlay').hidden, null, { timeout: 5000 }).catch(() => {});
  const u3 = await pm.evaluate(() => mtUrl);
  ok(u3.startsWith('blob:') && await pm.evaluate(() => __tracks.every(t => t.readyState === 'ended')), '錄音測試：5 秒（測試改短）到了自動停止、關掉麥克風');
  await pm.click('.tabs button[data-pg="list"]');
  ok(await pm.evaluate(u => mtUrl === '' && __revoked.includes(u), u3), '錄音測試：換頁時刪掉還沒刪的錄音');
  // 權限被拒、權限晚到（已經取消了）、瀏覽器不支援
  await pm.click('.tabs button[data-pg="stats"]');
  await pm.evaluate(() => { window.__gum = () => Promise.reject(Object.assign(new Error('denied'), { name: 'NotAllowedError' })) });
  await pm.click('#sRec'); await pm.waitForTimeout(100);
  ok((await pm.locator('#sRecRes').innerText()).includes('沒有拿到麥克風權限') && await pm.evaluate(() => MT === null) && !(await pm.locator('#sRec').isDisabled()), '錄音測試：不允許麥克風時說明怎麼打開權限，可以再試');
  await pm.evaluate(() => { window.__late = []; window.__gum = c => new Promise(r => setTimeout(() => { const t = { readyState: 'live', stop() { this.readyState = 'ended' } }; window.__late.push(t); r({ getTracks: () => [t] }) }, 400)) });
  await pm.click('#sRec');
  ok((await pm.locator('#sRecRes').innerText()).includes('等麥克風權限') && (await pm.locator('#sRecStop').innerText()).includes('取消'), '錄音測試：等權限時顯示「✕ 取消」');
  await pm.click('#sRecStop'); await pm.waitForTimeout(600);
  ok(await pm.evaluate(() => MT === null && __late.length === 1 && __late[0].readyState === 'ended') && (await pm.locator('#sRecRes').innerText()).includes('已取消'), '錄音測試：取消後才拿到權限，馬上關掉麥克風');
  // V1.6.2：權限提示讓頁面暫時變成背景（hidden）時，不可以取消等待中的權限要求；回到前景後按「允許」要照常錄音
  const vis = h => pm.evaluate(h => { window.__hid = h; document.dispatchEvent(new Event('visibilitychange')) }, h);
  const hold = () => pm.evaluate(() => { window.__gum = c => new Promise((r, j) => { window.__grant = () => window.__real(c).then(r, j) }) });
  await pm.evaluate(() => { MT_MS.rec = 5000 }); await hold();
  await pm.click('#sRec'); await vis(true);
  ok(await pm.evaluate(() => !!MT && MT.ph === 'wait'), '錄音測試：等權限時頁面暫時變成背景（權限提示），繼續等權限，不取消');
  await vis(false);
  const n0 = await pm.evaluate(() => { __grant(); return __tracks.length });
  await pm.waitForFunction(() => document.querySelector('#sRecRes').textContent.includes('錄音中'), null, { timeout: 5000 }).catch(() => {});
  ok(await pm.evaluate(n0 => MT && MT.ph === 'rec' && MT.rec.state === 'recording' && __tracks.length === n0 + 1 && __tracks[n0].readyState === 'live', n0), '錄音測試：背景→回到前景→允許，照常開始錄音');
  await pm.waitForTimeout(1200); await pm.click('#sRecStop');
  await pm.waitForFunction(() => !document.querySelector('#sRecPlay').hidden, null, { timeout: 5000 }).catch(() => {});
  ok(await pm.evaluate(() => MT === null && __tracks.every(t => t.readyState === 'ended') && !document.querySelector('#sRecPlayBtn').hidden && document.querySelector('#sRecRes').textContent.includes('播放錄音')), '錄音測試：錄好後關掉麥克風，有「▶ 播放錄音」按鈕（不自動播放）');
  ok(await pm.evaluate(() => document.querySelector('#sRecPlay').paused), '錄音測試：錄好後不自動播放');
  await pm.evaluate(() => { document.querySelector('#sRecPlay').muted = true });
  await pm.click('#sRecPlayBtn'); await pm.waitForTimeout(600);
  ok(await pm.evaluate(() => document.querySelector('#sRecPlay').currentTime > 0 && /播放中|播完/.test(document.querySelector('#sRecRes').textContent)), '錄音測試：按「▶ 播放錄音」播放，顯示正在播放');
  // 播放失敗：說明怎麼辦（不是沒反應）
  await pm.evaluate(() => { const a = document.querySelector('#sRecPlay'); a.pause(); a.play = () => Promise.reject(Object.assign(new Error('x'), { name: 'NotAllowedError' })) });
  await pm.click('#sRecPlayBtn'); await pm.waitForTimeout(100);
  ok((await pm.locator('#sRecRes').innerText()).includes('沒辦法播放'), '錄音測試：播放失敗時說明怎麼辦');
  await pm.evaluate(() => { delete document.querySelector('#sRecPlay').play });
  // 有錄音時 App 切到背景：刪掉錄音
  const u4 = await pm.evaluate(() => mtUrl); await vis(true); await vis(false);
  ok(await pm.evaluate(u => mtUrl === '' && __revoked.includes(u) && document.querySelector('#sRecPlay').hidden, u4), '錄音測試：有錄音時 App 切到背景，刪掉錄音');
  // 錄音中 App 切到背景：馬上停止、關掉麥克風
  await hold(); await pm.click('#sRec'); await pm.evaluate(() => __grant());
  await pm.waitForFunction(() => MT && MT.ph === 'rec', null, { timeout: 5000 }).catch(() => {});
  await vis(true);
  ok(await pm.evaluate(() => MT === null && __tracks.every(t => t.readyState === 'ended') && mtUrl === ''), '錄音測試：錄音中 App 切到背景，馬上關掉麥克風、不留錄音');
  await vis(false);
  // 權限在背景時才拿到：馬上關掉麥克風、不錄音，回到前景說明要再按一次
  await hold(); await pm.click('#sRec'); await vis(true);
  const hb = await pm.evaluate(() => { const n = __tracks.length, m = __mrN; return __grant().then(() => new Promise(r => setTimeout(() => r({ n, m }), 300))) });
  ok(await pm.evaluate(h => MT === null && __tracks.length === h.n + 1 && __tracks[h.n].readyState === 'ended' && __mrN === h.m && mtUrl === '', hb), '錄音測試：權限在背景時才拿到，馬上關掉麥克風，不在背景錄音');
  await vis(false);
  ok((await pm.locator('#sRecRes').innerText()).includes('再按一次') && !(await pm.locator('#sRec').isDisabled()), '錄音測試：回到前景說明要再按一次錄音測試');
  // 在背景等太久：照樣逾時停止；之後才拿到權限也馬上關掉
  await hold(); await pm.evaluate(() => { MT_MS.wait = 300 }); await pm.click('#sRec'); await vis(true); await pm.waitForTimeout(450); await vis(false);
  const nLt = await pm.evaluate(() => { const n = __tracks.length; return __grant().then(() => new Promise(r => setTimeout(() => r(n), 200))) });
  ok(await pm.evaluate(n => MT === null && __tracks[n] && __tracks[n].readyState === 'ended', nLt) && (await pm.locator('#sRecRes').innerText()).includes('等不到麥克風權限'), '錄音測試：背景等太久照樣逾時，晚到的權限馬上關掉麥克風');
  // 等權限時關掉頁面（pagehide）：取消
  await pm.evaluate(() => { MT_MS.wait = 30000 }); await hold(); await pm.click('#sRec');
  await pm.evaluate(() => dispatchEvent(new Event('pagehide')));
  ok(await pm.evaluate(() => MT === null), '錄音測試：等權限時關掉頁面，取消');
  await pm.evaluate(() => __grant()); await pm.waitForTimeout(100);
  ok(await pm.evaluate(() => __tracks.at(-1).readyState === 'ended'), '錄音測試：關掉頁面後才拿到權限，馬上關掉麥克風');
  await pm.evaluate(() => { window.__gum = null; window.MediaRecorder = undefined });
  await pm.click('#sRec');
  ok((await pm.locator('#sRecRes').innerText()).includes('不支援錄音測試') && await pm.evaluate(() => MT === null), '錄音測試：瀏覽器不支援錄音時說明替代方式');
  await ctxM.close();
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
