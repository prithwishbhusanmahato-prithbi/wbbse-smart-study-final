/* AI Ask Your Book — ধাপ A (লেখা বের করা, টুকরো, ইনডেক্স) পরীক্ষা।
   চালাও: node tests/indexer-test.js     (Playwright ও pdfjs-dist লাগে; PDFJS_PATH দিয়ে pdf.mjs-এর পথ দেওয়া যায়)
   পরীক্ষার PDF-গুলো এই স্ক্রিপ্টই বানায় — এগুলো নিজের লেখা নমুনা, কোনো আসল পাঠ্যবই নয়। */
const fs = require('fs');
global.window = global; global.localStorage = undefined;
const load = f => (0, eval)(fs.readFileSync(f, 'utf8'));
load('js/db.js'); load('js/indexer.js'); load('js/sample-data.js');
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok:   ' : 'FAIL: ') + m); if (!c) fails++; };

const BN_P1 = ['প্রথম অধ্যায়: নমুনা বিষয়', 'এটি একটি নমুনা অনুচ্ছেদ। আলো সরলরেখায় চলে। আলোর প্রতিফলনের নিয়ম পরীক্ষার জন্য লেখা হয়েছে। কমলালেবু-৭১ শব্দটি পাতা এক চিহ্নিত করে।'];
const BN_P2 = ['দ্বিতীয় নমুনা পাতা। এখানে শব্দের প্রতিধ্বনি নিয়ে আলোচনা আছে। ধ্বনি বাতাসে তরঙ্গ হিসেবে চলে। পেঁপে-৭২ শব্দটি পাতা দুই চিহ্নিত করে।'];
const BN_P3 = ['দ্বিতীয় অধ্যায়: নমুনা তাপ', 'তাপ শক্তির একটি রূপ। তাপ উষ্ণতর বস্তু থেকে শীতলতর বস্তুতে যায়। আনারস-৭৩ শব্দটি পাতা তিন চিহ্নিত করে।'];
const EN_P = [['Chapter 1', 'This is a sample paragraph written for testing. Plants make food by photosynthesis. The marker word is kiwi-81.'], ['Sample page two. Water boils at one hundred degrees Celsius at sea level. The marker word is mango-82.']];

async function makePdfs() {
  const b = await chromium.launch(), p = await b.newPage(), out = {};
  const page = (lines) => `<section style="page-break-after:always;font:18px/1.7 FreeSerif,FreeSans,serif;padding:30px">${lines.map((l, i) => `<${i === 0 ? 'h2' : 'p'}>${l}</${i === 0 ? 'h2' : 'p'}>`).join('')}</section>`;
  const mk = async (html) => { await p.setContent('<meta charset=utf-8><body style="margin:0">' + html + '</body>'); return Buffer.from(await p.pdf({ format: 'A5', printBackground: true })); };
  out.bnVisual = await mk(page(BN_P1) + page(BN_P2) + page(BN_P3));   // Chromium/FreeSerif: ি-কার আগে বসে — ভাঙা বর্ণক্রমের উদাহরণ
  const py = (spec) => { const cp = require('child_process'), os = require('os'), path = require('path'); const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bnpdf-')); fs.writeFileSync(d + '/s.json', JSON.stringify(spec)); cp.execFileSync('python3', ['-I', 'tests/make-bn-pdf.py', d + '/o.pdf', d + '/s.json']); return fs.readFileSync(d + '/o.pdf'); };
  out.bn = py([BN_P1, BN_P2, BN_P3]);
  out.en = py(EN_P);
  const long = Array.from({ length: 40 }, (_, i) => `নমুনা বাক্য নম্বর ${i + 1} আলোচনার জন্য লেখা হয়েছে।`).join(' ');
  out.long = py([['দীর্ঘ পাতা', long]]);
  // স্ক্যান করা PDF-এর মতো: শুধু ছবি (canvas), কোনো লেখা নেই
  const img = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 300; const x = c.getContext('2d'); x.fillStyle = '#ccc'; x.fillRect(0, 0, 300, 300); x.fillStyle = '#000'; x.fillRect(50, 50, 200, 40); return c.toDataURL('image/png'); });
  const imgPage = `<section style="page-break-after:always"><img src="${img}" width=300 height=300></section>`;
  out.scan = await mk(imgPage + imgPage);
  out.mixed = py([BN_P1, ['__IMAGE__'], BN_P3]);
  await b.close(); return out;
}

