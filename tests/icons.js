// 由 icon.svg 產生 icon-192.png、icon-512.png（node tests/icons.js 網站資料夾）
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const dir = process.argv[2] || '..';
  const svg = fs.readFileSync(path.join(dir, 'icon.svg'), 'utf8');
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  for (const n of [192, 512]) {
    const p = await b.newPage({ viewport: { width: n, height: n } });
    await p.setContent(`<style>html,body{margin:0}</style>${svg.replace('<svg ', `<svg width="${n}" height="${n}" `)}`);
    await p.screenshot({ path: path.join(dir, `icon-${n}.png`) });
  }
  await b.close();
})();
