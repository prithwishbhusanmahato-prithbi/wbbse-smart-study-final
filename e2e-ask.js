/* ছাত্রের চ্যাট (ধাপ D) আসল ব্রাউজারে, মক প্রক্সি দিয়ে। চালাও: node tests/e2e-ask.js (Playwright, pdfjs-dist, python3+reportlab) */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const { chromium } = require('playwright');
const PJ = process.env.PDFJS_DIR || '/opt/npm-tools/node_modules/pdfjs-dist/build';
const root = process.cwd();
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.pdf': 'application/pdf' };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ask-')); fs.mkdirSync(tmp + '/books');
fs.writeFileSync(tmp + '/s.json', JSON.stringify([['প্রথম পাতা। আলো সরলরেখায় চলে।'], ['দ্বিতীয় পাতা। আলোর প্রতিফলনের নিয়ম।'], ['তৃতীয় পাতা।']]));
cp.execFileSync('python3', ['-I', 'tests/make-bn-pdf.py', tmp + '/books/sci.pdf', tmp + '/s.json']);
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); const f = u.startsWith('/books/') ? path.join(tmp, u) : u.startsWith('/pdfjs/') ? path.join(PJ, u.slice(7)) : path.join(root, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(8774, async () => {
  let fails = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) fails++; };
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 760 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await ctx.route(/cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  let proxyCalls = 0, mode = 'ok', lastBody = null;
  await ctx.route('https://proxy.test/**', async r => {
    const req = r.request(); const h = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: Object.assign({ 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, h) });
    proxyCalls++; lastBody = JSON.parse(req.postData());
    if (mode === 'down') return r.fulfill({ status: 503, headers: h, body: JSON.stringify({ error: 'AI সেবার সীমা এই মুহূর্তে শেষ।', code: 'quota' }) });
    r.fulfill({ status: 200, headers: h, body: JSON.stringify({ found: true, book_answer: 'আলোর প্রতিফলনের নিয়ম বইয়ে আছে।', extra_explanation: 'আয়নায় ছবি দেখা যায়।', used: ['P1'], followups: ['প্রতিসরণ কী?'] }) });
  });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load|proxy.test/.test(m.text())) errs.push(m.text()); });
  const txt = async () => await p.evaluate(() => document.getElementById('app').innerText);
  const wait = ms => p.waitForTimeout(ms);
  const inject = () => p.evaluate(async () => { const m = await import('/pdfjs/pdf.mjs'); m.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.mjs'; window.pdfjsLib = m; });
  const open = async () => { await p.goto('http://localhost:8774/'); await p.waitForSelector('#app *'); await wait(1000); await inject(); };
  await open(); await p.evaluate(() => { localStorage.setItem('wss.welcomed', 'true'); }); await open();
  // খালি অবস্থা
  await p.click('[data-v=ask]'); await wait(700);
  ok(/এখনো কোনো বই চালু নেই/.test(await txt()), 'empty state when no books are available');
  // বই আনা (প্যাক) + AI সেটিং
  await p.evaluate(async () => {
    const SCI = [[1, 'আলো', 'আলো সরলরেখায় চলে। সমতল আয়নায় প্রতিবিম্ব সোজা হয়।'], [2, 'আলো', 'আলোর প্রতিফলনের নিয়ম অনুযায়ী আপতন কোণ ও প্রতিফলন কোণ সমান হয়।'], [3, 'তাপ', 'তাপ শক্তির একটি রূপ। তাপ উষ্ণতর বস্তু থেকে শীতলতর বস্তুতে প্রবাহিত হয়।']];
    const chs = ['আলো', 'তাপ'];
    await WSS.packs.importPack({ format: 'wbbse-book-pack', version: 1, created: 'x', id: 'sci8', sig: 'abc', book: { name: 'নমুনা বিজ্ঞান', edition: '২০২৬', classNum: 8, subjectName: 'বিজ্ঞান', pages: 3, pdf: 'books/sci.pdf' }, chapters: chs, chunks: SCI.map(r => [r[0], chs.indexOf(r[1]), r[2]]) });
    WSS.ai.setCfg({ enabled: true, proxyUrl: 'https://proxy.test' });
  });
  await p.evaluate(() => WSS.app.go('home', {}, { top: true })); await wait(300);
  await p.click('[data-v=ask]'); await wait(900);
  let t = await txt(); const so = (await p.$$eval('#ak-c option, #ak-b option', o => o.map(x => x.textContent))).join('|'); ok(/ক্লাস ৮/.test(so) && /নমুনা বিজ্ঞান/.test(so), 'chat screen lists class and book from the pack');
  await p.selectOption('#ak-c', '8'); await wait(300); await p.selectOption('#ak-b', 'pack:sci8'); await wait(300);
  ok((await p.$$eval('#ak-h option', o => o.map(x => x.textContent))).join() === 'পুরো বই,আলো,তাপ', 'chapter list comes from the book');
  await p.selectOption('#ak-f', 'short'); await wait(200);
  // প্রশ্ন
  await p.fill('#ak-q', 'আলোর প্রতিফলনের নিয়ম কী?'); await p.click('form[data-f=askQ] button[type=submit]'); await wait(1200);
  t = await txt();
  ok(/📘 বই থেকে/.test(t) && /আলোর প্রতিফলনের নিয়ম বইয়ে আছে/.test(t), 'AI answer shown under "from the book"');
  ok(/নমুনা বিজ্ঞান · আলো · পাতা ২/.test(t) && /পাতা ২ খোলো/.test(t), 'citation shows book, chapter and exact page (from local chunk)');
  ok(/বইয়ের অংশ নয়/.test(t) && /আয়নায় ছবি দেখা যায়/.test(t), 'extra explanation is separate and labelled');
  ok(proxyCalls === 1 && lastBody.format === 'short' && lastBody.classNum === 8, 'request carries format and class');
  ok(/প্রতিসরণ কী\?/.test(t), 'follow-up chip visible');
  await p.screenshot({ path: '/tmp/ask-1.png' });
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no horizontal overflow at 360px');
  // পাতা খোলো → PDF ২ নম্বর পাতায়
  await p.click('[data-a=askOpen]'); await wait(2500);
  ok(/পাতা ২ \/ ৩/.test(await p.evaluate(() => document.getElementById('pdf-pos').innerText)), 'opening the citation jumps to the exact PDF page (2 / 3)');
  await p.evaluate(() => history.back()); await wait(600);
  if (!/বইকে জিজ্ঞাসা করো/.test(await txt())) await p.evaluate(() => WSS.app.go('ask', {}, { replace: true }));
  await wait(600);
  ok(/আলোর প্রতিফলনের নিয়ম বইয়ে আছে/.test(await txt()), 'back returns to the chat with history intact');
  // ফলো-আপ
  await p.click('[data-a=askFu]'); await wait(1200);
  ok(proxyCalls === 2 && /প্রতিসরণ কী\?/.test(await txt()), 'follow-up chip sends a new question');
  // বইয়ে নেই → হুবহু বার্তা, AI ডাকা হয় না
  const before = proxyCalls;
  await p.fill('#ak-q', 'কম্পিউটার নেটওয়ার্ক কাকে বলে?'); await p.click('form[data-f=askQ] button[type=submit]'); await wait(900);
  ok((await txt()).includes('এই প্রশ্নের উত্তর নির্বাচিত পাঠ্যবইয়ে পাওয়া যায়নি।') && proxyCalls === before, 'not in book -> exact NOT_FOUND text and no AI call');
  // AI ব্যর্থ → শুধু বইয়ের অংশ
  mode = 'down';
  await p.fill('#ak-q', 'তাপ কীভাবে প্রবাহিত হয়?'); await p.click('form[data-f=askQ] button[type=submit]'); await wait(1200);
  t = await txt(); ok(/বইয়ে পাওয়া অংশ \(হুবহু বই থেকে\)/.test(t) && /সীমা এই মুহূর্তে শেষ/.test(t) && /শীতলতর/.test(t), 'AI down -> shows raw book passages with the reason');
  // কপি
  await p.evaluate(() => { window.__c = ''; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async s => { window.__c = s; } }, configurable: true }); });
  await p.click('[data-a=askCopy] >> nth=0'); await wait(500);
  ok(/সূত্র:/.test(await p.evaluate(() => window.__c)) && /পাতা ২/.test(await p.evaluate(() => window.__c)), 'copy puts answer and sources on clipboard');
  // রিলোডে ইতিহাস থাকে; মুছলে যায়
  await open(); await p.evaluate(() => WSS.app.go('ask', {}, { top: true })); await wait(900);
  ok(/আলোর প্রতিফলনের নিয়ম কী\?/.test(await txt()), 'history survives reload');
  await p.click('[data-a=askClear]'); await wait(400);
  ok(!(await p.evaluate(() => document.getElementById('ak-chat').innerText)).includes('তুমি') && (await p.evaluate(() => localStorage.getItem('wss.askHist'))) === '[]', 'clear removes history from screen and storage');
  // AI বন্ধ
  await p.evaluate(() => WSS.ai.setCfg({ enabled: false, proxyUrl: 'https://proxy.test' })); await wait(100); const c2 = proxyCalls;
  await p.fill('#ak-q', 'আলোর প্রতিফলনের নিয়ম কী?'); await p.click('form[data-f=askQ] button[type=submit]'); await wait(900);
  ok(/AI এখন চালু নেই/.test(await txt()) && proxyCalls === c2, 'AI off -> passages only, no network');
  ok(errs.length === 0, 'no page/console errors ' + JSON.stringify(errs));
  await b.close(); srv.close(); console.log(fails ? '\nFAILED ' + fails : '\nASK E2E PASSED'); process.exit(fails ? 1 : 0);
});
