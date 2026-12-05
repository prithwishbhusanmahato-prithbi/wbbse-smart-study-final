/* AI বই ম্যানেজার (ধাপ A) আসল ব্রাউজারে: আপলোড → ইনডেক্স → নমুনা পাঠ → ত্রুটি রিপোর্ট → রিলোডে টিকে থাকা।
   চালাও: WSS_INITIAL_PW='…' node tests/e2e-books.js   (Playwright, pdfjs-dist, python3+reportlab লাগে)
   pdf.js CDN এখানে ব্লক থাকে; তাই স্থানীয় pdfjs-dist ঢুকিয়ে দেওয়া হয় (PDFJS_DIR দিয়ে বদলানো যায়)। */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const { chromium } = require('playwright');
const PW = process.env.WSS_INITIAL_PW; if (!PW) { console.error('WSS_INITIAL_PW দাও'); process.exit(2); }
const PJ = process.env.PDFJS_DIR || '/opt/npm-tools/node_modules/pdfjs-dist/build';
const root = process.cwd(), U = 'prithwish.admin';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'books-'));
const py = (name, spec) => { fs.writeFileSync(tmp + '/s.json', JSON.stringify(spec)); cp.execFileSync('python3', ['-I', 'tests/make-bn-pdf.py', tmp + '/' + name, tmp + '/s.json']); };
py('bn-good.pdf', [['প্রথম অধ্যায়: নমুনা বিষয়', 'এটি একটি নমুনা অনুচ্ছেদ। আলো সরলরেখায় চলে। কমলালেবু-৭১ শব্দটি পাতা এক চিহ্নিত করে।'], ['দ্বিতীয় নমুনা পাতা। পেঁপে-৭২ শব্দটি পাতা দুই চিহ্নিত করে।']]);
py('scan-only.pdf', [['__IMAGE__'], ['__IMAGE__']]);
let BOOKS_DIR = null;   // ZIP से खोला `books/` फोल्डार; ঠিক হোস্টিংয়ের মতো পরিবেশন করা হয়
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); const f = u.startsWith('/books/') ? (BOOKS_DIR ? path.join(BOOKS_DIR, u) : '/nonexistent') : u.startsWith('/pdfjs/') ? path.join(PJ, u.slice(7)) : path.join(root, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(8773, async () => {
  let fails = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) fails++; };
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await ctx.route(/cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load/.test(m.text())) errs.push(m.text()); });
  const txt = async () => await p.evaluate(() => document.getElementById('app').innerText);
  const wait = ms => p.waitForTimeout(ms);
  const inject = () => p.evaluate(async () => { const m = await import('/pdfjs/pdf.mjs'); m.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.mjs'; window.pdfjsLib = m; });
  const open = async () => { await p.goto('http://localhost:8773/'); await p.waitForSelector('#app *'); await wait(1200); await inject(); };
  await open(); await p.evaluate(() => localStorage.setItem('wss.welcomed', 'true')); await open();
  await p.evaluate(() => WSS.app.go('admin', {}, { top: true })); await wait(300);
  await p.fill('#un', U); await p.fill('#pw', PW); await p.click('form[data-f=login] button[type=submit]'); await wait(900);
  ok(/AI বই ম্যানেজার/.test(await txt()), 'admin dashboard has the AI book manager card');
  // PDF আপলোড (হাতে বানানো ৩টি: ভালো, ছবি-মাত্র, ভাঙা-বর্ণক্রম)
  const visual = path.join(tmp, 'visual.pdf');
  { const pg = await ctx.newPage(); await pg.setContent('<meta charset=utf-8><body style="font:18px FreeSerif,serif;padding:30px"><h2>প্রথম অধ্যায়: নমুনা বিষয়</h2><p>এটি একটি নমুনা অনুচ্ছেদ। আলো সরলরেখায় চলে। আলোর প্রতিফলনের নিয়ম পরীক্ষার জন্য লেখা হয়েছে। বিজ্ঞানের বিষয়ে নিয়মিত পড়া দরকার। শিক্ষার্থীরা পরিবেশ নিয়ে লিখেছে।</p></body>'); fs.writeFileSync(visual, await pg.pdf({ format: 'A5' })); await pg.close(); }
  await p.evaluate(() => WSS.app.go('adminPdfs', {}, { top: true })); await wait(400);
  await p.setInputFiles('#pdf-files', [path.join(tmp, 'bn-good.pdf'), path.join(tmp, 'scan-only.pdf'), visual]); await wait(1500);
  ok(/bn-good\.pdf/.test(await txt()) && /scan-only\.pdf/.test(await txt()), 'three PDFs uploaded');
  // বই ম্যানেজার
  await p.evaluate(() => WSS.app.go('adminBooks', {}, { top: true })); await wait(500);
  let t = await txt(); ok(/মোট বই \(PDF\): ৩/.test(t) && /ইনডেক্স হয়নি/.test(t), 'book manager lists 3 books, all not indexed');
  await p.screenshot({ path: '/tmp/books-1.png' });
  // AI আগে ইনডেক্স ছাড়া চালু করা যাবে না
  await p.click('[data-a=admBookAi] >> nth=0'); await wait(400);
  ok(/আগে বইটি ইনডেক্স করো/.test(await p.evaluate(() => document.getElementById('adm-msg').innerText)), 'AI switch refused for an un-indexed book');
  const rows = async () => await p.evaluate(() => [...document.querySelectorAll('#app .card')].map(c => c.innerText));
  const rowOf = async (name) => (await rows()).find(x => x.includes(name) && x.includes('AI প্রশ্নের জন্য'));
  const idOf = async (name) => await p.evaluate(n => (WSS.app.D.pdfs.find(f => f.name === n) || {}).id, name);
  const goodId = await idOf('bn-good.pdf'), scanId = await idOf('scan-only.pdf'), visId = await idOf('visual.pdf');
  // ভালো PDF ইনডেক্স
  await p.click(`[data-a=admBookIndex][data-id="${goodId}"]`); await wait(2500);
  let r = await rowOf('bn-good.pdf'); ok(/প্রস্তুত/.test(r) && /২টি পাতা/.test(r), 'good PDF indexed: ' + (r || '').replace(/\n+/g, ' | ').slice(0, 120));
  // নমুনা পাঠ
  await p.click(`[data-a=admBookSample][data-id="${goodId}"]`); await wait(1500);
  ok(/প্রথম অধ্যায়/.test(await txt()) && /কমলালেবু-৭১/.test(await txt()), 'sample text preview shows extracted Bengali text of page 1');
  await p.click(`[data-a=admBookSample][data-id="${goodId}"][data-pg="2"]`); await wait(1200);
  ok(/পেঁপে-৭২/.test(await txt()), 'next-page button shows page 2 text');
  await p.click('[data-a=admBookSampleNo]'); await wait(300);
  // AI চালু
  await p.click(`[data-a=admBookAi][data-id="${goodId}"]`); await wait(500);
  ok((await p.evaluate(id => WSS.app.D.pdfs.find(f => f.id === id).aiEnabled, goodId)) === true, 'AI switch turns on for an indexed book');
  // নাম/সংস্করণ
  await p.click(`[data-a=admBookEdit][data-id="${goodId}"]`); await wait(300);
  await p.fill('#bk-name', 'নমুনা বিজ্ঞান বই'); await p.fill('#bk-ed', '২০২৬'); await p.click('form[data-f=saveBook] button[type=submit]'); await wait(600);
  r = await rowOf('নমুনা বিজ্ঞান বই'); ok(/২০২৬/.test(r || ''), 'book name and edition saved and shown');
  // স্ক্যান ও ভাঙা
  await p.click(`[data-a=admBookIndex][data-id="${scanId}"]`); await wait(1800);
  r = await rowOf('scan-only.pdf'); ok(/ত্রুটি/.test(r) && /OCR/.test(r), 'scanned PDF shows error mentioning OCR');
  await p.click(`[data-a=admBookIndex][data-id="${visId}"]`); await wait(1800);
  r = await rowOf('visual.pdf'); ok(/ত্রুটি/.test(r) && /বর্ণক্রম/.test(r), 'broken-letter-order PDF shows honest error');
  t = await txt(); ok(/ব্যর্থ প্রক্রিয়ার রিপোর্ট/.test(t) && /ত্রুটি: ২/.test(t), 'failure report section lists the 2 failed books');
  await p.screenshot({ path: '/tmp/books-2.png' });
  // “বাকি ইনডেক্স” বোতাম ব্যর্থগুলো আবার চেষ্টা করে (এখনো ব্যর্থ হবে) — অ্যাপ ভাঙে না
  await p.click('[data-a=admBookAll]'); await wait(3500); ok(/ব্যর্থ প্রক্রিয়ার রিপোর্ট/.test(await txt()), 'bulk index runs and keeps reporting errors');
  // রিলোড: ডাটা টিকে থাকে
  await open(); ok(await p.evaluate(() => WSS.app.S.admin === true), 'admin session survives the reload (same tab)');
  await p.evaluate(() => WSS.app.go('adminBooks', {}, { top: true })); await wait(500);
  r = await rowOf('নমুনা বিজ্ঞান বই'); ok(/প্রস্তুত/.test(r || '') && /২০২৬/.test(r || ''), 'after reload the index status and book name persist');
  ok((await p.evaluate(async () => (await WSS.db.books.all()).length)) >= 2, 'chunks persist in IndexedDB after reload');
  ok((await p.evaluate(async () => (await WSS.db.books.all()).every(c => c.bookName === 'নমুনা বিজ্ঞান বই' || c.bookName))) === true, 'chunks carry book names');
  // ফাইল বদল → পুরনো ইনডেক্স
  await p.evaluate(() => WSS.app.go('adminPdfs', {}, { top: true })); await wait(400);
  py('bn-good2.pdf', [['প্রথম অধ্যায়: নমুনা বিষয়', 'এটি বদলানো ফাইল। আলো সরলরেখায় চলে। কমলালেবু-৭১ শব্দটি পাতা এক চিহ্নিত করে।']]);
  await p.setInputFiles(`input[data-ch=pdfReplace][data-id="${goodId}"]`, path.join(tmp, 'bn-good2.pdf')); await wait(1200);
  await p.evaluate(() => WSS.app.go('adminBooks', {}, { top: true })); await wait(500);
  r = await rowOf('নমুনা বিজ্ঞান বই'); ok(/আবার ইনডেক্স দরকার/.test(r || ''), 'after replacing the file the index shows "re-index needed"');
  ok((await p.evaluate(async id => (await WSS.db.books.chunksOf(id)).length, goodId)) === 0, 'old chunks of the replaced file are gone');
  await p.click(`[data-a=admBookIndex][data-id="${goodId}"]`); await wait(2500);
  r = await rowOf('নমুনা বিজ্ঞান বই'); ok(/প্রস্তুত/.test(r || '') && /১টি পাতা/.test(r || ''), 'reindex after replacement works (1 page now)');
  // ---- ধাপ B: খোঁজার পরীক্ষা ----
  const searchFor = async (q, dis) => { await p.fill('#bs-q', q); if (dis) await p.check('input[name=dis]'); await p.click('form[data-f=bkSearch] button[type=submit]'); await wait(900); return await txt(); };
  t = await searchFor('আলো সরলরেখায় কিভাবে চলে'); ok(/বইয়ে মিল পাওয়া গেছে/.test(t) && /পাতা ১/.test(t) && /নমুনা বিজ্ঞান বই/.test(t), 'search test finds page 1 of the indexed book');
  t = await searchFor('মঙ্গল গ্রহের মহাকাশযান কীভাবে চলে'); ok(/এই প্রশ্নের উত্তর নির্বাচিত পাঠ্যবইয়ে পাওয়া যায়নি/.test(t), 'unanswerable question shows the required "not found in textbook" message');
  await p.screenshot({ path: '/tmp/books-3.png', fullPage: false });
  // ---- বুক প্যাক ZIP ----
  // ক্লাস/বিষয় ছাড়া বই প্যাকে যায় না — আগে দেখাই, তারপর বরাদ্দ করি
  await p.click('[data-a=admPackZip]'); await wait(700);
  ok(/ক্লাস বা বিষয় ঠিক করা নেই/.test(await p.evaluate(() => document.getElementById('adm-msg').innerText)), 'book without class/subject is refused in the UI with an explanation');
  await p.evaluate(async id => { const c = WSS.app.D.classes.find(x => x.number === 8), s = WSS.app.D.subjects.find(x => x.classId === c.id); const r = await WSS.db.pdfs.update(id, { classId: c.id, subjectId: s.id }); if (!r.ok) throw new Error(r.error); await WSS.app.refresh(); }, goodId);
  await p.evaluate(() => WSS.app.go('adminBooks', {}, { top: true })); await wait(500);
  const dl = p.waitForEvent('download'); await p.click('[data-a=admPackZip]'); const dlo = await dl; const zipPath = path.join(tmp, 'packs.zip'); await dlo.saveAs(zipPath); await wait(500);
  ok(dlo.suggestedFilename() === 'wbbse-book-packs.zip' && fs.statSync(zipPath).size > 500, 'book-pack ZIP downloads in a real browser (' + fs.statSync(zipPath).size + ' bytes)');
  ok(/No errors detected/.test(cp.spawnSync('unzip', ['-t', zipPath], { encoding: 'utf8' }).stdout), 'downloaded ZIP is valid');
  cp.spawnSync('unzip', ['-q', '-o', zipPath, '-d', path.join(tmp, 'host')]); BOOKS_DIR = path.join(tmp, 'host');
  const hostIdx = JSON.parse(fs.readFileSync(path.join(BOOKS_DIR, 'books/index.json'), 'utf8')); ok(hostIdx.books.length === 1 && hostIdx.books[0].name === 'নমুনা বিজ্ঞান বই', 'ZIP contains books/index.json with the AI-enabled book only');
  // ---- নতুন ডিভাইস (ছাত্রের ফোন): books/ হোস্ট করা আছে, অ্যাপ নিজে নামায় ----
  const ctx2 = await b.newContext({ viewport: { width: 390, height: 800 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await ctx2.route(/cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const q2 = await ctx2.newPage(); const errs2 = []; q2.on('pageerror', e => errs2.push(e.message));
  await q2.goto('http://localhost:8773/'); await q2.waitForSelector('#app *'); await q2.waitForTimeout(500);
  await q2.evaluate(() => localStorage.setItem('wss.welcomed', 'true')); await q2.goto('http://localhost:8773/'); await q2.waitForTimeout(5500);   // স্বয়ংক্রিয় সিঙ্ক ~৩ সেকেন্ডে
  ok(await q2.evaluate(async () => (await WSS.db.packs.list()).length) === 1, 'fresh device auto-downloads the hosted book pack on start-up');
  await q2.evaluate(() => WSS.app.go('settings', {}, { top: true })); await q2.waitForTimeout(500);
  ok(/এই ফোনে ১টি বইয়ের সূচি আছে/.test(await q2.evaluate(() => document.getElementById('app').innerText)), 'student Settings card shows 1 book on the phone');
  const sr = await q2.evaluate(async () => { const r = await WSS.search.search('আলো সরলরেখায় কিভাবে চলে', {}); return { s: r.sufficient, pg: r.hits[0] && r.hits[0].chunk.page, bk: r.hits[0] && r.hits[0].chunk.bookName, cls: r.hits[0] && r.hits[0].chunk.classNum }; });
  ok(sr.s && sr.pg === 1 && sr.bk === 'নমুনা বিজ্ঞান বই', 'fresh device can search the downloaded book offline-style (same page number and book name)');
  BOOKS_DIR = null;   // হোস্টিং চলে গেল (অফলাইন)
  await q2.reload(); await q2.waitForTimeout(4500);
  ok(await q2.evaluate(async () => (await WSS.db.packs.list()).length) === 1 && (await q2.evaluate(async () => (await WSS.search.search('আলো সরলরেখায় কিভাবে চলে', {})).sufficient)), 'when hosting is unreachable the downloaded book stays and still searches');
  // নতুন ডিভাইসে হাতে ফাইল ইমপোর্ট
  await q2.evaluate(async () => { for (const m of await WSS.db.packs.list()) await WSS.db.packs.remove(m.id); });
  await q2.evaluate(() => WSS.app.go('admin', {}, { top: true })); await q2.waitForTimeout(300);
  await q2.fill('#un', U); await q2.fill('#pw', PW); await q2.click('form[data-f=login] button[type=submit]'); await q2.waitForTimeout(900);
  await q2.evaluate(() => WSS.app.go('adminBooks', {}, { top: true })); await q2.waitForTimeout(600);
  await q2.setInputFiles('#pk-file', path.join(tmp, 'host', hostIdx.books[0].file)); await q2.waitForTimeout(900);
  ok(/১টি বুক প্যাক ইমপোর্ট হয়েছে/.test(await q2.evaluate(() => document.getElementById('app').innerText)) && /নমুনা বিজ্ঞান বই/.test(await q2.evaluate(() => document.getElementById('app').innerText)), 'manual pack-file import works and lists the pack');
  fs.writeFileSync(path.join(tmp, 'broken.json'), '{"format":"wbbse-book-pack","version":1}'); await q2.setInputFiles('#pk-file', path.join(tmp, 'broken.json')); await q2.waitForTimeout(700);
  ok(/০টি বুক প্যাক ইমপোর্ট হয়েছে/.test(await q2.evaluate(() => document.getElementById('app').innerText)) && /সমস্যা/.test(await q2.evaluate(() => document.getElementById('app').innerText)), 'broken pack file is refused with a reason');
  await q2.click('[data-a=admPackRm]'); await q2.waitForTimeout(500); ok(await q2.evaluate(async () => (await WSS.db.packs.list()).length) === 0, 'pack can be removed from the device');
  ok(errs2.length === 0, 'no page errors on the fresh device ' + JSON.stringify(errs2.slice(0, 2)));
  await ctx2.close();
  // ---- OCR (নকল Tesseract ইঞ্জিন: রেন্ডার ও জোড়া যাচাই হয়; আসল অক্ষর-চেনা নয়) ----
  await p.evaluate(() => { WSS.app.S.admin = true; WSS.auth.sessionStart && WSS.auth.sessionStart(); window.__ocrCalls = 0; window.Tesseract = { createWorker: async (lang) => { window.__ocrLang = lang; return { recognize: async (cv) => { window.__ocrCalls++; window.__ocrW = cv.width; return { data: { text: 'ওসিআর নমুনা লেখা: আলো সরলরেখায় চলে এবং ছায়া তৈরি করে। কমলালেবু-৯৯' } }; }, terminate: async () => { window.__ocrTerm = true; } }; } }; WSS.app.go('adminBooks', {}, { top: true }); }); await wait(600);
  ok(!!(await p.$(`[data-a=admBookOcr][data-id="${scanId}"]`)), 'OCR button appears for the scanned book');
  await p.click(`[data-a=admBookOcr][data-id="${scanId}"]`); await wait(300);
  ok(/পরীক্ষা করা হয়নি/.test(await txt()) && /কয়েক MB/.test(await txt()), 'OCR confirm box discloses: untested, data download, slow');
  await p.click('[data-a=admBookOcrNo]'); await wait(200); ok(!/বুঝেছি, শুরু করো/.test(await txt()), 'OCR confirm can be cancelled');
  await p.click(`[data-a=admBookOcr][data-id="${scanId}"]`); await wait(200); await p.click(`[data-a=admBookOcrGo][data-id="${scanId}"]`); await wait(4000);
  r = await rowOf('scan-only.pdf'); ok(/প্রস্তুত/.test(r) && /OCR/.test(r), 'OCR run makes the scanned book ready, with an OCR accuracy warning: ' + (r || '').replace(/\n+/g, ' | ').slice(0, 140));
  ok((await p.evaluate(() => window.__ocrCalls)) === 2 && (await p.evaluate(() => window.__ocrLang)) === 'ben+eng' && (await p.evaluate(() => window.__ocrW)) > 600 && (await p.evaluate(() => window.__ocrTerm)) === true, 'pages rendered to canvas, Bengali+English language, worker terminated');
  ok((await p.evaluate(async id => (await WSS.db.books.chunksOf(id)).map(c => c.page).sort().join(), scanId)) === '1,2', 'OCR text indexed on the exact pages');
  await p.click('[data-a=admBookReport]'); await wait(300);
  t = await txt(); ok(/রিপোর্ট বন্ধ করো/.test(t) && /OCR-এ পড়া পাতা: 2টি/.test(t) && /ত্রুটি: /.test(t), 'report lists status, warnings, OCR pages');
  await p.evaluate(() => { window.Tesseract = undefined; }); 
  // ছাত্র লগআউটে বন্ধ
  await p.evaluate(() => { WSS.app.S.admin = false; WSS.auth.sessionEnd(); WSS.app.go('adminBooks', {}, { top: true }); }); await wait(400);
  ok(!!(await p.$('#un')) && !/ইনডেক্স করো/.test(await txt()), 'book manager is protected (login page when logged out)');
  console.log('errors:', JSON.stringify(errs.slice(0, 5))); ok(errs.length === 0, 'no page/console errors');
  await b.close(); srv.close(); console.log(fails ? 'BOOKS E2E FAILED ' + fails : 'BOOKS E2E PASSED'); process.exit(fails ? 1 : 0);
});
