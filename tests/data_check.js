// 資料檢查：540 個片語（500 個核心片語＋40 個聊天常用短語）、五級、十一種情境、沒有重複、舊片語編號不變、欄位完整、中文用台灣常用字；
// 日常對話 22 段（每種情境 2 段、角色輪流、用到 App 的片語、舊對話編號不變）
// 🎙️ 開口說 56 題（自我介紹 1 題＋11 種情境各 5 題、範例回答至少用到 2 個片語、題目編號不變；V1.5.1 提示調整：同字不同義的片語不當提示、補充說法不是片語卡）
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = process.argv[2] || '..';
const window = {}; vm.runInNewContext(fs.readFileSync(path.join(dir, 'data.js'), 'utf8'), { window });
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('✗ ' + m) } else console.log('✓ ' + m) };
const P = window.PH;
ok(P.length === 540, `片語 540 個（${P.length}）`);
ok(window.LEVELS.map(l => l.zh).join() === '入門,基礎,實用,進階,熟練', '五級：入門、基礎、實用、進階、熟練');
const lv = [1, 2, 3, 4, 5].map(n => P.filter(r => r[2] === n).length);
ok(lv.every(n => n >= 80), `每級至少 80 個（${lv.join('/')}）`);
const nc = id => P.filter(r => r[1] === id).length;
ok(window.CATS.length === 11 && window.CATS.slice(0, 10).every(c => nc(c.id) === 50) && window.CATS[10].id === 'chat' && nc('chat') === 40, '十一種情境：前十種各 50 個，聊天常用短語 40 個');
const keys = P.map(r => r[3].toLowerCase().replace(/[^a-z ]/g, '').trim());
ok(new Set(keys).size === P.length, '片語沒有重複');
// 學習紀錄用片語編號記錄：V1.0.0 的 500 個編號和片語都不能改（tests/fixtures/ids_v1.json）
const fx = JSON.parse(fs.readFileSync(path.join(dir, 'tests', 'fixtures', 'ids_v1.json'), 'utf8'));
const byId = Object.fromEntries(P.map(r => [r[0], r[3]]));
ok(Object.keys(fx).length === 500 && Object.entries(fx).every(([id, p]) => byId[id] === p), 'V1.0.0 的 500 個片語編號不變');
ok(P.every((r, i) => r[0] === i + 1 && r.slice(3, 7).every(s => typeof s === 'string' && s.trim())), '編號連續、欄位完整');
ok(P.every(r => /[.!?]$/.test(r[5])), '例句都有句尾標點');
ok(P.every(r => r[7].every(w => window.GLOSS[w])), '5000 字以外的字都有中文說明');
ok(P.filter(r => !r[7].length).length >= 480, `至少 480 個片語只用 5000 字（${P.filter(r => !r[7].length).length}）`);
ok(!P.some(r => /[着妳裏]/.test(r[4] + r[6])), '中文用台灣常用字');
const DL = window.DIALOGS;
ok(DL.length === 22 && window.CATS.every(c => DL.filter(d => d.c === c.id).length === 2), `日常對話 22 段：每種情境 2 段（${DL.length}）`);
ok(new Set(DL.map(d => d.id)).size === DL.length && DL.every(d => /^[a-z]+-\d+$/.test(d.id)), '對話編號沒有重複');
const dfx = JSON.parse(fs.readFileSync(path.join(dir, 'tests', 'fixtures', 'dialogs_v1.json'), 'utf8'));
ok(Object.entries(dfx).every(([id, te]) => DL.some(d => d.id === id && d.te === te)), 'V1.2.0 的對話編號不變（練習紀錄用編號記錄）');
ok(DL.every(d => d.l.length >= 6 && d.l.length <= 10 && d.l.every((x, i) => (x[0] === 0 || x[0] === 1) && (i === 0 || x[0] !== d.l[i - 1][0]))), '每段 6–10 句，兩個角色輪流說');
ok(DL.every(d => d.r.length === 2 && d.t && d.te && d.lv >= 1 && d.lv <= 5), '每段都有中英文標題、兩個角色、級別');
ok(DL.every(d => d.l.every(x => x[1].trim() && x[2].trim() && /[.!?]$/.test(x[1]))), '每句都有英文、中文和句尾標點');
ok(DL.every(d => d.ph.length >= 3 && d.ph.every(id => P.some(r => r[0] === id))), '每段至少用到 3 個 App 裡的片語');
ok(!DL.some(d => d.l.some(x => /[着妳裏]/.test(x[2]))), '對話中文用台灣常用字');
const TK = window.TALK;
ok(TK.length === 56 && TK.filter(t => t.c === 'intro').length === 1 && window.CATS.every(c => TK.filter(t => t.c === c.id).length === 5), `開口說 56 題：自我介紹 1 題＋每種情境 5 題（${TK.length}）`);
ok(new Set(TK.map(t => t.id)).size === TK.length && TK.every(t => /^t-[a-z]+-\d+$/.test(t.id)), '開口說題目編號沒有重複');
const tfx = JSON.parse(fs.readFileSync(path.join(dir, 'tests', 'fixtures', 'talk_v1.json'), 'utf8'));
ok(Object.keys(tfx).length === 56 && Object.entries(tfx).every(([id, q]) => TK.some(t => t.id === id && t.q === q)), 'V1.5.0 的開口說題目編號不變（練習紀錄用編號記錄）');
ok(TK.every(t => t.q.trim() && t.qz.trim() && t.a.trim() && t.az.trim() && /[.!?"]$/.test(t.a)), '每題都有中英文問題和範例回答');
ok(TK.every(t => t.ph.length >= 2 && t.ph.every(id => P.some(r => r[0] === id))), '每個範例回答至少用到 2 個 App 裡的片語');
ok(!TK.some(t => /[着妳裏]/.test(t.qz + t.az)), '開口說中文用台灣常用字');
// V1.5.1 提示調整：nx＝這題同字不同義的片語（不列為提示、不算用到）、x＝補充說法（範例回答裡的說法，不是 540 個片語卡）、tip＝小提醒
const pk = s => s.toLowerCase().replace(/[^a-z ]/g, '').trim(), TB = Object.fromEntries(TK.map(t => [t.id, t]));
const pid = p => { const r = P.find(r => r[3] === p); if (!r) throw new Error('找不到片語 ' + p); return r[0] };
const has = (id, p) => TB[id].ph.includes(pid(p)), xs = id => (TB[id].x || []).map(x => x[0]);
ok(TK.every(t => (t.nx || []).every(id => P.some(r => r[0] === id) && !t.ph.includes(id))), '開口說：同字不同義的片語不列為提示');
ok(TK.every(t => (t.x || []).every(([e, z]) => e.trim() && z.trim() && new RegExp("(^|[^a-z'])" + e.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "($|[^a-z'])").test(t.a.toLowerCase()))), '開口說：補充說法都出現在範例回答裡、有中文');
ok(TK.every(t => (t.x || []).every(([e]) => P.filter(r => pk(r[3]) === pk(e)).every(r => (t.nx || []).includes(r[0])))), '開口說：補充說法不是片語卡（同字不同義、已排除的除外），不會假裝連到片語卡');
ok(TK.every(t => !t.tip || (typeof t.tip === 'string' && t.tip.trim() && !/[着妳裏]/.test(t.tip))), '開口說：小提醒有內容、用台灣常用字');
ok(!has('t-feel-3', 'Feel better.') && TB['t-feel-3'].nx.includes(pid('Feel better.')) && xs('t-feel-3').includes('feel better') && !has('t-feel-3', 'I feel like'), 't-feel-3：feel better（覺得好多了）是補充說法，不連到 Feel better.（祝早日康復）');
ok(!has('t-phone-4', 'Take your time.') && xs('t-phone-4').includes('take my time') && !has('t-phone-4', 'get a word in'), 't-phone-4：take my time 是補充說法，不顯示成 Take your time.');
ok(TB['t-travel-2'].ph.map(id => P[id - 1][3]).join('/') === 'Go straight./Turn left.' && ['on your right', 'not far from here', 'show you on the map'].every(e => xs('t-travel-2').includes(e)), 't-travel-2：on your right、show you on the map 是補充說法（不連片語卡）');
ok(['speaking of', 'that reminds me', 'by the way'].filter(b => TB['t-chat-4'].a.toLowerCase().includes(b)).length === 1 && !!TB['t-chat-4'].tip, 't-chat-4：只用一個轉話題的說法，接在朋友剛說的話後面');
ok(!has('t-opinion-2', "I'd like") && TB['t-opinion-2'].nx.includes(pid("I'd like")) && !has('t-opinion-2', 'if I were you'), "t-opinion-2：I'd like to try（想試試）不當成點餐的 I'd like");
ok(!has('t-polite-5', "It's not your fault.") && !has('t-feel-2', "I'm sorry to hear that.") && !has('t-verbs-1', 'wash up') && !has('t-plan-4', 'call off') && !has('t-work-4', 'work out'), '開口說：意思不符的片語不再列為提示');
process.exit(fail ? 1 : 0);
