/* AI Ask Your Book — ধাপ C: ক্লায়েন্ট AI মডিউল (মক প্রক্সি দিয়ে)। চালাও: node tests/ai-test.js
   আসল AI সেবা ডাকা হয় না; বইয়ের টুকরো নিজের লেখা নমুনা। */
const fs = require('fs');
global.window = global; global.localStorage = undefined;
const load = f => (0, eval)(fs.readFileSync(f, 'utf8'));
load('js/db.js'); load('js/sample-data.js'); load('js/indexer.js'); load('js/search.js'); load('js/packs.js'); load('js/ai.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok:   ' : 'FAIL: ') + m); if (!c) fails++; };
const A = WSS.ai, P = WSS.packs;
const SCI = [[1, 'আলো', 'আলো সরলরেখায় চলে। আলোর প্রতিফলনের নিয়ম অনুযায়ী আপতন কোণ ও প্রতিফলন কোণ সমান হয়। সমতল আয়নায় প্রতিবিম্ব সোজা ও অসদ হয়।'], [2, 'আলো', 'আলোর প্রতিসরণ ঘটে যখন আলো এক মাধ্যম থেকে অন্য মাধ্যমে যায়। জল থেকে বাতাসে আসার সময় আলো বেঁকে যায়।'], [3, 'তাপ', 'তাপ শক্তির একটি রূপ। তাপ সবসময় উষ্ণতর বস্তু থেকে শীতলতর বস্তুতে প্রবাহিত হয়।']];
const rawPack = (id, cls, subj, name, rows) => ({ format: 'wbbse-book-pack', version: 1, created: 'x', id, sig: P.fnv(rows.map(r => r[0] + r[2]).join('|')), book: { name, edition: '২০২৬', classNum: cls, subjectName: subj, pages: 9, pdf: '' }, chapters: [...new Set(rows.map(r => r[1]))], chunks: rows.map(r => [r[0], [...new Set(rows.map(x => x[1]))].indexOf(r[1]), r[2]]) });
const resp = (status, obj) => ({ ok: status < 400, status, json: async () => obj });

