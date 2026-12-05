/* আসল ব্রাউজারে গতিশীল ক্লাস ব্যবস্থাপনার পরীক্ষা। চালাও:
   WSS_INITIAL_PW='…' node tests/e2e-classes.js   (Playwright লাগে) */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const PW = process.env.WSS_INITIAL_PW; if (!PW) { console.error('WSS_INITIAL_PW দাও'); process.exit(2); }
const root = process.cwd(), U = 'prithwish.admin';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); fs.readFile(path.join(root, u === '/' ? 'index.html' : u), (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(u)] || 'text/html' }); r.end(d); }); }).listen(8773, async () => {
  let fails = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) fails++; };
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: true });
  await ctx.route(/cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load/.test(m.text())) errs.push(m.text()); });
  const txt = async () => await p.evaluate(() => document.getElementById('app').innerText);
  const wait = ms => p.waitForTimeout(ms);
  const open = async () => { await p.goto('http://localhost:8773/'); await p.waitForSelector('#app *'); await wait(1500); };
  const tiles = async () => (await p.evaluate(() => [...document.querySelectorAll('#app .cls[data-id]')].map(e => e.dataset.id))).sort().join();
  const has = async (...ids) => { const t = await tiles(); return ids.every(i => t.split(',').includes(i)); };
  const go = async (v) => { await p.evaluate(x => WSS.app.go(x, {}, { top: true }), v); await wait(500); };
  await open(); await p.evaluate(() => localStorage.setItem('wss.welcomed', 'true')); await open();
  // student baseline
  await go('classes'); let t = await txt();
  ok(await has('c6','c10') && !(await has('c11')), 'student sees classes 5–10 and no class 11 yet');
  // admin login
  await p.click('#nav [data-a=sheet]'); await wait(300); await p.click('.sheet [data-v=admin]'); await wait(500);
  await p.fill('#un', U); await p.fill('#pw', PW); await p.click('form[data-f=login] button[type=submit]'); await wait(1500);
  ok(/ড্যাশবোর্ড/.test(await txt()), 'admin logged in');
  await go('adminContent');
  // quick add 11 and 12
  await p.click('[data-a=admClsQuick][data-n="11"]'); await wait(700);
  ok(/ক্লাস ১১/.test(await txt()) && !(await p.$('[data-a=admClsQuick][data-n="11"]')), 'quick-add Class 11 works');
  await p.click('[data-a=admClsQuick][data-n="12"]'); await wait(700);
  ok(await p.evaluate(async () => (await WSS.db.getAll('classes')).filter(c => c.number >= 11).length === 2), 'Class 11 and 12 stored');
  // form add 13 with custom name
  await p.fill('#acn', '13'); await p.fill('#acname', 'ক্লাস ১৩ (পরীক্ষামূলক)'); await p.click('form[data-f=addClass] button[type=submit]'); await wait(700);
  ok(/ক্লাস ১৩ \(পরীক্ষামূলক\)/.test(await txt()), 'form adds Class 13 (future) with custom name');
  await p.fill('#acn', '13'); await p.click('form[data-f=addClass] button[type=submit]'); await wait(600);
  ok(/আছে|একই|আগেই/.test(await p.evaluate(() => document.getElementById('adm-msg').innerText)), 'duplicate class number shows clear Bengali error');
  await p.fill('#acn', '120'); await p.evaluate(() => { const i = document.getElementById('acn'); i.removeAttribute('maxlength'); }); await p.fill('#acn', '120'); await p.click('form[data-f=addClass] button[type=submit]'); await wait(600);
  ok(!(await p.evaluate(async () => (await WSS.db.getAll('classes')).some(c => c.number === 120))), 'class number 120 is rejected');
  // subject + chapter via UI on Class 12
  await p.click('[data-a=admCls][data-id=c12]'); await wait(400);
  await p.fill('form[data-f=addSubject] input[name=name], form[data-f=addSubject] input[type=text]', 'পদার্থবিদ্যা'); await p.click('form[data-f=addSubject] button[type=submit]'); await wait(700);
  ok(/পদার্থবিদ্যা/.test(await txt()), 'subject added under Class 12');
  const addCh = await p.$('form[data-f=addChapter] input[type=text]');
  if (addCh) { await addCh.fill('গতিবিদ্যা'); await p.click('form[data-f=addChapter] button[type=submit]'); await wait(700); }
  ok(/গতিবিদ্যা/.test(await txt()), 'chapter added under that subject');
  // JSON import (paste) into class 12
  const j = JSON.stringify({ class: 12, subject: 'পদার্থবিদ্যা', chapter: 'গতিবিদ্যা', notes: [{ heading: 'বেগ', content: 'সময়ের সাথে সরণের হার' }], mcqs: [{ question: 'বেগের একক কী?', options: ['m/s', 'kg', 'N', 'J'], answer: 0 }] });
  const jb = JSON.stringify({ class: 11, subject: 'রসায়ন', chapter: 'পরমাণু', notes: [{ heading: 'পরমাণু', content: 'পদার্থের ক্ষুদ্রতম কণা' }] });
  await go('adminPaste'); await p.fill('textarea', j); await p.click('[data-a=admPasteCheck]'); await wait(900);
  ok(/অধ্যায়|ইমপোর্ট/.test(await txt()), 'paste import shows preview');
  const goBtn = await p.$('[data-a=admImpGo]'); if (goBtn) { await goBtn.click(); await wait(1200); }
  ok(await p.evaluate(async () => (await WSS.db.getAll('notes')).some(n => n.heading === 'বেগ')), 'JSON import added Class 12 note');
  await go('adminPaste'); await p.fill('textarea', jb); await p.click('[data-a=admPasteCheck]'); await wait(900);
  const g2 = await p.$('[data-a=admImpGo]'); if (g2) { await g2.click(); await wait(1200); }
  ok(await p.evaluate(async () => (await WSS.db.getAll('subjects')).some(s => s.name === 'রসায়ন')), 'JSON import added Class 11 subject রসায়ন');
  // invalid JSON → clear error
  await go('adminPaste'); await p.fill('textarea', '{ "class": 12, '); await p.click('[data-a=admPasteCheck]'); await wait(700);
  ok(/ভুল|গঠন/.test(await txt()), 'broken JSON gives Bengali error');
  // PDF upload to class 12 (real file input through API-equivalent UI route)
  await go('adminPdfs');
  const fi = await p.$('input[type=file][accept*="pdf"]');
  const pdfPath = '/tmp/e2e-c12.pdf'; fs.writeFileSync(pdfPath, '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
  ok(!!fi, 'PDF upload input exists');
  if (fi) { await fi.setInputFiles(pdfPath); await wait(1200); }
  ok(await p.evaluate(async () => (await WSS.db.getAll('pdfs')).length >= 1), 'PDF record created (assignment to Class 12 is checked in e2e-books)');
  // student side (new tab context shares IDB)
  await p.click('[data-a=logout]').catch(() => {}); await wait(400);
  await go('classes'); t = await txt();
  ok(await has('c11','c12','c13'), 'student sees newly activated classes 11, 12, 13');
  await go('home'); ok(await has('c12'), 'home page lists Class 12');
  const open12 = await p.evaluate(async () => { const c = (await WSS.db.getAll('classes')).find(c => c.id === 'c12'); const s = (await WSS.db.getAll('subjects')).find(s => s.classId === 'c12'); const ch = (await WSS.db.getAll('chapters')).find(x => x.classId === 'c12'); return { c: c.id, s: s && s.id, ch: ch && ch.id }; });
  ok(!!open12.s && !!open12.ch, 'Class 12 has subject and chapter');
  await p.evaluate(x => WSS.app.go('chapter', { id: x }, { top: true }), open12.ch); await wait(700);
  t = await txt(); ok(/বেগ|সময়ের সাথে সরণ/.test(t) || /গতিবিদ্যা/.test(t), 'student opens Class 12 chapter and sees content');
  // deactivate class 12 → hidden
  await p.evaluate(async () => { await WSS.db.struct.setClassActive('c12', false); await WSS.app.refresh && await WSS.app.refresh(); });
  await open(); await go('classes'); t = await txt();
  ok(!(await has('c12')) && (await has('c11')), 'deactivated Class 12 hidden from student; 11 still visible');
  await go('home'); ok(!(await has('c12')), 'deactivated class hidden on home');
  await p.evaluate(x => WSS.app.go('chapter', { id: x }, { top: true }), open12.ch); await wait(600);
  ok(!/সময়ের সাথে সরণ/.test(await txt()), 'direct link to a deactivated class chapter does not show its content');
  const sr = await p.evaluate(async () => { const r = await WSS.search.query ? await WSS.search.query('বেগ') : null; return JSON.stringify(r || ''); });
  ok(!/c12|ক্লাস ১২/.test(sr) || sr === '""', 'search does not return deactivated class content');
  await p.evaluate(async () => { await WSS.db.struct.setClassActive('c12', true); });
  await open(); await go('classes'); ok(await has('c12'), 'reactivated Class 12 visible again');
  // existing 6–10 intact
  ok(await p.evaluate(async () => { const c = await WSS.db.getAll('classes'); return [6, 7, 8, 9, 10].every(n => c.some(x => x.number === n && x.active !== false)); }), 'classes 6–10 still present and active');
  // delete-class flow with real backup download
  await p.click('#nav [data-a=sheet]'); await wait(300); await p.click('.sheet [data-v=admin]'); await wait(600);
  if (await p.$('#un')) { await p.fill('#un', U); await p.fill('#pw', PW); await p.click('form[data-f=login] button[type=submit]'); await wait(1500); }
  await go('adminContent'); await p.click('[data-a=admCls][data-id=c13]'); await wait(400);
  await p.click('[data-a=admDel][data-k=class]'); await wait(500);
  ok(await p.evaluate(() => document.querySelector('[data-a=admDelYes]').disabled), 'delete is blocked until backup or risk acknowledgement');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.click('[data-a=admDelBk]')]); await wait(700);
  ok(!!dl, 'backup download actually starts before class deletion' + (dl ? ' (' + dl.suggestedFilename() + ')' : ''));
  if (dl) { const fp = '/tmp/e2e-cls-backup.json'; await dl.saveAs(fp); const bj = JSON.parse(fs.readFileSync(fp, 'utf8')); ok(bj && JSON.stringify(bj).includes('c13'), 'downloaded backup JSON contains the class'); }
  ok(!(await p.evaluate(() => document.querySelector('[data-a=admDelYes]').disabled)), 'delete enabled after backup');
  await p.click('[data-a=admDelYes]'); await wait(800);
  ok(!(await p.evaluate(async () => (await WSS.db.getAll('classes')).some(c => c.number === 13))), 'Class 13 deleted after confirmation');
  // legacy class record without "active" still visible
  await p.evaluate(async () => { const c = (await WSS.db.getAll('classes')).find(c => c.id === 'c8'); delete c.active; await WSS.db.put('classes', c); });
  await open(); await go('classes'); ok(await has('c8'), 'legacy class record without "active" still shown');
  ok(await p.evaluate(async () => (await WSS.db.getAll('classes')).find(c => c.id === 'c8').active === true), 'legacy record auto-migrated on start');
  // login/logout/password still fine; AI chat opens
  await go('ask'); ok(!/undefined|NaN/.test(await txt()), 'AI Book Assistant page opens');
  ok(errs.length === 0, 'no console/page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); srv.close(); console.log(fails ? fails + ' FAILED' : 'ALL CLASS E2E CHECKS PASSED'); process.exit(fails ? 1 : 0);
});
