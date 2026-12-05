/* AI Ask Your Book — ধাপ B: খোঁজার ইঞ্জিন ও বুক প্যাক পরীক্ষা। চালাও: node tests/search-pack-test.js
   নিচের টুকরোগুলো নিজের লেখা নমুনা বাক্য — কোনো আসল পাঠ্যবইয়ের অংশ নয়। */
const fs = require('fs'), cp = require('child_process'), os = require('os'), path = require('path');
global.window = global; global.localStorage = undefined;
const load = f => (0, eval)(fs.readFileSync(f, 'utf8'));
load('js/db.js'); load('js/sample-data.js'); load('js/indexer.js'); load('js/search.js'); load('js/packs.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok:   ' : 'FAIL: ') + m); if (!c) fails++; };
const S = WSS.search, P = WSS.packs;

const SCI = [ // ক্লাস ৮ বিজ্ঞান (নমুনা)
  [1, 'আলো', 'আলো সরলরেখায় চলে। আলোর প্রতিফলনের নিয়ম অনুযায়ী আপতন কোণ ও প্রতিফলন কোণ সমান হয়। সমতল আয়নায় প্রতিবিম্ব সোজা ও অসদ হয়।'],
  [2, 'আলো', 'আলোর প্রতিসরণ ঘটে যখন আলো এক মাধ্যম থেকে অন্য মাধ্যমে যায়। জল থেকে বাতাসে আসার সময় আলো বেঁকে যায়।'],
  [3, 'তাপ', 'তাপ শক্তির একটি রূপ। তাপ সবসময় উষ্ণতর বস্তু থেকে শীতলতর বস্তুতে প্রবাহিত হয়। পরিবহণ, পরিচলন ও বিকিরণ তাপ সঞ্চালনের তিনটি পদ্ধতি।'],
  [4, 'ধ্বনি', 'ধ্বনি তরঙ্গ আকারে বাতাসে চলে। ধ্বনির জন্য মাধ্যম দরকার, শূন্যস্থানে ধ্বনি চলে না। প্রতিধ্বনি শুনতে কমপক্ষে সতেরো মিটার দূরত্ব লাগে।'],
  [5, 'ধ্বনি', 'ধ্বনির তীব্রতা মাপা হয় ডেসিবেল এককে। কম্পাঙ্ক বাড়লে সুর চড়া হয়।']
];
const EN = [ // ক্লাস ৬ জীবন বিজ্ঞান (ইংরেজি, নমুনা)
  [1, 'Chapter 1', 'Plants make their own food by photosynthesis. Chlorophyll in the leaves absorbs sunlight. Carbon dioxide and water are used to make glucose.'],
  [2, 'Chapter 1', 'Roots absorb water and minerals from the soil. The stem carries water to the leaves.'],
  [3, 'Chapter 2', 'Water boils at one hundred degrees Celsius at sea level. Ice melts at zero degrees Celsius.']
];
const HIS = [ // ক্লাস ১০ ইতিহাস (নমুনা)
  [1, 'প্রথম অধ্যায়', 'নমুনা ইতিহাস অনুচ্ছেদ। উনবিংশ শতকে বাংলায় নবজাগরণের সূচনা হয়। সংবাদপত্র ও শিক্ষার প্রসার সমাজ সংস্কারে ভূমিকা রাখে।'],
  [2, 'প্রথম অধ্যায়', 'নমুনা ইতিহাস অনুচ্ছেদ। রাজা রামমোহন রায় সতীদাহ প্রথা রদের জন্য আন্দোলন করেন।']
];
const mk = (id, cls, subj, book, rows) => rows.map((r, i) => ({ id: 'pack:' + id + ':' + i, pdfId: 'pack:' + id, packId: id, classNum: cls, subjectName: subj, bookName: book, chapter: r[1], page: r[0], text: r[2], len: r[2].length }));
const ALL = [].concat(mk('a', 8, 'বিজ্ঞান', 'নমুনা বিজ্ঞান', SCI), mk('b', 6, 'Life Science', 'Sample Science', EN), mk('c', 10, 'ইতিহাস', 'নমুনা ইতিহাস', HIS));
const ix = S.buildIndex(ALL);
const top = (q, o) => { const r = S.query(ix, q, o); return r; };

