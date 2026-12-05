/* প্রিভিউ বিল্ড: প্রজেক্টের ফাইলগুলো জুড়ে একটি একক HTML পেজ (dist/preview.html) বানায়।
   ব্যবহার: node tools/build-preview.js
   প্রিভিউতে Service Worker চালু হয় না (ব্রাউজার-স্যান্ডবক্সে অনুমতি নেই); আসল অ্যাপে হয়। */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const index = read('index.html');
const body = index.slice(index.indexOf('<body>') + 6, index.indexOf('<script src='));
const fonts = (index.match(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/) || [''])[0];
const js = ['js/db.js', 'js/indexer.js', 'js/search.js', 'js/packs.js', 'js/ai.js', 'js/sample-data.js', 'js/app.js'].map(read).join('\n;\n');

const out = [
  '<title>WBBSE Smart Study</title>',
  '<meta name="claude:viewport-fit-sides" content="cover">',
  fonts,
  '<style>', read('css/styles.css'), '</style>',
  body.trim(),
  '<script>window.__PREVIEW__ = true;</script>',
  '<script>', js, '</script>'
].join('\n');

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'preview.html'), out);
console.log('dist/preview.html written,', (out.length / 1024).toFixed(1), 'KB');