(async () => {
  await WSS.db.init();
  await P.importPack(rawPack('a', 8, 'বিজ্ঞান', 'নমুনা বিজ্ঞান', SCI));
  let calls = [];
  const mk = (r) => async (u, init) => { calls.push({ u, body: init && init.body ? JSON.parse(init.body) : null }); return typeof r === 'function' ? r(u, init) : r; };
  const Q = 'আলোর প্রতিফলনের নিয়ম কী?';
  const base = { question: Q, classNum: 8 };

  // config validation
  ok(A.validProxy('https://x.workers.dev/') === 'https://x.workers.dev' && A.validProxy('http://evil.com') === '' && A.validProxy('javascript:alert(1)') === '' && A.validProxy('http://localhost:8787') === 'http://localhost:8787' && A.validProxy('https://a b') === '', 'validProxy');
  ok(A.cfg().ready === false, 'default: not configured');

  // AI off: search-only, no network
  let r = await A.ask(Object.assign({ fetch: mk(resp(200, {})) }, base));
  ok(r.found && r.mode === 'search' && r.aiError === 'off' && r.passages[0].page === 1 && calls.length === 0, 'AI off -> search-only passages, no network call');

  // not found: no AI call even if AI on
  A.setCfg({ enabled: true, proxyUrl: 'https://proxy.example' });
  ok(A.cfg().ready && A.cfg().source === 'local', 'config saved');
  calls = [];
  r = await A.ask({ question: 'কম্পিউটার নেটওয়ার্ক কী', classNum: 8, fetch: mk(resp(200, {})) });
  ok(r.found === false && r.message === 'এই প্রশ্নের উত্তর নির্বাচিত পাঠ্যবইয়ে পাওয়া যায়নি।' && calls.length === 0, 'no local match -> exact NOT_FOUND text, AI not called');
  r = await A.ask({ question: Q, classNum: 5, fetch: mk(resp(200, {})) });
  ok(r.found === false && calls.length === 0, 'wrong class filter -> not found, no AI call');

  // good AI answer, citations mapped locally
  const good = { found: true, book_answer: 'আলোর প্রতিফলনের নিয়ম অনুযায়ী আপতন কোণ ও প্রতিফলন কোণ সমান হয়।', extra_explanation: 'আয়নায় এভাবেই ছবি দেখা যায়।', used: ['P1', 'P99'], followups: ['প্রতিসরণ কী?'] };
  calls = [];
  r = await A.ask(Object.assign({ format: 'short', lang: 'bn', history: [{ q: 'a', a: 'b' }], fetch: mk(resp(200, Object.assign({ usage: { in: 100, out: 20 } }, good))) }, base));
  ok(r.found && r.mode === 'ai' && r.citations.length === 1 && r.citations[0].page === 1 && r.citations[0].book === 'নমুনা বিজ্ঞান' && r.citations[0].chapter === 'আলো' && r.citations[0].packId === 'a', 'citation page/book/chapter come from local chunk, invalid id dropped');
  ok(r.extra && r.bookAnswer && r.extra !== r.bookAnswer && r.followups.length === 1, 'book answer and extra explanation kept separate');
  ok(r.grounding > 0.6 && r.lowGrounding === false, 'grounding high for faithful answer: ' + r.grounding.toFixed(2));
  ok(calls[0].u === 'https://proxy.example/ask' && calls[0].body.format === 'short' && calls[0].body.classNum === 8 && calls[0].body.history.length === 1 && calls[0].body.passages.length >= 1 && !('page' in calls[0].body.passages[0]), 'request: URL, format, class, history forwarded; passages carry no page numbers');
  ok(!JSON.stringify(calls[0].body).includes('apiKey'), 'no key field in request');

  // low grounding flagged
  r = await A.ask(Object.assign({ fetch: mk(resp(200, { found: true, book_answer: 'নিউটনের তৃতীয় সূত্র হলো প্রত্যেক ক্রিয়ার সমান ও বিপরীত প্রতিক্রিয়া আছে।', used: ['P1'] })) }, base));
  ok(r.mode === 'ai' && r.lowGrounding === true, 'unrelated answer flagged lowGrounding: ' + r.grounding.toFixed(2));

  // AI says not found / no source
  r = await A.ask(Object.assign({ fetch: mk(resp(200, { found: false, book_answer: '', used: [] })) }, base));
  ok(r.found === false && r.source === 'ai' && r.message.startsWith('এই প্রশ্নের উত্তর'), 'AI found:false -> NOT_FOUND');
  r = await A.ask(Object.assign({ fetch: mk(resp(200, { found: true, book_answer: 'বানানো উত্তর', used: ['P40'] })) }, base));
  ok(r.found === false, 'answer without a valid source is rejected client-side too');

  // errors -> search-only fallback
  r = await A.ask(Object.assign({ fetch: mk(resp(429, { error: 'সীমা শেষ', code: 'limit' })) }, base));
  ok(r.mode === 'search' && r.aiError === 'limit' && /সীমা শেষ/.test(r.note) && r.passages.length, '429 -> search-only with server message');
  r = await A.ask(Object.assign({ fetch: async () => { throw new TypeError('x'); } }, base));
  ok(r.mode === 'search' && r.aiError === 'network', 'network failure -> search-only');
  r = await A.ask(Object.assign({ fetch: async () => { const e = new Error('a'); e.name = 'AbortError'; throw e; } }, base));
  ok(r.mode === 'search' && /সময়মতো/.test(r.note), 'timeout -> search-only');
  r = await A.ask(Object.assign({ fetch: mk({ ok: true, status: 200, json: async () => { throw new Error('bad'); } }) }, base));
  ok(r.mode === 'search', 'unparseable response -> search-only');
  Object.defineProperty(global, 'navigator', { value: { onLine: false }, configurable: true, writable: true }); calls = [];
  r = await A.ask(Object.assign({ fetch: mk(resp(200, good)) }, base));
  ok(r.mode === 'search' && r.aiError === 'offline' && calls.length === 0, 'offline -> no call, search-only'); Object.defineProperty(global, 'navigator', { value: { onLine: true }, configurable: true, writable: true });

  // input checks
  ok((await A.ask({ question: '  ' })).ok === false && (await A.ask({ question: 'x'.repeat(501) })).ok === false, 'empty/long question rejected');

  // usage counters
  const u = A.usage(); ok(u.total.asked >= 10 && u.total.answered >= 2 && u.total.notFound >= 3 && u.total.errors >= 3 && u.total.tin >= 100, 'usage counters: ' + JSON.stringify(u.total));

  // health
  let h = await A.health('https://proxy.example', mk(resp(200, { ok: true, service: 'wbbse-smart-study-proxy', configured: true, provider: 'gemini' })));
  ok(h.ok && h.configured, 'health ok');
  h = await A.health('https://proxy.example', mk(resp(200, { service: 'other' }))); ok(!h.ok, 'health wrong service');
  h = await A.health('http://evil.com', mk(resp(200, {}))); ok(!h.ok, 'health rejects http url');
  h = await A.health('https://proxy.example', async () => { throw new Error('x'); }); ok(!h.ok, 'health network error');

  // ত্রুটি-লগ ও রিমোট ব্যবহার
  ok(A.log().length >= 3 && A.log().every(x => x.at && x.code), 'error log keeps recent AI failures: ' + A.log().map(x => x.code).join());
  let ru = await A.remoteUsage('https://proxy.example', 'tok', mk(resp(200, { ok: true, day: '2026-12-05', total: 7, cap: 1000, durable: false })));
  ok(ru.ok && ru.total === 7 && calls[calls.length - 1].u === 'https://proxy.example/usage', 'remoteUsage reads the proxy total');
  ru = await A.remoteUsage('https://proxy.example', 'bad', mk(resp(401, { error: 'x' }))); ok(!ru.ok && /টোকেন/.test(ru.error), 'remoteUsage 401 → token message');
  ok(!(await A.remoteUsage('https://proxy.example', '', mk(resp(200, {})))).ok && !(await A.remoteUsage('http://evil.com', 't', mk(resp(200, {})))).ok, 'remoteUsage needs token and https');
  A.resetUsage(); ok(A.usage().total.asked === 0 && A.log().length === 0, 'resetUsage clears counters and log');

  // index.json.ai → aiRemote (ছাত্রের ডিভাইস)
  localStorage = undefined; WSS.ls.set('aiCfg', null);
  ok(A.cfg().source === 'none', 'cleared local cfg');
  const idx = { format: 'wbbse-book-index', version: 1, books: [], ai: { enabled: true, proxy: 'https://remote.example' } };
  const sf = async (u) => ({ ok: true, status: 200, json: async () => idx, text: async () => JSON.stringify(idx), arrayBuffer: async () => new ArrayBuffer(0) });
  await P.sync({ fetch: sf, base: 'books/' });
  ok(A.cfg().ready && A.cfg().source === 'remote' && A.cfg().proxyUrl === 'https://remote.example', 'sync stores remote AI config');
  idx.ai = { enabled: true, proxy: 'http://evil.example' }; await P.sync({ fetch: sf, base: 'books/' });
  ok(!A.cfg().ready, 'remote config with bad proxy ignored');
  delete idx.ai; WSS.ls.set('aiRemote', { enabled: true, proxy: 'https://remote.example' }); await P.sync({ fetch: sf, base: 'books/' });
  ok(!A.cfg().ready, 'config removed from index.json removes remote config');

  // export carries local config
  A.setCfg({ enabled: true, proxyUrl: 'https://proxy.example' });
  const cls = (await WSS.db.getAll('classes')).find(c => c.number === 8), sub = (await WSS.db.getAll('subjects'))[0];
  const add = await WSS.db.pdfs.add({ name: 'local.pdf', buffer: new TextEncoder().encode('%PDF-1.4 local ' + 'x'.repeat(500)).buffer }, { classId: cls.id, subjectId: sub.id });
  await WSS.db.books.saveChunks(add.id, [{ id: add.id + ':1:0', pdfId: add.id, classId: cls.id, subjectId: sub.id, classNum: 8, className: 'ক্লাস ৮', subjectName: sub.name, bookName: 'স্থানীয় বই', chapter: 'ক', page: 7, text: 'নমুনা স্থানীয় বাক্য।', len: 20 }]);
  await WSS.db.books.setIndex(add.id, { status: 'done', pages: 9, chunks: 1, at: 1 }); await WSS.db.books.setMeta(add.id, { aiEnabled: true });
  const ex = await P.exportAll({ withPdf: false });
  const ij = ex.ok ? JSON.parse(Buffer.from(ex.zip).toString('latin1').match(/\{"format":"wbbse-book-index".*?"ai":\{[^}]*\}\}/s)?.[0] || 'null') : null;
  ok(ex.ok && ij && ij.ai.proxy === 'https://proxy.example' && ij.ai.enabled === true, 'index.json export carries AI proxy URL' + (ex.ok ? '' : ' ' + ex.error));
  const zs = Buffer.from(ex.zip || []).toString('latin1');
  ok(!/AI_API_KEY|apiKey|sk-[A-Za-z0-9]{10}/.test(zs), 'no key-like strings in export');

  console.log(fails ? '\nFAILED: ' + fails : '\nAI CLIENT TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
