// 資料檢查：540 個片語（500 個核心片語＋40 個聊天常用短語）、五級、十一種情境、沒有重複、舊片語編號不變、欄位完整、中文用台灣常用字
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
process.exit(fail ? 1 : 0);