(async () => {
  // ---- শব্দ ভাঙা ও স্টেম ----
  ok(S.stem('আলোর') === 'আলো' && S.stem('তাপের') === 'তাপ' && S.stem('বস্তুগুলোর') === 'বস্তু' && S.stem('বইটি') === 'বই', 'Bengali suffix stripping (র, ের, গুলোর, টি)');
  ok(S.stem('আলো') === 'আলো' && S.stem('বই') === 'বই', 'short words are not over-stripped');
  ok(S.stem('plants') === 'plant' && S.stem('boiling') === 'boil' && S.stem('glass') === 'glass', 'English stemming');
  ok(S.tokens('What is the use of ১২ plants?').join() === 'use,12,plant', 'stop-words removed, Bengali digits normalised: ' + S.tokens('What is the use of ১২ plants?').join());
  ok(S.tokens('আলোর প্রতিফলন কী?').join() === 'আলো,প্রতিফলন', 'Bengali question words dropped');
  // ---- র‍্যাঙ্কিং ----
  const cases = [
    ['আলোর প্রতিফলনের নিয়ম কী?', 'a', 1], ['আলোর প্রতিসরণ কাকে বলে', 'a', 2], ['তাপ সঞ্চালনের পদ্ধতি কয়টি', 'a', 3],
    ['প্রতিধ্বনি শুনতে কত দূরত্ব লাগে', 'a', 4], ['ধ্বনির তীব্রতা কোন এককে মাপা হয়', 'a', 5], ['সতীদাহ প্রথা কে রদ করেন', 'c', 2],
    ['বাংলায় নবজাগরণ কখন শুরু হয়', 'c', 1], ['How do plants make food?', 'b', 1], ['At what temperature does water boil?', 'b', 3], ['What do roots absorb?', 'b', 2]
  ];
  let right = 0; cases.forEach(([q, id, pg]) => { const r = top(q); const h = r.hits[0]; if (h && h.chunk.packId === id && h.chunk.page === pg) right++; else console.log('      miss:', q, '→', h && h.chunk.packId + ' p' + h.chunk.page); });
  ok(right === cases.length, 'top-1 is the right passage for all ' + cases.length + ' Bengali/English questions (' + right + ')');
  ok(cases.every(([q]) => top(q).sufficient), 'all of those are judged "sufficient"');
  ok(top('আলোর প্রতিফলন').hits[0].coverage === 1, 'full coverage when every key term matches');
  // ---- নেই-এমন প্রশ্ন ----
  const none = ['মঙ্গল গ্রহে ঋতু কীভাবে হয়', 'Who won the football world cup?', 'পারমাণবিক বোমার ইতিহাস লেখো', 'তাপ এবং মহাকর্ষ বলের সম্পর্ক কী'];
  none.forEach(q => { const r = top(q); ok(!r.sufficient, 'not found → sufficient=false: "' + q + '" (' + (r.reason || 'ok') + ')'); });
  ok(!top('কী করো').sufficient && top('কী করো').reason.length > 5, 'question with only stop-words is refused with a reason');
  ok(!S.query(S.buildIndex([]), 'আলো').sufficient, 'empty library handled');
  // ---- ভুল বানান ----
  ok(top('photosynthsis in plants').hits[0] && top('photosynthsis in plants').hits[0].chunk.packId === 'b', 'small English typo still finds the passage');
  // ---- প্রতিবেশী টুকরো ----
  const h = top('প্রতিধ্বনি দূরত্ব').hits[0]; const nb = S.neighbours(ix, h, 1);
  ok(nb.every(c => c.pdfId === h.chunk.pdfId && Math.abs(c.page - h.chunk.page) <= 1) && nb.length >= 1, 'neighbouring chunks come from the same book and adjacent pages');

  // ---- ডাটাবেস: প্যাক, ফিল্টার ----
  await WSS.db.init();
  const rawPack = (id, cls, subj, name, rows, extra) => ({ format: 'wbbse-book-pack', version: 1, created: 'x', id, sig: P.fnv(rows.map(r => r[0] + r[2]).join('|')), book: Object.assign({ name, edition: '২০২৬', classNum: cls, subjectName: subj, pages: 9, pdf: '' }, extra || {}), chapters: [...new Set(rows.map(r => r[1]))], chunks: rows.map(r => [r[0], [...new Set(rows.map(x => x[1]))].indexOf(r[1]), r[2]]) });
  const pa = rawPack('a', 8, 'বিজ্ঞান', 'নমুনা বিজ্ঞান', SCI), pb = rawPack('b', 6, 'Life Science', 'Sample Science', EN), pc = rawPack('c', 10, 'ইতিহাস', 'নমুনা ইতিহাস', HIS);
  for (const p of [pa, pb, pc]) { const r = await P.importPack(p); if (!r.ok) console.log(r); }
  ok((await WSS.db.packs.list()).length === 3 && (await WSS.db.books.all()).length === ALL.length, 'three packs imported with all chunks');
  let r = await S.search('আলোর প্রতিফলনের নিয়ম কী?', {}); ok(r.sufficient && r.hits[0].chunk.page === 1 && r.hits[0].chunk.bookName === 'নমুনা বিজ্ঞান' && r.hits[0].chunk.chapter === 'আলো', 'DB search finds the passage with book, chapter, page');
  r = await S.search('আলোর প্রতিফলনের নিয়ম কী?', { classNum: 10 }); ok(!r.sufficient && r.searched === HIS.length, 'class filter: class 10 books do not contain the answer (searched ' + r.searched + ' chunks)');
  r = await S.search('How do plants make food?', { classNum: 6, subjectName: 'life science' }); ok(r.sufficient && r.hits[0].chunk.packId === 'b', 'class + subject filter (case-insensitive subject) works');
  r = await S.search('সতীদাহ', { classNum: 10, subjectName: 'ইতিহাস', bookKey: 'pack:c' }); ok(r.sufficient, 'book filter works');
  r = await S.search('তাপ', { chapter: 'আলো' }); ok(!r.hits.length, 'chapter filter restricts to that chapter');
  // একই pack আবার = প্রতিস্থাপন, ডুপ্লিকেট নয়
  await P.importPack(pa); ok((await WSS.db.books.all()).length === ALL.length, 're-importing a pack replaces it (no duplicate chunks)');
  // স্থানীয় বই: AI বন্ধ থাকলে খোঁজা যায় না
  const cls = (await WSS.db.getAll('classes')).find(c => c.number === 8), sub = (await WSS.db.getAll('subjects'))[0];
  const add = await WSS.db.pdfs.add({ name: 'local.pdf', buffer: new TextEncoder().encode('%PDF-1.4 local test bytes ' + 'x'.repeat(500)).buffer }, { classId: cls.id, subjectId: sub.id });
  const lid = add.id; await WSS.db.books.saveChunks(lid, [{ id: lid + ':1:0', pdfId: lid, classId: cls.id, subjectId: sub.id, classNum: 8, className: 'ক্লাস ৮', subjectName: sub.name, bookName: 'স্থানীয় বই', chapter: 'অধ্যায় ক', page: 7, text: 'নমুনা স্থানীয় বাক্য: কম্পিউটার নেটওয়ার্ক তথ্য আদান-প্রদান করে।', len: 50 }]);
  await WSS.db.books.setIndex(lid, { status: 'done', pages: 9, chunks: 1, at: 1 });
  S.resetCache(); r = await S.search('কম্পিউটার নেটওয়ার্ক', {}); ok(!r.sufficient, 'indexed but AI-disabled local book is NOT searched');
  r = await S.search('কম্পিউটার নেটওয়ার্ক', { includeDisabled: true }); ok(r.sufficient, 'includeDisabled (admin test mode) searches it');
  await WSS.db.books.setMeta(lid, { aiEnabled: true }); S.resetCache(); r = await S.search('কম্পিউটার নেটওয়ার্ক', {}); ok(r.sufficient && r.hits[0].chunk.page === 7, 'AI-enabled + indexed local book is searched');
  await WSS.db.books.setIndex(lid, { status: 'stale', at: 1 }); S.resetCache(); r = await S.search('কম্পিউটার নেটওয়ার্ক', {}); ok(!r.sufficient, 'stale index is excluded from search');
  await WSS.db.books.setIndex(lid, { status: 'done', pages: 9, chunks: 1, at: 1 });
  // বইয়ের নাম/ক্লাস বদলালে টুকরোর তথ্যও বদলায়
  await WSS.db.books.setMeta(lid, { bookName: 'নতুন নাম', edition: '২০৩০' }); let lc = (await WSS.db.books.chunksOf(lid))[0];
  ok(lc.bookName === 'নতুন নাম' && lc.edition === '২০৩০', 'renaming a book updates its chunks\' book name/edition');
  const c9 = (await WSS.db.getAll('classes')).find(c => c.number === 9) || { id: 'c9' };
  const upd = await WSS.db.pdfs.update(lid, { classId: c9.id, subjectId: '' }); lc = (await WSS.db.books.chunksOf(lid))[0];
  ok(upd.ok && lc.classNum === 9 && lc.classId === c9.id, 're-assigning class updates chunk classNum (' + lc.classNum + ')');
  await WSS.db.pdfs.update(lid, { classId: cls.id, subjectId: sub.id }); await WSS.db.books.setMeta(lid, { bookName: 'স্থানীয় বই' });

  // ---- এক্সপোর্ট → ZIP ----
  const ex0 = await P.exportAll({}); ok(ex0.ok && ex0.index.length === 1 && ex0.index[0].id === lid, 'export includes only AI-enabled indexed local books (1)');
  await WSS.db.pdfs.add({ name: 'noclass.pdf', buffer: new TextEncoder().encode('%PDF-1.4 other ' + 'y'.repeat(600)).buffer }, { classId: cls.id }).then(async a => { await WSS.db.books.saveChunks(a.id, [{ id: a.id + ':1:0', pdfId: a.id, text: 'x y z', page: 1, chapter: '' }]); await WSS.db.books.setIndex(a.id, { status: 'done', pages: 1, chunks: 1 }); await WSS.db.books.setMeta(a.id, { aiEnabled: true }); });
  const ex1 = await P.exportAll({}); ok(ex1.ok && ex1.skipped.length === 1 && /ক্লাস বা বিষয়/.test(ex1.skipped[0]), 'book without class/subject is skipped with an explanation');
  const ex2 = await P.exportAll({ withPdf: true }); ok(ex2.ok && ex2.files.some(f => /\.pdf$/.test(f.name)) && ex2.index[0].pdf.startsWith('books/'), 'withPdf option adds the PDF file and its link in index.json');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-')); fs.writeFileSync(tmp + '/o.zip', ex2.zip);
  const t = cp.spawnSync('unzip', ['-t', tmp + '/o.zip'], { encoding: 'utf8' }); ok(/No errors detected/.test(t.stdout), 'ZIP passes `unzip -t` (CRC and structure valid)');
  const py = cp.spawnSync('python3', ['-I', '-c', 'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print("|".join(z.namelist()));print(z.testzip())', tmp + '/o.zip'], { encoding: 'utf8' }); ok(/books\/index\.json\|books\/.*\.json\|.*\.pdf/.test(py.stdout) && /None/.test(py.stdout), 'Python zipfile reads it: ' + py.stdout.split('\n')[0]);
  cp.spawnSync('unzip', ['-q', tmp + '/o.zip', '-d', tmp + '/x']);
  const idxJson = JSON.parse(fs.readFileSync(tmp + '/x/books/index.json', 'utf8')), packJson = JSON.parse(fs.readFileSync(tmp + '/x/' + idxJson.books[0].file, 'utf8'));
  ok(idxJson.format === 'wbbse-book-index' && packJson.format === 'wbbse-book-pack' && packJson.book.classNum === 8 && packJson.chunks[0][0] === 7, 'index.json and pack file contents are correct');
  ok(Buffer.compare(fs.readFileSync(tmp + '/x/' + packJson.book.pdf), Buffer.from(await WSS.db.pdfs.getData(lid))) === 0, 'PDF inside the ZIP is byte-identical to the stored PDF');
  ok(P.validate(packJson).ok, 'exported pack passes validation');
  ok(P.fnv('abc') === P.fnv('abc') && P.fnv('abc') !== P.fnv('abd'), 'signature changes with content');

  // ---- ইমপোর্ট যাচাই ----
  const bad = (m, f) => { const q = JSON.parse(JSON.stringify(pa)); f(q); const v = P.validate(q); ok(!v.ok, 'validation rejects: ' + m); };
  bad('wrong format', q => q.format = 'x'); bad('wrong version', q => q.version = 9); bad('id with path chars', q => q.id = '../evil'); bad('no book name', q => q.book.name = '');
  bad('class 0', q => q.book.classNum = 0); bad('empty chunks', q => q.chunks = []); bad('page 0', q => q.chunks[0][0] = 0); bad('text too long', q => q.chunks[0][2] = 'ক'.repeat(5000));
  bad('chapter index out of range', q => q.chunks[0][1] = 99); bad('non-string text', q => q.chunks[0][2] = 5);
  ok(!(await P.importText('{ not json')).ok && !(await P.importText('{"a":1}')).ok, 'importText rejects broken JSON and foreign JSON');
  const evil = rawPack('e1', 8, 'বিজ্ঞান', '<img src=x onerror=1>', [[1, 'অ', 'নিরীহ লেখা এখানে আছে।']], { pdf: '../../etc/passwd' }); await P.importPack(evil);
  ok((await WSS.db.packs.get('e1')).pdf === '' && (await WSS.db.packs.get('e1')).name.includes('<img'), 'unsafe pdf path dropped; names kept as plain text (escaped when displayed)');
  await WSS.db.packs.remove('e1'); ok(!(await WSS.db.packs.get('e1')) && (await WSS.db.books.chunksOf('pack:e1')).length === 0, 'removing a pack removes its chunks');

  // ---- সিঙ্ক (নকল fetch) ----
  for (const m of await WSS.db.packs.list()) await WSS.db.packs.remove(m.id);
  const files = { 'books/index.json': { format: 'wbbse-book-index', version: 1, books: [{ id: 'a', name: 'নমুনা বিজ্ঞান', sig: pa.sig, file: 'books/a.json' }, { id: 'b', name: 'Sample Science', sig: pb.sig, file: 'books/b.json' }] }, 'books/a.json': pa, 'books/b.json': pb };
  let calls = []; const mkFetch = (fs_, opt) => async (u) => { calls.push(u); if (opt && opt.offline) throw new Error('offline'); if (!(u in fs_)) return { ok: false, status: 404 }; const body = JSON.stringify(fs_[u]); return { ok: true, status: 200, json: async () => JSON.parse(body), text: async () => body }; };
  let s1 = await P.sync({ fetch: mkFetch(files) }); ok(s1.ok && s1.added === 2 && s1.checked === 2 && (await WSS.db.packs.list()).length === 2, 'first sync downloads 2 books');
  calls = []; s1 = await P.sync({ fetch: mkFetch(files) }); ok(s1.ok && s1.same === 2 && s1.added === 0 && !calls.some(c => /a\.json|b\.json/.test(c)), 'second sync skips unchanged books (no pack downloads)');
  const pa2 = rawPack('a', 8, 'বিজ্ঞান', 'নমুনা বিজ্ঞান', SCI.concat([[6, 'ধ্বনি', 'অনুরণন তখন ঘটে যখন কম্পাঙ্ক মিলে যায়।']]));
  files['books/a.json'] = pa2; files['books/index.json'].books[0].sig = pa2.sig;
  s1 = await P.sync({ fetch: mkFetch(files) }); ok(s1.ok && s1.updated === 1 && (await WSS.db.books.chunksOf('pack:a')).length === SCI.length + 1, 'changed book (new signature) is re-downloaded and replaced');
  files['books/index.json'].books = files['books/index.json'].books.slice(0, 1); s1 = await P.sync({ fetch: mkFetch(files) }); ok(s1.removed === 1 && !(await WSS.db.packs.get('b')), 'book dropped from index.json is removed from the device');
  s1 = await P.sync({ fetch: mkFetch({}) }); ok(s1.ok && s1.none && (await WSS.db.packs.list()).length === 1, 'no books/ folder hosted (404) is normal: nothing changes, no error');
  s1 = await P.sync({ fetch: mkFetch(files, { offline: true }) }); ok(!s1.ok && s1.offline && (await WSS.db.packs.list()).length === 1, 'offline sync fails gracefully and keeps existing books');
  files['books/index.json'].books.push({ id: 'z', name: 'evil', sig: 'x', file: '../../secret.json' }); s1 = await P.sync({ fetch: mkFetch(files) }); ok(!s1.ok && s1.errors.length === 1 && !calls.some(c => /secret/.test(c)), 'index entry with a path outside books/ is refused and never fetched');
  files['books/index.json'].books.pop(); files['books/a.json'] = { format: 'x' }; files['books/index.json'].books[0].sig = 'new'; s1 = await P.sync({ fetch: mkFetch(files) }); ok(!s1.ok && /বুক প্যাক ফাইল নয়/.test(s1.errors[0]) && (await WSS.db.books.chunksOf('pack:a')).length === SCI.length + 1, 'corrupt downloaded pack is rejected; the old good copy stays');
  console.log(fails ? 'SEARCH/PACK TESTS FAILED ' + fails : 'SEARCH/PACK TESTS PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(1); });
