// 資料檢查：500 個片語、五級、十種情境、沒有重複、欄位完整、例句中文都能用 Big5 表示的字（只檢查常見難字）
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = process.argv[2] || '..';
const window = {}; vm.runInNewContext(fs.readFileSync(path.join(dir, 'data.js'), 'utf8'), { window });
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('✗ ' + m) } else console.log('✓ ' + m) };
const P = window.PH;
ok(P.length === 500, `片語 500 個（${P.length}）`);
ok(window.LEVELS.map(l => l.zh).join() === '入門,基礎,實用,進階,熟練', '五級：入門、基礎、實用、進階、熟練');
const lv = [1, 2, 3, 4, 5].map(n => P.filter(r => r[2] === n).length);
ok(lv.every(n => n >= 80), `每級至少 80 個（${lv.join('/')}）`);
ok(window.CATS.length === 10 && window.CATS.every(c => P.filter(r => r[1] === c.id).length === 50), '十種情境，各 50 個');
const keys = P.map(r => r[3].toLowerCase().replace(/[^a-z ]/g, '').trim());
ok(new Set(keys).size === 500, '片語沒有重複');
ok(P.every((r, i) => r[0] === i + 1 && r.slice(3, 7).every(s => typeof s === 'string' && s.trim())), '編號連續、欄位完整');
ok(P.every(r => /[.!?]$/.test(r[5])), '例句都有句尾標點');
ok(P.every(r => r[7].every(w => window.GLOSS[w])), '5000 字以外的字都有中文說明');
ok(P.filter(r => !r[7].length).length >= 480, `至少 480 個片語只用 5000 字（${P.filter(r => !r[7].length).length}）`);
ok(!P.some(r => /[着妳裏]/.test(r[4] + r[6])), '中文用台灣常用字');
process.exit(fail ? 1 : 0);
