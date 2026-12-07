// Dựng tài liệu giới thiệu: nhúng ảnh vào HTML (một file duy nhất) rồi in ra PDF.
// Chạy: node docs/build.js
const fs = require('node:fs');
const path = require('node:path');
const dir = __dirname;
let html = fs.readFileSync(path.join(dir, 'brochure.template.html'), 'utf8');
html = html.replace(/\{\{([\w-]+)\}\}/g, (_, name) => {
  const f = path.join(dir, 'screenshots', name + '.jpg');
  return 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64');
});
const out = path.join(dir, 'hong-phuc-booking.html');
fs.writeFileSync(out, html);
console.log('HTML:', out, (fs.statSync(out).size / 1e6).toFixed(2) + ' MB');

(async () => {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch { console.log('Bỏ qua PDF: chưa có Playwright'); return; }
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + out, { waitUntil: 'networkidle' });
  await page.emulateMedia({ media: 'print' });
  const pdf = path.join(dir, 'hong-phuc-booking.pdf');
  await page.pdf({ path: pdf, format: 'A4', landscape: true, scale: 0.8, printBackground: true, margin: { top: '0', bottom: '0', left: '0', right: '0' } });
  await browser.close();
  console.log('PDF :', pdf, (fs.statSync(pdf).size / 1e6).toFixed(2) + ' MB');
})();
