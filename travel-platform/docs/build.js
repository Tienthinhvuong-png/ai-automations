// Dựng tài liệu: nhúng ảnh và SVG vào HTML (mỗi tài liệu một file duy nhất) rồi in ra PDF.
// Chạy: node docs/build.js
const fs = require('node:fs');
const path = require('node:path');
const dir = __dirname;

const DOCS = [
  { template: 'brochure.template.html', out: 'hong-phuc-booking', pdf: { landscape: true, scale: 0.8 } },
  { template: 'technical.template.html', out: 'hong-phuc-booking-tai-lieu-ky-thuat', pdf: { landscape: false, scale: 0.72 } },
];

function render(template) {
  const html = fs.readFileSync(path.join(dir, template), 'utf8');
  return html.replace(/\{\{(svg:|brand:)?([\w-]+)\}\}/g, (_, kind, name) => {
    if (kind === 'brand:') return 'data:image/webp;base64,' + fs.readFileSync(path.join(dir, '..', 'public', 'brand', name + '.webp')).toString('base64');
    const svg = kind === 'svg:';
    if (svg) return fs.readFileSync(path.join(dir, name + '.svg'), 'utf8').replace(/<\?xml[^>]*>\s*/, '');
    const f = path.join(dir, 'screenshots', name + '.jpg');
    return 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64');
  });
}

const built = DOCS.map((d) => {
  const file = path.join(dir, d.out + '.html');
  fs.writeFileSync(file, render(d.template));
  console.log('HTML:', file, (fs.statSync(file).size / 1e6).toFixed(2) + ' MB');
  return { ...d, file };
});

(async () => {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch { console.log('Bỏ qua PDF: chưa có Playwright'); return; }
  const browser = await chromium.launch();
  for (const d of built) {
    const page = await browser.newPage();
    await page.goto('file://' + d.file, { waitUntil: 'networkidle' });
    await page.emulateMedia({ media: 'print' });
    const pdf = path.join(dir, d.out + '.pdf');
    await page.pdf({ path: pdf, format: 'A4', ...d.pdf, printBackground: true, margin: { top: '0', bottom: '0', left: '0', right: '0' } });
    await page.close();
    console.log('PDF :', pdf, (fs.statSync(pdf).size / 1e6).toFixed(2) + ' MB');
  }
  await browser.close();
})();