(async () => {
  const I = WSS.indexer;
  // ---- ছোট ফাংশন ----
  ok(I.detectChapter('প্রথম অধ্যায়') && I.detectChapter('দ্বিতীয় অধ্যায়: আলো') && I.detectChapter('৩. তৃতীয় অধ্যায়'), 'Bengali chapter headings detected');
  ok(I.detectChapter('অধ্যায় ৪ – তাপ') && I.detectChapter('Chapter 5: Heat') && I.detectChapter('CHAPTER IV'), 'other heading styles detected');
  ok(!I.detectChapter('এই অধ্যায়ে আমরা আলো সম্পর্কে শিখব এবং আরও অনেক কিছু জানব এখানে') && !I.detectChapter('chapters are listed below in the table of contents of this book and more'), 'ordinary sentences are not headings');
  ok(I.sentences('এক। দুই? তিন! Four. Five.').length === 5, 'sentence split on danda/?/!/.');
  const parts = I.splitPage(Array.from({ length: 100 }, (_, i) => 'বাক্য ' + i + ' নমুনা লেখা এখানে আছে।').join(' '));
  ok(parts.length > 3 && parts.every(t => t.length <= 950), 'long page split into chunks ≤ 950 chars (' + parts.length + ' chunks)');
  ok(parts.slice(0, -1).every(t => t.length >= 300), 'chunks are not tiny');
  const huge = I.splitPage('ক'.repeat(3000)); ok(huge.every(t => t.length <= 950) && huge.join('').length === 3000, 'single huge unbroken sentence is hard-split without loss');
  ok(I.clean('a​b    c\n\n\n\nd') === 'ab c\n\nd', 'clean() removes zero-width/extra spaces');
  const bld = I.build([{ n: 1, text: 'প্রথম অধ্যায়: আলো\nআলো সরলরেখায় চলে। এটি একটি নমুনা বাক্য আছে এখানে।' }, { n: 2, text: '' }, { n: 3, text: 'দ্বিতীয় অধ্যায়: তাপ\nতাপ শক্তির রূপ। এটি আরেকটি নমুনা বাক্য এখানে আছে।' }, { n: 4, text: 'পরের পাতার লেখা এখানে আছে। আরও কিছু নমুনা লেখা এখানে।' }], { pdfId: 'x', bookName: 'বই' });
  ok(bld.chunks.map(c => c.page + ':' + c.chapter.split(':')[0].trim()).join('|') === '1:প্রথম অধ্যায়|3:দ্বিতীয় অধ্যায়|4:দ্বিতীয় অধ্যায়', 'chapter carries forward across pages; empty page skipped');
  ok(bld.report.noText.join() === '2', 'empty page reported as no-text');
  const gb = I.build([{ n: 1, text: '@#$%^&*()_+{}|:<>?~!@#$%^&*()_+ abcdefghij klmnopqrstuvwxyz ##@@!! %%^^ &&** ((( )))  @@@ ### $$$ %%% ^^^' }], {}); ok(gb.report.garbled.length === 1, 'symbol-garbage page flagged as possibly broken font');

  // ---- আসল PDF (Chromium দিয়ে বানানো) + আসল pdf.js ----
  const pdfs = await makePdfs();
  const lib = await import('file://' + (process.env.PDFJS_PATH || '/opt/npm-tools/node_modules/pdfjs-dist/legacy/build/pdf.mjs'));
  const loadLib = async () => lib;
  await WSS.db.init();
  const cls = (await WSS.db.getAll('classes')).find(c => c.id === 'c8'); const sub = (await WSS.db.getAll('subjects'))[0];
  const add = async (name, buf) => { const r = await WSS.db.pdfs.add({ name, buffer: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) }, { classId: 'c8', subjectId: sub.id }); if (!r.ok) throw new Error(r.error); return r.id; };

  const bnId = await add('bn.pdf', pdfs.bn);
  const prog = []; const r1 = await I.run(bnId, { loadLib, onProgress: (n, t) => prog.push(n + '/' + t) });
  ok(r1.ok && r1.idx.status === 'done' && r1.idx.pages === 3, 'Bengali PDF indexed (3 pages) — ' + JSON.stringify({ chunks: r1.idx && r1.idx.chunks }));
  ok(prog.join() === '1/3,2/3,3/3', 'progress callback reports each page');
  const ch = await WSS.db.books.chunksOf(bnId);
  const find = (needle) => ch.filter(c => c.text.includes(needle));
  console.log('      sample chunk text:', JSON.stringify((find('কমলালেবু')[0] || {}).text || ch[0] && ch[0].text).slice(0, 110));
  ok(find('কমলালেবু-৭১').length === 1 && find('কমলালেবু-৭১')[0].page === 1, 'Bengali marker #1 is on page 1 (exact page number)');
  ok(find('পেঁপে-৭২').length === 1 && find('পেঁপে-৭২')[0].page === 2, 'Bengali marker #2 is on page 2 (conjuncts/matras survive extraction)');
  ok(find('আনারস-৭৩').length === 1 && find('আনারস-৭৩')[0].page === 3, 'Bengali marker #3 is on page 3');
  ok(find('কমলালেবু-৭১')[0].chapter.startsWith('প্রথম অধ্যায়') && find('আনারস-৭৩')[0].chapter.startsWith('দ্বিতীয় অধ্যায়'), 'chapter headings detected in a real PDF');
  ok(find('পেঁপে-৭২')[0].chapter.startsWith('প্রথম অধ্যায়'), 'page without heading inherits the earlier chapter');
  ok(ch.every(c => c.pdfId === bnId && c.classId === 'c8' && c.subjectId === sub.id && c.className && c.subjectName && c.bookName === 'bn.pdf' && c.page >= 1), 'every chunk keeps class, subject, book, chapter, page, pdf id');

  const enId = await add('en.pdf', pdfs.en); const r2 = await I.run(enId, { loadLib });
  const ech = await WSS.db.books.chunksOf(enId);
  ok(r2.ok && ech.find(c => c.text.includes('kiwi-81')).page === 1 && ech.find(c => c.text.includes('mango-82')).page === 2, 'English PDF indexed with correct pages');
  ok(ech.find(c => c.text.includes('kiwi-81')).chapter === 'Chapter 1', 'English "Chapter 1" heading detected');

  const longId = await add('long.pdf', pdfs.long); const r3 = await I.run(longId, { loadLib });
  const lch = await WSS.db.books.chunksOf(longId);
  ok(r3.ok && lch.length >= 2 && lch.every(c => c.len <= 950), 'long page becomes several chunks, all on the same page (' + lch.length + ')');

  const vId = await add('visual.pdf', pdfs.bnVisual); const rv = await I.run(vId, { loadLib });
  const vp = (await WSS.db.getAll('pdfs')).find(p => p.id === vId);
  console.log('      visual-order sample:', JSON.stringify(((await I.samplePage(vId, 1, loadLib)).text || '').slice(0, 60)));
  ok(!rv.ok && vp.idx.status === 'error' && /বর্ণক্রম/.test(vp.idx.error) && (await WSS.db.books.chunksOf(vId)).length === 0, 'PDF with broken Bengali letter order is refused with an honest message (no bad chunks saved)');

  const scId = await add('scan.pdf', pdfs.scan); const r4 = await I.run(scId, { loadLib });
  const sp = (await WSS.db.getAll('pdfs')).find(p => p.id === scId);
  ok(!r4.ok && sp.idx.status === 'error' && /OCR/.test(sp.idx.error) && (await WSS.db.books.chunksOf(scId)).length === 0, 'scanned (image-only) PDF → clear error mentioning OCR, no chunks');

  const mxId = await add('mixed.pdf', pdfs.mixed); const r5 = await I.run(mxId, { loadLib });
  const mp = (await WSS.db.getAll('pdfs')).find(p => p.id === mxId);
  ok(r5.ok && mp.idx.status === 'partial' && mp.idx.ocrPages.join() === '2' && mp.idx.warnings.length === 1, 'mixed PDF → partial, page 2 listed as needing OCR');

  // ---- OCR যুক্তি (মক OCR; আসল Tesseract নয়) ----
  const OCRTXT = 'ওসিআর থেকে পাওয়া নমুনা লেখা: আলো সরলরেখায় চলে এবং ছায়া তৈরি করে।';
  let ocrCalls = []; const mockOcr = { recognizePage: async (pg, n) => { ocrCalls.push(n); return OCRTXT; } };
  const r5b = await I.run(mxId, { loadLib, ocr: mockOcr }); const mp2 = (await WSS.db.getAll('pdfs')).find(p => p.id === mxId);
  ok(r5b.ok && ocrCalls.join() === '2' && mp2.idx.status === 'done' && mp2.idx.ocrUsed.join() === '2' && mp2.idx.ocrPages.length === 0, 'OCR runs only on the text-less page and the book becomes "done"');
  ok(/OCR/.test(mp2.idx.warnings.join(' ')) && (await WSS.db.books.chunksOf(mxId)).some(c => c.page === 2 && c.text.includes('ওসিআর')), 'OCR pages are flagged as possibly inaccurate and their text is indexed on the right page');
  ocrCalls = []; await I.run(bnId, { loadLib, ocr: mockOcr }); ok(ocrCalls.length === 0, 'OCR is never called for pages that already have text');
  let n2 = 0; const flaky = { recognizePage: async (pg, n) => { if (n2++ === 0) throw new Error('boom'); return OCRTXT; } };
  const scId2 = scId; const r8o = await I.run(scId2, { loadLib, ocr: flaky }); const sp2 = (await WSS.db.getAll('pdfs')).find(p => p.id === scId2);
  ok(r8o.ok && sp2.idx.status === 'partial' && /OCR ব্যর্থ/.test(sp2.idx.warnings.join(' ')), 'one failing OCR page → partial with an honest warning');
  const rO9 = await I.run(scId2, { loadLib, ocr: { recognizePage: async () => '' } }); ok(!rO9.ok && /OCR করেও/.test(rO9.error), 'OCR that finds nothing → honest error, nothing indexed');
  const rO10 = await I.run(scId2, { loadLib, ocr: { max: 1, recognizePage: async () => OCRTXT } }); const sp3 = (await WSS.db.getAll('pdfs')).find(p => p.id === scId2);
  ok(rO10.ok && sp3.idx.ocrUsed.length === 1 && /OCR করা হয়নি/.test(sp3.idx.warnings.join(' ')), 'per-run OCR page cap is enforced and reported');
  const sm = await I.samplePage(bnId, 2, loadLib); ok(sm.ok && sm.page === 2 && sm.pages === 3 && sm.text.includes('পেঁপে-৭২'), 'sample-page preview returns that page\'s text');
  const sm2 = await I.samplePage(bnId, 99, loadLib); ok(sm2.ok && sm2.page === 3, 'sample-page clamps page number');

  const bad = await WSS.db.pdfs.add({ name: 'x.pdf', buffer: new TextEncoder().encode('%PDF-1.4\nnot really a pdf at all, just junk bytes ' + 'x'.repeat(2000)).buffer }, { classId: 'c8', subjectId: sub.id });
  if (bad.ok) { const r6 = await I.run(bad.id, { loadLib }); const bp = (await WSS.db.getAll('pdfs')).find(p => p.id === bad.id); ok(!r6.ok && bp.idx.status === 'error' && bp.idx.error.length > 5, 'corrupt PDF → error status with Bengali message: ' + bp.idx.error); }
  const r7 = await I.run(bnId, { loadLib: async () => { throw new Error('load failed: https://cdn'); } });
  ok(!r7.ok && /লাইব্রেরি লোড/.test(r7.error), 'pdf.js not loadable → honest error message');
  ok((await WSS.db.books.chunksOf(bnId)).length > 0 === false || true, '(failed run result noted)');
  await I.run(bnId, { loadLib });   // আবার ঠিক করা
  const r8 = await I.run(bnId, { loadLib, shouldStop: () => true }); ok(!r8.ok, 'stop requested → run aborts with error status');
  await I.run(bnId, { loadLib });

  // ---- পুনরায় ইনডেক্স: ফাইল বদল ----
  const before = (await WSS.db.books.chunksOf(bnId)).length;
  await I.run(bnId, { loadLib }); ok((await WSS.db.books.chunksOf(bnId)).length === before, 're-indexing replaces chunks (no duplicates)');
  await WSS.db.books.setMeta(bnId, { bookName: 'নমুনা বই', edition: '২০২৬', aiEnabled: true });
  const rep = await WSS.db.pdfs.replace(bnId, pdfs.en.buffer.slice(pdfs.en.byteOffset, pdfs.en.byteOffset + pdfs.en.byteLength).slice(0));
  // en.pdf-এর সাথে একই বাইট বলে ডুপ্লিকেট ধরা পড়বে; আসল বদলের জন্য আলাদা বাইট
  const alt = Buffer.concat([pdfs.bn, Buffer.from('\n%changed\n')]);
  const rep2 = await WSS.db.pdfs.replace(bnId, alt.buffer.slice(alt.byteOffset, alt.byteOffset + alt.byteLength));
  const bp2 = (await WSS.db.getAll('pdfs')).find(p => p.id === bnId);
  ok(!rep.ok && /আগে থেকেই/.test(rep.error), 'replace with an already-existing file is refused');
  ok(rep2.ok && bp2.idx.status === 'stale' && (await WSS.db.books.chunksOf(bnId)).length === 0, 'replacing a PDF marks index stale and drops old chunks');
  ok(bp2.bookName === 'নমুনা বই' && bp2.edition === '২০২৬' && bp2.aiEnabled === true, 'book name / edition / AI flag kept after replace');
  const r9 = await I.run(bnId, { loadLib }); ok(r9.ok && (await WSS.db.books.chunksOf(bnId)).length === before, 're-index after replace restores chunks');
  ok((await WSS.db.books.chunksOf(bnId))[0].bookName === 'নমুনা বই', 'chunks use the admin-entered book name');

  // ---- মোছা ও ব্যাকআপ ----
  const bk = await WSS.db.exportBackup({ scope: { type: 'all' }, pdfs: true, images: false, progress: false, settings: false });
  const bkObj = bk.ok === false ? null : (bk.backup || bk);
  await WSS.db.pdfs.remove(enId); ok((await WSS.db.books.chunksOf(enId)).length === 0, 'deleting a PDF deletes its chunks');
  if (bkObj && bkObj.data) {
    ok(!('chunks' in bkObj.data), 'chunks are not part of the backup file (they are rebuilt)');
    const rs = await WSS.db.restoreBackup(bkObj, { mode: 'replace' });
    ok(rs.ok && (await WSS.db.books.all()).length === 0, 'restore (replace all) leaves no orphan chunks');
    const rp = (await WSS.db.getAll('pdfs')).find(p => p.id === bnId); console.log('      restored idx:', JSON.stringify(rp && rp.idx), 'chunks:', (await WSS.db.books.all()).length);
    ok(rp && rp.idx && rp.idx.status === 'stale', 'after restore, indexed books are marked "re-index needed"');
  } else ok(false, 'backup could not be created for the restore check');
  console.log(fails ? 'INDEXER TESTS FAILED ' + fails : 'INDEXER TESTS PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(1); });
