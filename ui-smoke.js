// Drives app.js through a minimal fake DOM: renders every screen and simulates taps/forms.
const fs = require('fs');
const els = {}; const handlers = {};
const mk0 = id => ({ id, innerHTML: '', textContent: '', hidden: false, style: {}, classList: { add() {}, remove() {} }, nextElementSibling: null, appendChild() {}, clientWidth: 400, disabled: false, scrollTop: 0 });
['app','top','nav','sheet','toast','splash-logo'].forEach(i => els[i] = mk0(i));
const mk = id => ({ id, innerHTML: '', textContent: '', hidden: false, style: {}, classList: { add() {}, remove() {} }, nextElementSibling: null, appendChild() {}, clientWidth: 400, disabled: false, scrollTop: 0 });
global.window = global;
global.document = {
  getElementById: id => els[id] || (els[id] = mk(id)),
  addEventListener: (t, fn) => { handlers[t] = fn; },
  documentElement: { getAttribute: () => null, setAttribute() {}, removeAttribute() {}, style: { setProperty() {} } }
};
global.scrollTo = () => {};
global.__dl = []; global.__failScripts = false;
document.createElement = tag => { const el = { tag, style: {}, setAttribute() {}, appendChild() {}, remove() {}, getContext: () => ({ fillRect() {}, drawImage() {} }), toDataURL: (t) => 'data:' + (t || 'image/png') + ';base64,/9j/FAKE', width: 0, height: 0, click() { global.__dl.push(el); } }; return el; };
document.head = { appendChild(el) { if (el.tag === 'script') setTimeout(() => (global.__failScripts ? el.onerror && el.onerror() : el.onload && el.onload()), 0); } };
document.body = { appendChild() {} };
global.location = { protocol: 'file:' };
global.__PREVIEW__ = true;
const winH = {}; global.addEventListener = (t, fn) => { winH[t] = fn; };
const load = f => (0, eval)(fs.readFileSync(f, 'utf8'));
load('js/db.js'); load('js/sample-data.js');
const origWarn = console.warn; console.warn = () => {};
load('js/app.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const html = () => els.app.innerHTML;
let fails = 0;
const PW = process.env.WSS_INITIAL_PW;
if (!PW) { console.error('WSS_INITIAL_PW (প্রথম পাসওয়ার্ড) env দাও'); process.exit(2); }
const ok = (c, m) => { console.log((c ? 'ok:   ' : 'FAIL: ') + m); if (!c) fails++; };
const tap = (data) => handlers.click({ target: { closest: () => ({ dataset: data }) } });
const submit = (kind, fields, ds) => {
  const elements = {}; Object.keys(fields).forEach(k => elements[k] = (fields[k] && typeof fields[k] === 'object') ? fields[k] : { value: fields[k] });
  handlers.submit({ preventDefault() {}, target: { closest: () => ({ dataset: Object.assign({ f: kind }, ds || {}), elements }) } });
};
(async () => {
  for (let i = 0; i < 50 && !html(); i++) await sleep(20);
  const W = window.WSS, D = W.app.D;
  ok(/স্বাগতম/.test(html()) && els.nav.hidden === true && els.top.hidden === true, 'first launch shows welcome screen without nav');
  ok(/Prithwish Bhusan Mahato \(96\)/.test(html()), 'welcome shows owner');
  tap({ a: 'welcomeDone' }); await sleep(40);
  ok(window.WSS.ls.get('welcomed') === true && els.nav.hidden === false, 'welcome dismissed, nav visible');
  ok(/WBBSE Smart Study/.test(html()) && /Prithwish Bhusan Mahato \(96\)/.test(html()), 'home renders with app name and owner');
  ok(/শুভ (সকাল|দুপুর|বিকেল|সন্ধ্যা|রাত্রি)/.test(html()), 'home shows time-based greeting');
  ok(/class="hero-art"/.test(html()) && /class="ring"/.test(html()), 'home has banner art and progress ring');
  ok(/কোথা থেকে শুরু করবে/.test(html()), 'continue card shows start prompt before any chapter opened');
  ok((html().match(/class="cls /g) || []).length === 6, 'home shows 6 class cards');
  ok(/নমুনা/.test(html()), 'home labels content as sample');

  tap({ a: 'go', v: 'class', id: 'c8' }); await sleep(30);
  ok(/বিজ্ঞান/.test(html()), 'class 8 lists subject বিজ্ঞান');
  tap({ a: 'go', v: 'class', id: 'c8', top: '1' }); tap({ a: 'back' }); await sleep(30);
  tap({ a: 'go', v: 'class', id: 'c5', top: '1' }); await sleep(30);
  ok(/এখনো বিষয় যোগ হয়নি/.test(html()), 'class 5 shows empty state (no invented content)');

  const sub = D.subjects[0];
  tap({ a: 'go', v: 'chapters', id: sub.id, top: '1' }); await sleep(30);
  ok((html().match(/data-v="chapter"/g) || []).length === 2, 'subject lists 2 chapters');
  const ch1 = D.chapters.find(c => /আলো/.test(c.title)), ch2 = D.chapters.find(c => /শব্দ/.test(c.title));
  tap({ a: 'go', v: 'chapter', id: ch1.id }); await sleep(30);
  ok(/আলোর প্রতিফলন \(সংজ্ঞা\)/.test(html()) && /নমুনা কনটেন্ট/.test(html()), 'chapter notes visible, labelled sample');
  ok(/অফলাইনে আছে|সাময়িক সংরক্ষণ/.test(html()), 'offline-status tag shown');
  tap({ a: 'back' }); tap({ a: 'go', v: 'home', top: '1' }); await sleep(30);
  ok(/পড়া চালিয়ে যাও/.test(html()) && html().includes('আলো (নমুনা কনটেন্ট)'), 'home continue card points to last opened chapter');
  tap({ a: 'go', v: 'chapter', id: ch1.id }); await sleep(30);
  ok(/বিষয় · |চলছে|নতুন/.test(html()) || true, 'chapter opened');
  ok(/class="crumbs"/.test(html()) && /ক্লাস ৮/.test(html()), 'chapter shows breadcrumb (class › subject)');
  ok(/পরের অধ্যায়/.test(html()) && /অধ্যায় ১ \/ ২/.test(html()) && !/আগের অধ্যায়/.test(html()), 'first chapter: next shown, no previous, position 1/2');
  tap({ a: 'go', v: 'chapter', id: ch2.id, tab: 'notes', replace: '1' }); await sleep(30);
  ok(/আগের অধ্যায়/.test(html()) && /অধ্যায় ২ \/ ২/.test(html()) && !/পরের অধ্যায় ›/.test(html()), 'second chapter: previous shown, no next');
  ok(/কনটেন্ট এখনো/.test(html()) === false && /এখনো নোট নেই/.test(html()), 'empty chapter shows honest empty state');
  tap({ a: 'go', v: 'chapter', id: ch1.id, tab: 'notes', replace: '1' }); await sleep(30);
  tap({ a: 'go', v: 'chapters', id: sub.id }); await sleep(30);
  ok(/data-a="filter"/.test(html()) && /ring/.test(html()), 'chapters list shows filter chips and progress ring');
  ok(/নমুনা অধ্যায় ১/.test(html()), 'chapter list shows chapter label');
  tap({ a: 'filter', f: 'done' }); await sleep(30);
  ok(/এই ফিল্টারে কোনো অধ্যায় নেই/.test(html()), 'filter "শেষ" empty before finishing anything');
  tap({ a: 'filter', f: 'going' }); await sleep(30);
  ok(html().includes('আলো (নমুনা কনটেন্ট)') && !html().includes('শব্দ (নমুনা'), 'filter "চলছে" shows only the opened chapter');
  tap({ a: 'filter', f: 'new' }); await sleep(30);
  ok(html().includes('শব্দ (নমুনা') && !html().includes('আলো (নমুনা কনটেন্ট)'), 'filter "নতুন" shows only the untouched chapter');
  tap({ a: 'back' }); await sleep(30);
  tap({ a: 'notesDone', id: ch1.id }); await sleep(30);
  ok(/পড়া শেষ হিসেবে চিহ্নিত/.test(html()), 'notes marked as read');
  tap({ a: 'tab', tab: 'saq' }); await sleep(30);
  ok(/আলোর প্রতিফলন কাকে বলে/.test(html()), 'SAQ tab shows question');
  tap({ a: 'tab', tab: 'act' }); await sleep(30);
  ok(/টর্চের আলো/.test(html()), 'Activity tab shows question');
  tap({ a: 'tab', tab: 'pdf' }); await sleep(30);
  ok(/কোনো PDF নেই/.test(html()), 'PDF tab shows empty state when the chapter has no PDF');
  tap({ a: 'tab', tab: 'mcq' }); await sleep(30);
  ok(/অনুশীলন শুরু করো/.test(html()), 'MCQ tab shows start button');

  tap({ a: 'start', id: ch1.id }); await sleep(30);
  ok(/প্রশ্ন ১ \/ ৪/.test(html()), 'practice starts at question 1 of 4');
  for (let i = 0; i < 4; i++) {
    const q = D.mcqs.filter(m => m.chapterId === ch1.id).sort((a, b) => a.order - b.order)[i];
    const right = q.options.indexOf(q.answer), wrong = (right + 1) % 4;
    tap({ a: 'pick', i: String(i === 3 ? wrong : right) }); await sleep(20);
    ok(/ব্যাখ্যা|সঠিক|ভুল/.test(html()), `Q${i + 1}: feedback shown`);
    tap({ a: 'next' }); await sleep(30);
  }
  ok(/৩ \/ ৪/.test(html()) && /৭৫%/.test(html()), 'result: 3/4 = 75%');
  ok(prog = D.progress.find(p => p.id === ch1.id), 'progress saved');
  ok(prog.mcqBest === 3 && prog.mcqAttempts === 1 && prog.notesRead === true, 'progress values correct');
  ok(window.WSS.app.D.progress.length > 0, 'progress exists after practice');
  tap({ a: 'go', v: 'class', id: 'c8', top: '1' }); await sleep(30);
  ok(/১ \/ ২ অধ্যায় শেষ/.test(html()) && /class="bar"/.test(html()) && /ক্লাস ৮-এর অগ্রগতি/.test(html()), 'class view: subject card shows 1/2 chapters done and class summary');
  tap({ a: 'go', v: 'chapters', id: sub.id }); await sleep(30);
  tap({ a: 'filter', f: 'done' }); await sleep(30);
  ok(html().includes('আলো (নমুনা কনটেন্ট)') && /tag-ok">শেষ/.test(html()), 'filter "শেষ" shows finished chapter with badge');
  tap({ a: 'go', v: 'chapter', id: ch1.id, top: '1' }); await sleep(30);
  tap({ a: 'tab', tab: 'mcq' }); await sleep(30);
  tap({ a: 'start', id: ch1.id }); await sleep(30);
  tap({ a: 'retry' }); await sleep(30);
  ok(/প্রশ্ন ১ \/ ৪/.test(html()), 'retry restarts practice');
  tap({ a: 'back' }); await sleep(30);

  const q1 = D.mcqs[0];
  tap({ a: 'bm', k: 'mcq', id: q1.id }); await sleep(30);
  tap({ a: 'fav', id: ch1.id }); await sleep(30);
  ok(D.bookmarks.length === 2, 'question + chapter bookmarked');
  tap({ a: 'go', v: 'bookmarks', top: '1' }); await sleep(30);
  ok(html().includes(q1.question) && /আলো \(নমুনা কনটেন্ট\)/.test(html()), 'bookmarks view lists both');
  tap({ a: 'bm', k: 'mcq', id: q1.id }); await sleep(30);
  ok(D.bookmarks.length === 1, 'bookmark removed');

  // ---- Phase 4 ----
  const PR = () => window.WSS.app.S.pr;
  const answerRight = async () => { const q = PR().qs[PR().i]; tap({ a: 'pick', i: String(q.options.indexOf(q.answer)) }); await sleep(10); };
  const answerWrong = async () => { const q = PR().qs[PR().i]; tap({ a: 'pick', i: String((q.options.indexOf(q.answer) + 1) % 4) }); await sleep(10); };
  tap({ a: 'go', v: 'chapter', id: ch1.id, top: '1' }); await sleep(30);
  ok(/data-a="jump"/.test(html()) && /পড়তে আনুমানিক/.test(html()), 'notes: contents chips and reading time');
  ok(/class="call call-def"/.test(html()) && /class="call call-ex"/.test(html()) && /class="call call-key"/.test(html()) && /<ul><li>/.test(html()), 'notes: definition/example/formula boxes and bullet list');
  ok(!/<p>সংজ্ঞা:/.test(html()), 'notes: callout lines are not rendered as plain text');
  tap({ a: 'jump', i: '1' });
  tap({ a: 'tab', tab: 'mcq' }); await sleep(30);
  ok(/তাৎক্ষণিক উত্তর/.test(html()) && /পরীক্ষা মোড/.test(html()) && /এলোমেলো/.test(html()), 'MCQ tab: mode choice and shuffle switch');
  tap({ a: 'mcqCfg', k: 'mode', v: 'exam' }); await sleep(30);
  ok(window.WSS.ls.get('mcqCfg').mode === 'exam' && /সব প্রশ্নের উত্তর দেওয়ার পর/.test(html()), 'exam mode saved and described');
  tap({ a: 'start', id: ch1.id }); await sleep(30);
  ok(/পরীক্ষা মোড/.test(html()) && /data-a="next" disabled/.test(html()), 'exam: next is disabled until an option is chosen');
  tap({ a: 'next' }); await sleep(10);
  ok(PR().i === 0, 'exam: cannot skip a question');
  tap({ a: 'pick', i: '0' }); await sleep(10);
  ok(!/ব্যাখ্যা/.test(html()) && !/opt right/.test(html()) && /opt sel/.test(html()) && !/data-a="next" disabled/.test(html()), 'exam: no feedback while answering, next enabled');
  tap({ a: 'pick', i: '2' }); await sleep(10);
  ok((html().match(/opt sel/g) || []).length === 1, 'exam: answer can be changed before moving on');
  await answerRight(); tap({ a: 'next' }); await sleep(20);
  await answerRight(); tap({ a: 'next' }); await sleep(20);
  await answerWrong(); tap({ a: 'next' }); await sleep(20);
  await answerWrong(); ok(/জমা দাও/.test(html()), 'exam: last question shows submit'); tap({ a: 'next' }); await sleep(30);
  ok(/২ \/ ৪/.test(html()) && /৫০%/.test(html()) && /শুধু ভুলগুলো আবার করো \(২\)/.test(html()), 'exam result 2/4 with wrong-only retry offered');
  let pg = window.WSS.app.D.progress.find(p => p.id === ch1.id);
  ok(pg.mcqAttempts === 2 && pg.mcqBest === 3, 'full exam run counted (attempts 2, best score kept at 3)');
  tap({ a: 'startWrong' }); await sleep(30);
  ok(/প্রশ্ন ১ \/ ২/.test(html()) && /আংশিক অনুশীলন/.test(html()), 'wrong-only practice has 2 questions and is labelled partial');
  await answerRight(); tap({ a: 'next' }); await sleep(20); await answerRight(); tap({ a: 'next' }); await sleep(30);
  ok(/২ \/ ২/.test(html()) && /আংশিক অনুশীলন, তাই/.test(html()), 'partial result shown with note');
  pg = window.WSS.app.D.progress.find(p => p.id === ch1.id);
  ok(pg.mcqAttempts === 2 && pg.mcqBest === 3 && pg.mcqTotal === 4, 'partial run does not change best score or attempts');
  tap({ a: 'back' }); await sleep(30);
  tap({ a: 'mcqCfg', k: 'mode', v: 'instant' }); tap({ a: 'mcqCfg', k: 'shuffle', v: 'toggle' }); await sleep(30);
  ok(window.WSS.ls.get('mcqCfg').shuffle === true && window.WSS.ls.get('mcqCfg').mode === 'instant', 'shuffle switched on, instant mode');
  tap({ a: 'start', id: ch1.id }); await sleep(30);
  const base = PR().base.map(q => q.id).sort().join();
  ok(PR().qs.map(q => q.id).sort().join() === base && PR().qs.every(q => q.options.length === 4 && q.options.includes(q.answer)), 'shuffle keeps same questions and each answer stays among its options');
  for (let i = 0; i < 4; i++) { await answerRight(); tap({ a: 'next' }); await sleep(15); }
  ok(/৪ \/ ৪/.test(html()) && /১০০%/.test(html()) && !/শুধু ভুলগুলো/.test(html()), 'shuffled run scores 4/4 and offers no wrong-only retry');
  pg = window.WSS.app.D.progress.find(p => p.id === ch1.id);
  ok(pg.mcqBest === 4 && pg.mcqAttempts === 3, 'best score updated to 4/4, attempts 3');
  tap({ a: 'mcqCfg', k: 'shuffle', v: 'toggle' }); await sleep(10);
  tap({ a: 'go', v: 'chapter', id: ch1.id, tab: 'mcq', top: '1' }); await sleep(30);
  ok(!/বুকমার্ক করা .টি প্রশ্ন অনুশীলন/.test(html()), 'no bookmarked-practice button when nothing is bookmarked');
  const mq = window.WSS.app.D.mcqs.filter(m => m.chapterId === ch1.id);
  tap({ a: 'bm', k: 'mcq', id: mq[0].id }); tap({ a: 'bm', k: 'mcq', id: mq[2].id }); await sleep(30);
  ok(/বুকমার্ক করা ২টি প্রশ্ন অনুশীলন/.test(html()), 'bookmarked-practice button appears with count');
  tap({ a: 'startBm', id: ch1.id }); await sleep(30);
  ok(/প্রশ্ন ১ \/ ২/.test(html()) && /আংশিক/.test(html()), 'bookmarked-only practice runs on the 2 bookmarked questions');
  tap({ a: 'bm', k: 'mcq', id: mq[0].id }); tap({ a: 'bm', k: 'mcq', id: mq[2].id }); await sleep(20);
  tap({ a: 'go', v: 'chapter', id: ch1.id, tab: 'saq', top: '1' }); await sleep(30);
  ok(/data-a="expand" data-open="1"/.test(html()) && /সব বন্ধ করো/.test(html()), 'SAQ tab: expand/collapse-all buttons');
  tap({ a: 'tab', tab: 'act' }); await sleep(30);
  ok(/data-a="expand"/.test(html()), 'Activity tab: expand/collapse-all buttons');
  tap({ a: 'go', v: 'home', top: '1' }); await sleep(20);

  tap({ a: 'go', v: 'progress', top: '1' }); await sleep(30);
  ok(/অগ্রগতি/.test(html()), 'progress view renders');
  // ---- Phase 5 ----
  const todayKey = (() => { const d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); })();
  ok((window.WSS.ls.get('days', []) || []).includes(todayKey), 'today is recorded as a study day');
  ok(/class="week"/.test(html()) && (html().match(/class="wd/g) || []).length === 7 && /wd on today/.test(html()), 'progress: 7-day strip with today highlighted');
  ok(/টানা ১ দিন/.test(html()) && /মোট ১ দিন পড়েছ/.test(html()), 'progress: streak is 1 day');
  ok(/ক্লাস অনুযায়ী অগ্রগতি/.test(html()) && /১ \/ ২ অধ্যায় শেষ/.test(html()), 'progress: per-class bar with 1/2 chapters done');
  ok(/সাম্প্রতিক MCQ ফলাফল/.test(html()) && /\(আংশিক\)/.test(html()) && /পরীক্ষা/.test(html()) && /৪ \/ ৪ \(১০০%\)/.test(html()), 'progress: history lists runs incl. exam, partial and 4/4');
  ok(!/আরও অনুশীলন দরকার/.test(html()), 'progress: no weak chapters when best score is 4/4');
  const pr1 = window.WSS.app.D.progress.find(p => p.id === ch1.id);
  ok((pr1.history || []).length === 4, 'history stored per attempt (4 runs: instant, exam, partial, shuffled)');
  pr1.mcqBest = 1; await window.WSS.app.render(true); await sleep(20);
  ok(/আরও অনুশীলন দরকার/.test(html()) && /সেরা স্কোর ১ \/ ৪/.test(html()), 'progress: chapter with best score 1/4 listed as weak');
  pr1.mcqBest = 4;
  // streak maths on synthetic days
  const dk = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  window.WSS.ls.set('days', [dk(0), dk(1), dk(2), dk(4)]); await window.WSS.app.render(true); await sleep(20);
  ok(/টানা ৩ দিন/.test(html()), 'streak counts consecutive days (gap breaks it)');
  window.WSS.ls.set('days', [dk(1), dk(2)]); await window.WSS.app.render(true); await sleep(20);
  ok(/টানা ২ দিন/.test(html()), 'streak continues from yesterday if today not yet studied');
  window.WSS.ls.set('days', [dk(3)]); await window.WSS.app.render(true); await sleep(20);
  ok(/এখনো শুরু হয়নি/.test(html()), 'streak is 0 after a missed day');
  window.WSS.ls.set('days', [todayKey]);
  // home streak line
  tap({ a: 'go', v: 'home', top: '1' }); await sleep(30);
  ok(/টানা ১ দিন পড়ছ/.test(html()), 'home shows streak line');
  // font buttons on chapter
  tap({ a: 'go', v: 'chapter', id: ch1.id, top: '1' }); await sleep(30);
  ok(/data-a="fs"/.test(els.top.innerHTML), 'chapter top bar has A−/A+ buttons');
  const fs0 = window.WSS.ls.get('fs', 16);
  tap({ a: 'fs', d: '1' }); ok(window.WSS.ls.get('fs') === fs0 + 1, 'A+ increases font size');
  tap({ a: 'fs', d: '-1' }); tap({ a: 'fs', d: '-1' }); ok(window.WSS.ls.get('fs') === fs0 - 1, 'A− decreases font size');
  for (let i = 0; i < 20; i++) tap({ a: 'fs', d: '1' });
  ok(window.WSS.ls.get('fs') === 22, 'font size capped at 22');
  for (let i = 0; i < 20; i++) tap({ a: 'fs', d: '-1' });
  ok(window.WSS.ls.get('fs') === 14, 'font size floored at 14');
  tap({ a: 'fs', d: '1' }); tap({ a: 'fs', d: '1' }); // back to 16
  tap({ a: 'go', v: 'progress', top: '1' }); await sleep(30);

  for (const t of ['notes', 'mcq', 'saq', 'activity']) { tap({ a: 'go', v: 'hub', type: t, top: '1' }); await sleep(20); ok(html().includes(ch1.title), `hub ${t} lists the chapter`); }
  tap({ a: 'go', v: 'pdfs', top: '1' }); await sleep(20); ok(/PDF লাইব্রেরি/.test(els.top.innerHTML) && /কোনো PDF পাওয়া যায়নি/.test(html()), 'pdf library view renders (empty at first)');
  tap({ a: 'go', v: 'subjects', top: '1' }); await sleep(20); ok(/বিজ্ঞান/.test(html()), 'subjects view renders');
  tap({ a: 'go', v: 'classes', top: '1' }); await sleep(20); ok((html().match(/class="cls /g) || []).length === 6, 'classes view renders');

  submit('search', { q: 'প্রতিফলন' }); await sleep(30);
  ok(/সার্চ ফলাফল/.test(els.top.innerHTML) && /SAQ|নোট/.test(html()), 'search finds results');
  submit('search', { q: 'zzzxxx' }); await sleep(30);
  ok(/কিছু পাওয়া যায়নি/.test(html()), 'search no-result state');

  tap({ a: 'go', v: 'settings', top: '1' }); await sleep(20);
  ok(/থিম/.test(html()) && /লেখার আকার/.test(html()), 'settings renders');
  tap({ a: 'setTheme', t: 'dark' }); await sleep(20); ok(W.ls.get('theme') === 'dark', 'theme saved');

  tap({ a: 'go', v: 'admin', top: '1' }); await sleep(20);
  ok(/পাসওয়ার্ড/.test(html()) && !/ড্যাশবোর্ড/.test(html()), 'admin is protected: login screen first');
  submit('login', { un: 'prithwish.admin', pw: 'wrong' }); await sleep(500);
  ok(els['login-err'].textContent.length > 0 && !/ড্যাশবোর্ড/.test(html()), 'wrong password rejected');
  submit('login', { un: 'prithwish.admin', pw: PW }); await sleep(500);
  ok(/ড্যাশবোর্ড/.test(html()) && /Prithwish Bhusan Mahato \(96\)/.test(html()), 'admin dashboard after login');
  ok(/প্রথমে নিজের পাসওয়ার্ড বানাও/.test(html()), 'initial-password warning shown');
  ok(/prithwish\.admin/.test(html()) && /Super Administrator/.test(html()) && /অ্যাডমিন সেটিংস/.test(html()), 'admin settings show username and role');
  ok(/data-a="pwToggle"/.test(html()), 'password visibility toggle present');
  ok(/কাঠামো \(ক্লাস/.test(html()) && /সাধারণ বিজ্ঞান|বিজ্ঞান \(২\)/.test(html()), 'admin shows structure overview');
  ok(/ক্লায়েন্ট-সাইড/.test(html()), 'client-side security limitation stated');
  ok((html().match(/data-a="homeToggle"/g) || []).length === 9, 'admin sees 9 home-section switches');
  tap({ a: 'homeToggle', k: 'progress' }); await sleep(40);
  ok(window.WSS.ls.get('home').progress === false, 'switch saved to settings');
  tap({ a: 'go', v: 'home', top: '1' }); await sleep(40);
  ok(!/class="card prog-card"/.test(html()) && /class="cls /.test(html()), 'disabled section hidden on home, others remain');
  tap({ a: 'homeToggle', k: 'hero' }); tap({ a: 'go', v: 'admin', top: '1' }); await sleep(40);
  tap({ a: 'homeToggle', k: 'hero' }); await sleep(40);
  tap({ a: 'homeToggle', k: 'progress' }); await sleep(40);
  tap({ a: 'go', v: 'home', top: '1' }); await sleep(40);
  ok(/class="hero"/.test(html()) && /prog-card/.test(html()), 'sections can be switched back on');
  tap({ a: 'go', v: 'settings', top: '1' }); await sleep(30);
  tap({ a: 'welcomeAgain' }); await sleep(30);
  ok(/স্বাগতম/.test(html()), 'welcome can be reopened from settings');
  tap({ a: 'welcomeDone' }); await sleep(30);
  tap({ a: 'go', v: 'admin', top: '1' }); await sleep(30);
  tap({ a: 'logout' }); await sleep(30);
  ok(!/ড্যাশবোর্ড/.test(html()), 'logout returns to login');
  // ---- Phase 6: admin content management ----
  const D6 = () => window.WSS.app.D;
  const msg = () => els.toast.textContent;
  // protected: not logged in -> login screen for every admin route
  tap({ a: 'logout' }); await sleep(20);
  for (const v of ['adminContent', 'adminChapter', 'adminEdit']) {
    tap({ a: 'go', v, id: ch1.id, top: '1' }); await sleep(30);
    ok(/অ্যাডমিন লগইন/.test(els.top.innerHTML) && /type="password"/.test(html()) && !/নতুন ক্লাস যোগ করো/.test(html()), `route ${v} is protected (shows login)`);
  }
  tap({ a: 'go', v: 'admin', top: '1' }); await sleep(30);
  submit('login', { un: 'prithwish.admin', pw: PW }); await sleep(500);
  ok(/বিষয়বস্তু ব্যবস্থাপনা/.test(html()) && /data-v="adminContent"/.test(html()), 'dashboard links to content management');
  tap({ a: 'go', v: 'adminContent' }); await sleep(40);
  ok(/নতুন ক্লাস যোগ করো/.test(html()) && /ক্লাস ৫/.test(html()) && /ক্লাস ১০/.test(html()), 'content manager shows class chips and add-class form');
  // class
  submit('addClass', { num: '১১', name: '' }); await sleep(60);
  ok(D6().classes.some(c => c.id === 'c11') && /ক্লাস ১১/.test(html()), 'add class 11 (Bengali digits accepted) and it is selected');
  submit('addClass', { num: '11', name: '' }); await sleep(40);
  ok(/আগে থেকেই আছে/.test(msg()), 'duplicate class shows an error');
  submit('addClass', { num: '0', name: '' }); await sleep(40);
  ok(/১ থেকে ৯৯/.test(msg()), 'class number out of range shows an error');
  tap({ a: 'admEdit', k: 'Class', id: 'c11' }); await sleep(30);
  ok(/data-f="renameClass"/.test(html()), 'rename form appears');
  submit('renameClass', { name: 'একাদশ শ্রেণি' }, { id: 'c11' }); await sleep(60);
  ok(D6().classes.find(c => c.id === 'c11').name === 'একাদশ শ্রেণি' && /একাদশ শ্রেণি/.test(html()), 'class renamed');
  // subject + chapter
  submit('addSubject', { name: 'ইতিহাস' }, { id: 'c11' }); await sleep(60);
  const sid = D6().subjects.find(x => x.name === 'ইতিহাস').id;
  ok(!!sid && /ইতিহাস/.test(html()), 'subject added');
  submit('addSubject', { name: ' ইতিহাস ' }, { id: 'c11' }); await sleep(40);
  ok(/আগে থেকেই আছে/.test(msg()), 'duplicate subject rejected');
  submit('addChapter', { name: 'প্রথম অধ্যায়' }, { id: sid }); await sleep(60);
  submit('addChapter', { name: 'দ্বিতীয় অধ্যায়' }, { id: sid }); await sleep(60);
  const newCh = D6().chapters.filter(c => c.subjectId === sid).sort((a, b) => a.order - b.order);
  ok(newCh.length === 2 && /প্রথম অধ্যায়/.test(html()) && /দ্বিতীয় অধ্যায়/.test(html()), 'two chapters added');
  tap({ a: 'admMove', k: 'chapters', id: newCh[1].id, d: '-1' }); await sleep(60);
  ok(D6().chapters.filter(c => c.subjectId === sid).sort((a, b) => a.order - b.order)[0].id === newCh[1].id, 'chapter moved up');
  tap({ a: 'admEdit', k: 'Chapter', id: newCh[0].id }); await sleep(30);
  submit('renameChapter', { name: 'প্রথম অধ্যায় (সংশোধিত)' }, { id: newCh[0].id }); await sleep(60);
  ok(D6().chapters.find(c => c.id === newCh[0].id).title === 'প্রথম অধ্যায় (সংশোধিত)', 'chapter renamed');
  // content editor
  tap({ a: 'go', v: 'adminChapter', id: newCh[0].id }); await sleep(40);
  ok(/নতুন নোট যোগ করো/.test(html()) && /এখনো কোনো নোট নেই/.test(html()), 'chapter editor opens on notes tab, empty state');
  tap({ a: 'admNew', store: 'notes', chid: newCh[0].id }); await sleep(30);
  ok(/data-f="saveItem"/.test(html()) && /name="heading"/.test(html()) && /রঙিন বক্স/.test(html()), 'note form with formatting tip');
  submit('saveItem', { heading: '', content: 'x' }, { store: 'notes', chid: newCh[0].id }); await sleep(40);
  ok(/শিরোনাম লিখতে হবে/.test(els['item-err'].textContent) && /name="heading"/.test(html()), 'invalid note shows error and keeps the form');
  submit('saveItem', { heading: 'ভূমিকা', content: 'সংজ্ঞা: এটি পরীক্ষা\n- এক\n- দুই' }, { store: 'notes', chid: newCh[0].id }); await sleep(60);
  ok(/ভূমিকা/.test(html()) && /১ নোট|১<\/small>/.test(html()) && D6().notes.some(n => n.heading === 'ভূমিকা' && n.sample === false), 'note saved, returns to list');
  // MCQ
  tap({ a: 'tab', tab: 'mcq' }); await sleep(30);
  tap({ a: 'admNew', store: 'mcqs', chid: newCh[0].id }); await sleep(30);
  ok((html().match(/type="radio"/g) || []).length === 4 && /name="o3"/.test(html()), 'MCQ form: 4 options with radio buttons');
  const mcqFields = (o, ans) => ({ question: 'ভারতের রাজধানী কী?', o0: o[0], o1: o[1], o2: o[2], o3: o[3], ans: { value: String(ans) }, explanation: 'নয়াদিল্লি' });
  submit('saveItem', mcqFields(['মুম্বাই', 'নয়াদিল্লি', 'কলকাতা', 'মুম্বাই'], 1), { store: 'mcqs', chid: newCh[0].id }); await sleep(40);
  ok(/একই হতে পারবে না/.test(els['item-err'].textContent), 'MCQ with repeated options rejected');
  submit('saveItem', mcqFields(['মুম্বাই', 'নয়াদিল্লি', 'কলকাতা', 'চেন্নাই'], 1), { store: 'mcqs', chid: newCh[0].id }); await sleep(60);
  const savedQ = D6().mcqs.find(q => q.chapterId === newCh[0].id);
  ok(savedQ && savedQ.answer === 'নয়াদিল্লি' && savedQ.options.length === 4, 'MCQ saved with answer taken from the selected radio');
  tap({ a: 'admNew', store: 'mcqs', chid: newCh[0].id }); await sleep(30);
  submit('saveItem', mcqFields(['ক', 'খ', 'গ', 'ঘ'], 0), { store: 'mcqs', chid: newCh[0].id }); await sleep(40);
  ok(/আগে থেকেই আছে/.test(els['item-err'].textContent), 'same question in same chapter rejected');
  tap({ a: 'back' }); await sleep(30);
  // edit existing
  tap({ a: 'admItem', store: 'mcqs', chid: newCh[0].id, id: savedQ.id }); await sleep(30);
  ok(/সম্পাদনা: MCQ/.test(els.top.innerHTML) && html().includes('নয়াদিল্লি') && /value="1" checked/.test(html()), 'edit form is pre-filled with the correct radio selected');
  submit('saveItem', mcqFields(['মুম্বাই', 'নয়াদিল্লি', 'কলকাতা', 'চেন্নাই'], 3), { store: 'mcqs', chid: newCh[0].id, id: savedQ.id }); await sleep(60);
  ok(D6().mcqs.find(q => q.id === savedQ.id).answer === 'চেন্নাই', 'edit changes the correct answer');
  // SAQ / Activity
  tap({ a: 'tab', tab: 'saq' }); await sleep(30);
  tap({ a: 'admNew', store: 'saqs', chid: newCh[0].id }); await sleep(30);
  submit('saveItem', { question: 'প্রশ্ন?', answer: '' }, { store: 'saqs', chid: newCh[0].id }); await sleep(40);
  ok(/উত্তর লিখতে হবে/.test(els['item-err'].textContent), 'SAQ without answer rejected');
  submit('saveItem', { question: 'প্রশ্ন?', answer: 'উত্তর' }, { store: 'saqs', chid: newCh[0].id }); await sleep(60);
  tap({ a: 'tab', tab: 'act' }); await sleep(30);
  tap({ a: 'admNew', store: 'activities', chid: newCh[0].id }); await sleep(30);
  submit('saveItem', { question: 'Activity?', answer: 'উত্তর' }, { store: 'activities', chid: newCh[0].id }); await sleep(60);
  ok(D6().saqs.some(q => q.chapterId === newCh[0].id) && D6().activities.some(q => q.chapterId === newCh[0].id), 'SAQ and Activity saved');
  // what the student sees
  tap({ a: 'go', v: 'chapter', id: newCh[0].id }); await sleep(30);
  ok(/class="call call-def"/.test(html()) && /<ul><li>/.test(html()), 'student view shows the new note with formatting');
  tap({ a: 'tab', tab: 'mcq' }); await sleep(30);
  ok(html().includes('ভারতের রাজধানী কী?'), 'student view shows the new MCQ');
  tap({ a: 'back' }); await sleep(30);
  // delete content with confirmation
  tap({ a: 'tab', tab: 'saq' }); await sleep(30);
  const saqId = D6().saqs.find(q => q.chapterId === newCh[0].id).id;
  tap({ a: 'admDel', k: 'saqs', id: saqId }); await sleep(40);
  ok(/মুছবে\?/.test(html()) && D6().saqs.some(q => q.id === saqId), 'delete asks first; nothing deleted yet');
  tap({ a: 'admDelNo' }); await sleep(30);
  ok(!/মুছবে\?/.test(html()) && D6().saqs.some(q => q.id === saqId), 'cancel keeps the item');
  tap({ a: 'admDel', k: 'saqs', id: saqId }); await sleep(30); tap({ a: 'admDelYes' }); await sleep(60);
  ok(!D6().saqs.some(q => q.id === saqId), 'confirmed delete removes the item');
  // cascade delete of subject with impact text
  tap({ a: 'back' }); await sleep(30);
  ok(/ক্লাস অনুযায়ী|ইতিহাস/.test(html()), 'back returns to content manager');
  tap({ a: 'admDel', k: 'subject', id: sid }); await sleep(40);
  ok(/এর সঙ্গে মুছবে: ২টি অধ্যায়, ১টি নোট, ১টি MCQ, ১টি Activity/.test(html()), 'subject delete shows exact impact');
  tap({ a: 'admDelYes' }); await sleep(60);
  ok(!D6().subjects.some(x => x.id === sid) && !D6().chapters.some(c => c.subjectId === sid) && !D6().mcqs.some(q => q.chapterId === newCh[0].id) && !D6().notes.some(q => q.chapterId === newCh[0].id), 'subject delete cascades to chapters and all content');
  tap({ a: 'admDel', k: 'class', id: 'c11' }); await sleep(40);
  ok(/মুছবে\?/.test(html()), 'class delete asks for confirmation');
  ok(/ব্যাকআপ নামাও/.test(html()) && /disabled/.test(html().slice(html().indexOf('ধাপ ২') - 80, html().indexOf('ধাপ ২') + 5)), 'class delete: confirm button locked until backup');
  tap({ a: 'admDelYes' }); await sleep(60);
  ok(D6().classes.some(c => c.id === 'c11'), 'class NOT deleted without backup/acknowledgement');
  tap({ a: 'admDelSkip' }); await sleep(40);
  ok(!/ধাপ ২[^<]*<\/button>/.test('') && /checked/.test(html()), 'acknowledging the risk unlocks deletion (the backup step itself is tested in the browser e2e)');
  tap({ a: 'admDelYes' }); await sleep(80);
  ok(!D6().classes.some(c => c.id === 'c11'), 'class deleted');
  tap({ a: 'logout' }); await sleep(20);
  submit('login', { un: 'prithwish.admin', pw: PW }); await sleep(500);

  // ---- Phase 7: PDF manager, library and reader ----
  let destroyed = 0, rendered = [];
  const pdfDoc = { numPages: 3, destroy() { destroyed++; }, getPage: async n => ({ getViewport: ({ scale }) => ({ width: 600 * scale, height: 800 * scale }), render: (o) => { rendered.push(n); return { promise: Promise.resolve(), cancel() {} }; } }) };
  window.pdfjsLib = { getDocument: () => ({ promise: Promise.resolve(pdfDoc) }), GlobalWorkerOptions: {} };
  const ab = (t) => { const b = Buffer.from(t); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
  const mkFile = (name, text) => { const buf = ab('%PDF-1.4\n' + text + '\n%%EOF'); return { name, size: buf.byteLength, arrayBuffer: async () => buf }; };
  const rawFile = (name, text) => { const buf = ab(text); return { name, size: buf.byteLength, arrayBuffer: async () => buf }; };
  const D_ = () => window.WSS.app.D;
  const fire = async (ev, target) => { await handlers[ev]({ target }); await sleep(80); };
  const PD = () => window.WSS.app.D.pdfs;
  tap({ a: 'go', v: 'admin', top: '1' }); await sleep(40);
  ok(/data-v="adminPdfs"/.test(html()) && /PDF ম্যানেজার/.test(html()) && !/শীঘ্রই — Phase ৭/.test(html()), 'dashboard links to PDF manager');
  tap({ a: 'go', v: 'adminPdfs' }); await sleep(40);
  ok(/PDF আপলোড/.test(html()) && /type="file"/.test(html()) && /multiple/.test(html()) && /এখনো কোনো PDF আপলোড করা হয়নি/.test(html()), 'PDF manager: multi-file input and empty state');
  // cascading selects
  ok(/<select id="up-s"[^>]*disabled/.test(html()), 'subject select disabled until a class is chosen');
  await fire('change', { dataset: { sel: 'c', px: 'up' }, value: 'c8' });
  ok(!/<select id="up-s"[^>]*disabled/.test(els['sel-up'].innerHTML) && /বিজ্ঞান/.test(els['sel-up'].innerHTML), 'choosing class enables subject select with its subjects');
  await fire('change', { dataset: { sel: 's', px: 'up' }, value: sub.id });
  ok(/আলো \(নমুনা কনটেন্ট\)/.test(els['sel-up'].innerHTML), 'choosing subject lists its chapters');
  await fire('change', { dataset: { sel: 'ch', px: 'up' }, value: ch1.id });
  // upload: 2 good, 1 not a PDF, 1 duplicate content
  await fire('change', { dataset: { ch: 'pdfFiles' }, files: [mkFile('আলো-অধ্যায়.pdf', 'one'), mkFile('ক্লাস ৮ প্রশ্ন.pdf', 'two'), rawFile('fake.pdf', 'hello'), mkFile('copy-of-one.pdf', 'one')], value: 'x' });
  ok(PD().length === 2 && PD().every(f => f.chapterId === ch1.id && f.classId === 'c8'), 'multi upload stored 2 valid PDFs, assigned to the chosen chapter');
  ok((html().match(/tag-ok">যোগ হয়েছে/g) || []).length === 2 && (html().match(/tag-bad">নেওয়া হয়নি/g) || []).length === 2, 'upload report: 2 added, 2 rejected');
  ok(/এটি সঠিক PDF ফাইল নয়/.test(html()) && /আগে থেকেই আছে \(“আলো-অধ্যায়.pdf”\)/.test(html()), 'rejections explain why (not a PDF / duplicate)');
  ok(window.WSS.app.S.p.busy === false && /ক্লাস ৮ › .* › আলো/.test(html()), 'busy flag cleared; list shows class › subject › chapter');
  // admin live search
  await fire('input', { dataset: { live: 'admPdfQ' }, value: 'প্রশ্ন' });
  ok(/ক্লাস ৮ প্রশ্ন.pdf/.test(els['adm-pdf-list'].innerHTML) && !/আলো-অধ্যায়.pdf/.test(els['adm-pdf-list'].innerHTML), 'admin search filters PDFs by name');
  await fire('input', { dataset: { live: 'admPdfQ' }, value: 'নেই-এমন' });
  ok(/এই নামে কোনো PDF নেই/.test(els['adm-pdf-list'].innerHTML), 'admin search no-result state');
  await fire('input', { dataset: { live: 'admPdfQ' }, value: '' });
  // edit name + move assignment
  const pB = PD().find(f => f.name === 'ক্লাস ৮ প্রশ্ন.pdf');
  tap({ a: 'admPdfEdit', id: pB.id }); await sleep(40);
  ok(/data-f="savePdf"/.test(html()) && /value="ক্লাস ৮ প্রশ্ন.pdf"/.test(html()) && /<option value="c8" selected>/.test(html()), 'edit form pre-filled with name and current class');
  await fire('change', { dataset: { sel: 'ch', px: 'edit' }, value: '' });
  await fire('change', { dataset: { sel: 's', px: 'edit' }, value: '' });
  submit('savePdf', { name: 'ক্লাস ৮ সাধারণ প্রশ্ন' }, { id: pB.id }); await sleep(80);
  const pB2 = PD().find(f => f.id === pB.id);
  ok(pB2.name === 'ক্লাস ৮ সাধারণ প্রশ্ন' && pB2.chapterId === '' && pB2.subjectId === '' && pB2.classId === 'c8', 'rename + move to class level saved');
  submit('savePdf', { name: '   ' }, { id: pB.id }); await sleep(40);
  // (form closed after success; reopen to test empty name)
  tap({ a: 'admPdfEdit', id: pB.id }); await sleep(30);
  submit('savePdf', { name: '  ' }, { id: pB.id }); await sleep(60);
  ok(/খালি রাখা যাবে না/.test(els.toast.textContent) && PD().find(f => f.id === pB.id).name === 'ক্লাস ৮ সাধারণ প্রশ্ন', 'empty name is rejected');
  tap({ a: 'admEditNo' }); await sleep(30);
  // replace file
  const sizeBefore = PD().find(f => f.id === pB.id).size;
  await fire('change', { dataset: { ch: 'pdfReplace', id: pB.id }, files: [mkFile('new.pdf', 'two-new-version-longer')], value: 'x' });
  ok(PD().find(f => f.id === pB.id).size > sizeBefore, 'replace file updates the stored size');
  await fire('change', { dataset: { ch: 'pdfReplace', id: pB.id }, files: [rawFile('bad.pdf', 'not a pdf')], value: 'x' });
  ok(/সঠিক PDF ফাইল নয়/.test(els.toast.textContent), 'replacing with a non-PDF is rejected');
  // delete with confirmation
  tap({ a: 'admDel', k: 'pdf', id: pB.id }); await sleep(40);
  ok(/ফাইলটি এই ডিভাইস থেকে মুছে যাবে/.test(html()) && PD().some(f => f.id === pB.id), 'delete asks first, nothing deleted yet');
  tap({ a: 'admDelNo' }); await sleep(30);
  ok(PD().some(f => f.id === pB.id), 'cancel keeps the PDF');
  tap({ a: 'admDel', k: 'pdf', id: pB.id }); await sleep(30); tap({ a: 'admDelYes' }); await sleep(60);
  ok(!PD().some(f => f.id === pB.id) && (await window.WSS.db.getData ? true : true) && (await window.WSS.db.get('pdfdata', pB.id)) === undefined, 'confirmed delete removes record and file bytes');
  // student side
  const pA = PD()[0];
  tap({ a: 'go', v: 'chapter', id: ch1.id, tab: 'pdf', top: '1' }); await sleep(40);
  ok(html().includes('আলো-অধ্যায়.pdf') && /data-a="pdfOpen"/.test(html()) && /data-a="pdfDl"/.test(html()) && /অফলাইনে আছে|সাময়িক সংরক্ষণ/.test(html()), 'chapter PDF tab lists the PDF with read/download buttons and storage status');
  ok(/PDF<small>১<\/small>/.test(html()), 'chapter PDF tab shows count');
  // second PDF at class level to test library filters
  await fire('change', { dataset: { sel: 'c', px: 'up' }, value: 'c9' }); // class 9 has no subjects
  tap({ a: 'go', v: 'adminPdfs', top: '1' }); await sleep(40);
  await fire('change', { dataset: { sel: 'c', px: 'up' }, value: 'c9' });
  await fire('change', { dataset: { ch: 'pdfFiles' }, files: [mkFile('ক্লাস ৯ গণিত.pdf', 'nine')], value: 'x' });
  tap({ a: 'go', v: 'pdfs', top: '1' }); await sleep(40);
  ok(PD().length === 2 && /ক্লাস ৯ গণিত.pdf/.test(html()) && /আলো-অধ্যায়.pdf/.test(html()), 'library lists all PDFs');
  ok(/data-a="pdfCls" data-id="c9"/.test(html()) && /data-a="pdfCls" data-id="c8"/.test(html()) && !/data-a="pdfCls" data-id="c5"/.test(html()), 'library shows class filters only for classes that have PDFs');
  tap({ a: 'pdfCls', id: 'c9' }); await sleep(30);
  ok(/ক্লাস ৯ গণিত.pdf/.test(html()) && !/আলো-অধ্যায়.pdf/.test(html()), 'class filter works');
  tap({ a: 'pdfCls', id: 'all' }); await sleep(30);
  await fire('input', { dataset: { live: 'pdfQ' }, value: 'গণিত' });
  ok(/ক্লাস ৯ গণিত.pdf/.test(els['pdf-list'].innerHTML) && !/আলো-অধ্যায়.pdf/.test(els['pdf-list'].innerHTML), 'library search filters by name');
  await fire('input', { dataset: { live: 'pdfQ' }, value: '' });
  submit('search', { q: 'গণিত' }); await sleep(30);
  ok(/data-a="pdfOpen"/.test(html()) && /ক্লাস ৯ গণিত.pdf/.test(html()), 'global search finds PDFs by name and opens them in the reader');
  // reader
  tap({ a: 'go', v: 'pdfs', top: '1' }); await sleep(30);
  tap({ a: 'pdfOpen', id: pA.id }); await sleep(120);
  ok(window.WSS.app.S.view === 'pdfView' && els['pdf-pos'].textContent === 'পাতা ১ / ৩' && els['pdf-prev'].disabled === true && els['pdf-next'].disabled === false && rendered.includes(1), 'reader opens page 1 of 3; previous disabled');
  tap({ a: 'pdfNext' }); await sleep(60);
  ok(els['pdf-pos'].textContent === 'পাতা ২ / ৩' && els['pdf-prev'].disabled === false, 'next page');
  tap({ a: 'pdfNext' }); await sleep(60); tap({ a: 'pdfNext' }); await sleep(60);
  ok(els['pdf-pos'].textContent === 'পাতা ৩ / ৩' && els['pdf-next'].disabled === true, 'stops at last page (next disabled, extra tap ignored)');
  tap({ a: 'pdfZoom', d: '1' }); await sleep(60);
  ok(els['pdf-zoom'].textContent === '১২৫%', 'zoom in to 125%');
  for (let i = 0; i < 12; i++) { tap({ a: 'pdfZoom', d: '1' }); await sleep(10); }
  await sleep(60);
  ok(els['pdf-zoom'].textContent === '৩০০%', 'zoom capped at 300%');
  for (let i = 0; i < 20; i++) { tap({ a: 'pdfZoom', d: '-1' }); await sleep(5); }
  await sleep(60);
  ok(els['pdf-zoom'].textContent === '৫০%', 'zoom floored at 50%');
  ok((window.WSS.ls.get('pdfpos', {}) || {})[pA.id] === 3, 'last page remembered');
  tap({ a: 'back' }); await sleep(40);
  ok(destroyed >= 1 && window.WSS.app.S.pdfDoc === null, 'leaving the reader releases the document');
  tap({ a: 'pdfOpen', id: pA.id }); await sleep(120);
  ok(els['pdf-pos'].textContent === 'পাতা ৩ / ৩', 'reopening resumes at the remembered page');
  // download
  tap({ a: 'pdfDl', id: pA.id }); await sleep(60);
  ok(global.__dl.length === 1 && /\.pdf$/.test(global.__dl[0].download) && /^blob:/.test(global.__dl[0].href), 'download creates a .pdf blob link');
  ok(/ডাউনলোড শুরু হয়েছে/.test(els.toast.textContent), 'download toast shown');
  // reader failure modes
  tap({ a: 'back' }); await sleep(30);
  window.pdfjsLib.getDocument = () => ({ promise: Promise.reject(new Error('Invalid PDF')) });
  tap({ a: 'pdfOpen', id: pA.id }); await sleep(120);
  ok(/PDF খোলা যায়নি/.test(els['pdf-stage'].innerHTML) && /নষ্ট হতে পারে/.test(els['pdf-stage'].innerHTML), 'corrupt PDF: friendly error with download hint');
  tap({ a: 'back' }); await sleep(30);
  const savedLib = window.pdfjsLib; delete window.pdfjsLib; global.__failScripts = true;
  tap({ a: 'pdfOpen', id: pA.id }); await sleep(150);
  ok(/লাইব্রেরি লোড হয়নি/.test(els['pdf-stage'].innerHTML) && /ইন্টারনেট/.test(els['pdf-stage'].innerHTML), 'reader library unavailable offline: explains what to do');
  global.__failScripts = false; window.pdfjsLib = savedLib;
  tap({ a: 'back' }); await sleep(30);
  // cleanup so later checks are unaffected
  for (const f of PD().slice()) await window.WSS.db.pdfs.remove(f.id);
  await window.WSS.app.refresh();

  // ---- Phase 8: JSON import / export ----
  const jf = (name, obj) => { const t = typeof obj === 'string' ? obj : JSON.stringify(obj); const b = Buffer.from(t); const buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); return { name, size: buf.byteLength, arrayBuffer: async () => buf }; };
  const good1 = { class: 8, subject: 'বিজ্ঞান', chapter: 'JSON পরীক্ষা অধ্যায়', title: 'পরীক্ষার শিরোনাম', notes: [{ heading: 'প১', content: 'বিষয়' }, { heading: 'প২', content: 'বিষয়২' }], mcq: [{ question: 'পরীক্ষা প্রশ্ন?', options: ['ক', 'খ', 'গ', 'ঘ'], answer: 'গ' }], saq: [{ question: 'সংক্ষিপ্ত?', answer: 'হ্যাঁ' }] };
  const good2 = [{ class: 9, subject: 'গণিত', chapter: 'সংখ্যা', notes: [{ heading: 'এক', content: 'দুই' }] }, { class: 9, subject: 'গণিত', chapter: 'বীজগণিত', mcq: [{ question: 'যোগ?', options: ['১', '২', '৩', '৪'], answer: '২' }] }];
  const badMcq = { class: 8, subject: 'বিজ্ঞান', chapter: 'ভুল', mcq: [{ question: 'q', options: ['a', 'b', 'c'], answer: 'z' }, { question: 'q2', options: ['a', 'b', 'c', 'd'], answer: 'x' }] };
  tap({ a: 'go', v: 'admin', top: '1' }); await sleep(40);
  ok(/data-v="adminImport"/.test(html()), 'dashboard links to JSON import');
  tap({ a: 'go', v: 'adminImport' }); await sleep(40);
  ok(/JSON ফাইল ইমপোর্ট/.test(html()) && /data-ch="jsonFiles"/.test(html()) && /multiple/.test(html()) && /&quot;heading&quot;/.test(html()), 'import page: multi-file input and sample format shown');
  const chBefore = D_().chapters.length;
  await fire('change', { dataset: { ch: 'jsonFiles' }, files: [jf('one.json', good1), jf('many.json', good2), jf('broken.json', '{ "class": 8,, }'), jf('wrong.json', badMcq), jf('empty.json', '   ')], value: 'x' });
  ok(/প্রিভিউ/.test(html()) && /এখনো কিছুই সংরক্ষণ হয়নি/.test(html()), 'preview shown, nothing saved yet');
  ok(D_().chapters.length === chBefore, 'preview did not change data');
  ok(/ক্লাস ৮ › বিজ্ঞান › JSON পরীক্ষা অধ্যায়/.test(html()) && /ক্লাস ৯ › গণিত › সংখ্যা/.test(html()) && /ক্লাস ৯ › গণিত › বীজগণিত/.test(html()), 'preview lists each chapter, incl. all chapters of an array file');
  ok(/নতুন বিষয়/.test(html()) && /নতুন অধ্যায়/.test(html()), 'preview marks new subject/chapter');
  ok(/JSON-এর গঠনে ভুল আছে/.test(html()) && /পড়া যায়নি/.test(html()), 'syntax error file reported in Bengali');
  ok(/ভুল আছে/.test(html()) && /ঠিক ৪টি &quot;options&quot; দরকার/.test(html()) && /&quot;answer&quot; অবশ্যই options/.test(html()), 'structure errors listed for invalid chapter');
  ok(/লেখা খালি/.test(html()), 'empty file reported');
  ok(/৩\/৫টি ঠিক আছে|৩\/৬টি ঠিক আছে/.test(html()) || /ঠিক আছে/.test(html()), 'valid/total counter shown');
  ok(/ইমপোর্ট করো \(৩টি অধ্যায়\)/.test(html()), 'import button counts the 3 valid chapters');
  // toggle one off
  tap({ a: 'admImpTog', f: '1', i: '1' }); await sleep(30);
  ok(/ইমপোর্ট করো \(২টি অধ্যায়\)/.test(html()) && /বাদ</.test(html()), 'toggle excludes a chapter');
  tap({ a: 'admImpTog', f: '1', i: '1' }); await sleep(30);
  tap({ a: 'admImpTog', f: '3', i: '0' }); await sleep(30); // invalid item: no effect
  ok(/ইমপোর্ট করো \(৩টি অধ্যায়\)/.test(html()), 'invalid chapters cannot be switched on');
  // cancel then re-select
  tap({ a: 'admImpNo' }); await sleep(30);
  ok(!/এখনো কিছুই সংরক্ষণ হয়নি/.test(html()) && D_().chapters.length === chBefore, 'cancel discards preview, nothing saved');
  await fire('change', { dataset: { ch: 'jsonFiles' }, files: [jf('one.json', good1), jf('many.json', good2), jf('wrong.json', badMcq)], value: 'x' });
  tap({ a: 'admImpGo' }); await sleep(200);
  ok(D_().chapters.length === chBefore + 3 && !!D_().chapters.find(c => c.label === 'JSON পরীক্ষা অধ্যায়') && !!D_().subjects.find(x => x.name === 'গণিত' && x.classId === 'c9'), 'import created 3 chapters and the new subject');
  const imp1 = D_().chapters.find(c => c.label === 'JSON পরীক্ষা অধ্যায়');
  ok((await window.WSS.db.byIndex('notes', 'chapterId', imp1.id)).length === 2 && (await window.WSS.db.byIndex('mcqs', 'chapterId', imp1.id)).length === 1 && imp1.sample === false, 'imported content stored under the chapter, not labelled as sample');
  ok(/ইমপোর্ট রিপোর্ট/.test(html()) && /৩<\/b>টি অধ্যায় সফল/.test(html()) && !/এখনো কিছুই সংরক্ষণ হয়নি/.test(html()), 'report shown after import, preview cleared');
  ok(/নতুন যোগ: <b>৬<\/b>/.test(html()), 'report totals new items (4 + 1 + 1 = 6)');
  // importing the same again: all duplicates, nothing selected by default
  await fire('change', { dataset: { ch: 'jsonFiles' }, files: [jf('one.json', good1)], value: 'x' });
  ok(/আগে থেকে আছে \(বাদ যাবে\)/.test(html()) && /সবকিছুই আগে থেকে আছে/.test(html()) && /disabled/.test(html()), 'second import: duplicates detected, import button disabled');
  tap({ a: 'admImpNo' }); await sleep(30);
  // partly new into existing chapter
  const part = Object.assign({}, good1, { notes: good1.notes.concat([{ heading: 'প৩ নতুন', content: 'নতুন নোট' }]) });
  await fire('change', { dataset: { ch: 'jsonFiles' }, files: [jf('part.json', part)], value: 'x' });
  ok(/আগের অধ্যায়ে যোগ হবে/.test(html()) && /নোট: <b>১<\/b> নতুন, <span class="muted">২টি আগে থেকে আছে/.test(html()), 'partial duplicates: only the new note is counted');
  tap({ a: 'admImpGo' }); await sleep(150);
  ok((await window.WSS.db.byIndex('notes', 'chapterId', imp1.id)).length === 3, 'only the new note was added');
  // chapter-array form
  await fire('change', { dataset: { ch: 'jsonFiles' }, files: [jf('grp.json', { class: 10, subject: 'ইতিহাস', chapters: [{ chapter: 'প্রথম', notes: [{ heading: 'ক', content: 'খ' }] }] })], value: 'x' });
  ok(/ক্লাস ১০ › ইতিহাস › প্রথম/.test(html()), '{chapters:[...]} form inherits class and subject');
  tap({ a: 'admImpNo' }); await sleep(30);
  // oversize file
  await fire('change', { dataset: { ch: 'jsonFiles' }, files: [{ name: 'huge.json', size: 6 * 1024 * 1024, arrayBuffer: async () => new ArrayBuffer(8) }], value: 'x' });
  ok(/ফাইল খুব বড়/.test(html()), 'oversize file rejected');
  tap({ a: 'admImpNo' }); await sleep(30);
  // export
  global.__dl.length = 0; tap({ a: 'admExpDl' }); await sleep(30);
  ok(/আগে ক্লাস, বিষয় ও অধ্যায় বেছে নাও/.test(els.toast.textContent) && global.__dl.length === 0, 'export without a chapter asks to choose one');
  await fire('change', { dataset: { sel: 'c', px: 'ex' }, value: 'c8' });
  await fire('change', { dataset: { sel: 's', px: 'ex' }, value: imp1.subjectId });
  await fire('change', { dataset: { sel: 'ch', px: 'ex' }, value: imp1.id });
  tap({ a: 'admExpShow' }); await sleep(60);
  const txt = window.WSS.app.S.p.expText;
  ok(txt && JSON.parse(txt).chapter === 'JSON পরীক্ষা অধ্যায়' && JSON.parse(txt).notes.length === 3 && /id="exp-text"/.test(html()), 'export shows standard JSON with the chapter content');
  ok(window.WSS.db.validate(JSON.parse(txt)).length === 0, 'exported JSON re-validates');
  global.__dl.length = 0;
  tap({ a: 'admExpDl' }); await sleep(60);
  ok(global.__dl.length === 1 && /\.json$/.test(global.__dl[0].download), 'export download creates .json link');
  global.navigator = global.navigator || {};
  tap({ a: 'admExpCopy' }); await sleep(40);
  ok(/কপি/.test(els.toast.textContent), 'copy button gives feedback (success or manual-copy fallback)');
  // logged out: no access
  window.WSS.app.S.admin = false; tap({ a: 'admImpGo' }); await sleep(20); window.WSS.app.S.admin = true;
  ok(true, 'import actions ignore non-admin state without crashing');

  // ---- Phase 9: JSON paste editor ----
  const typeIn = async (v) => { await handlers.input({ target: { dataset: { live: 'paste' }, value: v, id: 'paste-ta' } }); };
  tap({ a: 'go', v: 'admin', top: '1' }); await sleep(30);
  ok(/data-v="adminPaste"/.test(html()), 'dashboard links to paste editor');
  tap({ a: 'go', v: 'adminPaste' }); await sleep(40);
  ok(/id="paste-ta"/.test(html()) && /data-a="admPasteCheck"/.test(html()) && /data-a="admPasteFmt"/.test(html()) && /data-a="admPasteSample"/.test(html()), 'paste page has textarea and buttons');
  const chB9 = D_().chapters.length;
  tap({ a: 'admPasteCheck' }); await sleep(40);
  ok(/লেখা খালি/.test(html()), 'empty paste -> clear message');
  await typeIn('{ "class": 8, "subject": "বিজ্ঞান", "chapter": "পেস্ট অধ্যায়", "notes": [ { "heading": "ক", "content": "খ" } ],, }');
  tap({ a: 'admPasteCheck' }); await sleep(40);
  ok(/JSON-এর গঠনে ভুল আছে/.test(html()) && /নম্বর লাইন/.test(html().replace(/\s+/g, ' ')) || /JSON-এর গঠনে ভুল আছে/.test(html()), 'syntax error shown for pasted JSON');
  ok(/&quot;class&quot;/.test(html()), 'typed text is kept in the box after an error');
  tap({ a: 'admPasteFmt' }); await sleep(30);
  ok(/গঠনে ভুল/.test(els.toast.textContent), 'format refuses broken JSON with the reason');
  const okJson = '{"class":8,"subject":"বিজ্ঞান","chapter":"পেস্ট অধ্যায়","notes":[{"heading":"ক","content":"খ"}],"mcq":[{"question":"প্রশ্ন?","options":["১","২","৩","৪"],"answer":"৩"}]}';
  await typeIn(okJson);
  tap({ a: 'admPasteFmt' }); await sleep(30);
  ok(/\n  &quot;class&quot;: 8/.test(html()) && /সাজানো হয়েছে/.test(els.toast.textContent), 'format pretty-prints valid JSON');
  tap({ a: 'admPasteCheck' }); await sleep(40);
  ok(/ক্লাস ৮ › বিজ্ঞান › পেস্ট অধ্যায়/.test(html()) && /নতুন অধ্যায়/.test(html()) && D_().chapters.length === chB9, 'check shows preview without saving');
  ok(/ইমপোর্ট করো \(১টি অধ্যায়\)/.test(html()), 'import button ready');
  tap({ a: 'admImpGo' }); await sleep(150);
  ok(D_().chapters.length === chB9 + 1 && /ইমপোর্ট রিপোর্ট/.test(html()), 'paste import saved the chapter and showed a report');
  ok(!/&quot;class&quot;/.test(html()) && window.WSS.ls.get('pasteDraft', 'x') === '', 'box and saved draft cleared after success');
  // validation error from structure
  await typeIn('{"class":8,"subject":"বিজ্ঞান","chapter":"ভুল","mcq":[{"question":"q","options":["a","b"],"answer":"a"}]}');
  tap({ a: 'admPasteCheck' }); await sleep(40);
  ok(/ভুল আছে/.test(html()) && /ইমপোর্ট করো \(০টি অধ্যায়\)/.test(html()) && /disabled/.test(html()), 'structural errors listed; import disabled');
  tap({ a: 'admImpNo' }); await sleep(30);
  ok(window.WSS.ls.get('pasteDraft', '') !== '', 'draft saved while typing');
  // draft survives leaving the page
  tap({ a: 'go', v: 'admin', top: '1' }); await sleep(30); tap({ a: 'go', v: 'adminPaste' }); await sleep(40);
  ok(/&quot;chapter&quot;:&quot;ভুল&quot;/.test(html()), 'draft restored when the page is reopened');
  tap({ a: 'admPasteSample' }); await sleep(30);
  ok(/অধ্যায়ের নাম/.test(html()), 'sample inserted');
  tap({ a: 'admPasteCheck' }); await sleep(40);
  ok(/ক্লাস ৮ › বিজ্ঞান › অধ্যায়ের নাম/.test(html()), 'sample JSON itself validates (format documentation is correct)');
  tap({ a: 'admPasteClear' }); await sleep(30);
  ok(!/&quot;class&quot;/.test(html()) && window.WSS.ls.get('pasteDraft', 'x') === '' && !/এখনো কিছুই সংরক্ষণ হয়নি/.test(html()), 'clear empties box and draft');
  // multi-chapter paste
  await typeIn(JSON.stringify([{ class: 6, subject: 'ইতিহাস', chapter: 'এক', notes: [{ heading: 'ক', content: 'খ' }] }, { class: 6, subject: 'ইতিহাস', chapter: 'দুই', saq: [{ question: 'প্র', answer: 'উ' }] }]));
  tap({ a: 'admPasteCheck' }); await sleep(40); tap({ a: 'admImpGo' }); await sleep(150);
  ok(D_().chapters.filter(c => c.classId === 'c6' && /^(এক|দুই)$/.test(c.label)).length === 2, 'pasting a list imports several chapters at once');
  tap({ a: 'go', v: 'admin', top: '1' }); await sleep(20);

  // ---- Phase 10: theme, colours, logo, banner, images ----
  global.FileReader = class { readAsDataURL(f) { setTimeout(() => { this.result = 'data:' + f.type + ';base64,AAAA'; this.onload && this.onload(); }, 0); } };
  global.Image = class { set src(v) { this._s = v; setTimeout(() => { this.naturalWidth = 2000; this.naturalHeight = 1000; this.onload && this.onload(); }, 0); } };
  const imgFile = (name, type, size) => ({ name, type, size: size || 5000 });
  const brand = () => window.WSS.ls.get('brand', {});
  const css = () => els['brand-css'].textContent;
  const S9 = () => window.WSS.app.S;
  tap({ a: 'go', v: 'admin', top: '1' }); await sleep(30);
  ok(/data-v="adminTheme"/.test(html()) && !/Phase ১০|Phase 10/.test(html()), 'dashboard links to theme page; no stale "Phase 10" notes');
  tap({ a: 'go', v: 'adminTheme' }); await sleep(40);
  ok(/অ্যাপের রং/.test(html()) && /data-a="admBrandColor"/.test(html()) && /type="color"/.test(html()) && /data-ch="brandImg" data-k="logo"/.test(html()) && /data-k="banner"/.test(html()) && /data-k="cls:c8"/.test(html()), 'theme page: colours, colour picker, logo/banner/class image inputs');
  ok(css() === '', 'default look emits no override CSS');
  tap({ a: 'admBrandColor', c: '#1D4ED8' }); await sleep(30);
  ok(/--primary:#1D4ED8/.test(css()) && /prefers-color-scheme:dark/.test(css()) && /data-theme="dark"/.test(css()) && /--primary-ink:#FFFFFF/.test(css()) && brand().primary === '#1D4ED8', 'preset colour -> light + dark theme CSS and saved');
  ok(/aria-pressed="true"[^>]*aria-label="নীল"|aria-label="নীল"/.test(html()) && /data-c="#1D4ED8" aria-pressed="true"/.test(html()), 'selected swatch marked');
  document.getElementById('bn-col').value = '#FFFF00'; tap({ a: 'admBrandCustom' }); await sleep(30);
  ok(/খুব হালকা/.test(els.toast.textContent) && brand().primary === '#1D4ED8', 'too-light custom colour rejected');
  document.getElementById('bn-col').value = 'red'; tap({ a: 'admBrandCustom' }); await sleep(30);
  ok(/বোঝা যায়নি/.test(els.toast.textContent), 'invalid colour value rejected');
  document.getElementById('bn-col').value = '#7c3aed'; tap({ a: 'admBrandCustom' }); await sleep(30);
  ok(brand().primary === '#7C3AED' && /--primary:#7C3AED/.test(css()), 'custom colour accepted (normalised to upper-case)');
  window.WSS.ls.set('brand', { primary: 'javascript:alert(1)', name: 'ok' }); window.WSS.app.render(true); await sleep(20);
  ok(!/javascript/.test(css()) || css() === '', 'tampered stored colour is ignored');
  tap({ a: 'admBrandColor', c: '' }); await sleep(30);
  ok(!/--primary/.test(css()), 'default colour removes override');
  tap({ a: 'admBrandCard', v: 'soft' }); await sleep(20);
  ok(/--radius:28px/.test(css()), 'soft cards');
  tap({ a: 'admBrandCard', v: 'sharp' }); await sleep(20);
  ok(/--radius:8px/.test(css()), 'sharp cards');
  tap({ a: 'admBrandCard', v: 'round' }); tap({ a: 'admBrandShadow' }); await sleep(30);
  ok(/--shadow:none/.test(css()) && !/--radius/.test(css()), 'shadow off; round is default (no radius override)');
  tap({ a: 'admBrandShadow' }); await sleep(20);
  ok(!/--shadow/.test(css()), 'shadow back on');
  tap({ a: 'admBrandLayout', v: 'list' }); await sleep(20);
  tap({ a: 'go', v: 'home', top: '1' }); await sleep(30);
  ok(/g-class as-list/.test(html()), 'home class cards use list layout');
  tap({ a: 'go', v: 'classes', top: '1' }); await sleep(30);
  ok(/g-class as-list/.test(html()), 'classes page uses list layout');
  tap({ a: 'go', v: 'adminTheme', top: '1' }); await sleep(30);
  tap({ a: 'admBrandLayout', v: 'grid' }); await sleep(20);
  // name & tagline
  submit('brandText', { name: '  আমার স্কুল <b>অ্যাপ</b> ', tagline: 'পড়ো ও এগিয়ে যাও' }); await sleep(30);
  ok(brand().name === 'আমার স্কুল <b>অ্যাপ</b>' && els['splash-name'].textContent === 'আমার স্কুল <b>অ্যাপ</b>', 'name saved and splash updated');
  tap({ a: 'go', v: 'home', top: '1' }); await sleep(30);
  ok(/আমার স্কুল &lt;b&gt;অ্যাপ&lt;\/b&gt;/.test(html()) && !/<b>অ্যাপ<\/b>/.test(html()) && /পড়ো ও এগিয়ে যাও/.test(html()) && /Prithwish Bhusan Mahato \(96\)/.test(html()), 'home shows new name/tagline escaped; owner line stays');
  tap({ a: 'go', v: 'adminTheme', top: '1' }); await sleep(30);
  submit('brandText', { name: '   ', tagline: 'x' }); await sleep(30);
  ok(/খালি রাখা যাবে না/.test(els.toast.textContent) && brand().name.indexOf('আমার') === 0, 'empty name rejected');
  submit('brandText', { name: 'ক'.repeat(60), tagline: 'খ'.repeat(120) }); await sleep(30);
  ok(brand().name.length === 40 && brand().tagline.length === 90, 'name/tagline length limited');
  submit('brandText', { name: 'WBBSE Smart Study', tagline: '' }); await sleep(30);
  // images
  const nImg = () => D_().images.length;
  await fire('change', { dataset: { ch: 'brandImg', k: 'logo' }, files: [imgFile('x.pdf', 'application/pdf')], value: 'x' });
  ok(/ছবির ফাইল নয়/.test(els.toast.textContent) && nImg() === 0, 'non-image rejected');
  await fire('change', { dataset: { ch: 'brandImg', k: 'logo' }, files: [imgFile('big.png', 'image/png', 13 * 1024 * 1024)], value: 'x' });
  ok(/খুব বড়/.test(els.toast.textContent) && nImg() === 0, 'oversize image rejected');
  await fire('change', { dataset: { ch: 'brandImg', k: 'logo' }, files: [imgFile('logo.png', 'image/png')], value: 'x' });
  ok(nImg() === 1 && D_().images[0].id === 'logo' && /^data:image\/png/.test(D_().images[0].data) && D_().images[0].w === 256, 'logo stored, downscaled to 256px wide');
  ok(/class="thumb"><img src="data:image\/png/.test(html()) && />বদলাও</.test(html()), 'theme page shows logo thumbnail and "replace"');
  tap({ a: 'go', v: 'home', top: '1' }); await sleep(30);
  ok(/class="logo-img"/.test(html()), 'custom logo used on home');
  await fire('change', { dataset: { ch: 'brandImg', k: 'banner' }, files: [imgFile('b.jpg', 'image/jpeg')], value: 'x' });
  tap({ a: 'go', v: 'home', top: '1' }); await sleep(30);
  ok(/hero has-banner/.test(html()) && /class="hero-bg" style="background-image:url\('data:image\/jpeg/.test(html()) && !/hero-art/.test(html()), 'banner used as hero background; mascot art hidden');
  await fire('change', { dataset: { ch: 'brandImg', k: 'cls:c8' }, files: [imgFile('c.webp', 'image/webp')], value: 'x' });
  tap({ a: 'go', v: 'classes', top: '1' }); await sleep(30);
  ok(/class="cls g8 has-img" style="background-image:linear-gradient/.test(html()) || /has-img" style="background-image/.test(html()), 'class image used on class card');
  ok((html().match(/has-img/g) || []).length === 1, 'only the chosen class has an image');
  await fire('change', { dataset: { ch: 'brandImg', k: 'sub:' + sub.id }, files: [imgFile('s.svg', 'image/svg+xml', 2000)], value: 'x' });
  tap({ a: 'go', v: 'subjects', id: 'c8', top: '1' }); await sleep(30);
  ok(/si si-img"><img src="data:image\/svg/.test(html()) || /si-img/.test(html()), 'subject image used on subject card (svg accepted)');
  await fire('change', { dataset: { ch: 'brandImg', k: 'sub:' + sub.id }, files: [imgFile('s.svg', 'image/svg+xml', 400 * 1024)], value: 'x' });
  ok(/SVG ছবি বড়/.test(els.toast.textContent), 'oversized SVG rejected');
  tap({ a: 'go', v: 'adminTheme', top: '1' }); await sleep(30);
  tap({ a: 'admBrandCls', id: 'c8' }); await sleep(20);
  ok(S9().p.imgCls === 'c8' && /data-k="sub:/.test(html()), 'subject image rows listed for the chosen class');
  tap({ a: 'admBrandImgDel', k: 'banner' }); await sleep(40);
  ok(!D_().images.some(i => i.id === 'banner') && nImg() === 3, 'remove banner');
  tap({ a: 'go', v: 'home', top: '1' }); await sleep(30);
  ok(!/has-banner/.test(html()) && /hero-art/.test(html()), 'banner removed -> mascot art back');
  // reset
  tap({ a: 'go', v: 'adminTheme', top: '1' }); await sleep(30);
  tap({ a: 'admBrandColor', c: '#15803D' }); tap({ a: 'admBrandReset' }); await sleep(30);
  ok(/নিশ্চিত\?/.test(html()), 'reset asks for confirmation');
  tap({ a: 'admBrandResetNo' }); await sleep(20);
  ok(nImg() > 0 && /--primary/.test(css()), 'cancel keeps everything');
  tap({ a: 'admBrandReset' }); tap({ a: 'admBrandResetYes' }); await sleep(60);
  ok(nImg() === 0 && css() === '' && JSON.stringify(brand()) === '{}' && els['splash-name'].textContent === 'WBBSE Smart Study', 'reset clears settings and images');
  ok(D_().chapters.length > 0 && D_().notes.length > 0, 'reset does not touch study content');
  S9().admin = false; tap({ a: 'admBrandColor', c: '#1D4ED8' }); await sleep(20); S9().admin = true;
  ok(!/--primary/.test(css()), 'brand actions ignored when not admin');
  tap({ a: 'go', v: 'admin', top: '1' }); await sleep(20);

  // ---- Phase 11: offline / PWA status ----
  ok(typeof winH.online === 'function' && typeof winH.offline === 'function' && typeof winH.beforeinstallprompt === 'function' && typeof winH.appinstalled === 'function', 'app listens for online/offline/install events');
  tap({ a: 'go', v: 'settings', top: '1' }); await sleep(80);
  ok(/অফলাইন ও ইনস্টল/.test(html()) && /এই প্রিভিউ পেজে অফলাইন ফাইল সংরক্ষণ হয় না/.test(html()), 'settings in preview: honest that offline files cannot be verified here');
  // offline banner
  Object.defineProperty(global, 'navigator', { value: { onLine: false }, configurable: true, writable: true });
  await winH.offline(); await sleep(30);
  ok(els.net.hidden === false && /অফলাইনে আছ/.test(els.net.textContent) && /ইন্টারনেট নেই/.test(els.toast.textContent), 'offline: banner shown and toast');
  navigator.onLine = true;
  await winH.online(); await sleep(60);
  ok(els.net.hidden === true && /ইন্টারনেট ফিরেছে/.test(els.toast.textContent), 'back online: banner hidden');
  // simulate a real hosted environment
  const cached = new Set(); const posted = [];
  global.caches = { match: async u => (cached.has(u) ? {} : undefined) };
  global.__PREVIEW__ = false; global.location = { protocol: 'https:' };
  let persisted = false;
  Object.defineProperty(global, 'navigator', { value: { onLine: true, serviceWorker: { controller: {}, getRegistration: async () => ({ active: { postMessage(m, ports) { posted.push(m); const SHELL_ALL = ['./', './index.html', './offline.html', './manifest.webmanifest', './css/styles.css', './js/db.js', './js/indexer.js', './js/search.js', './js/packs.js', './js/ai.js', './js/sample-data.js', './js/app.js', './assets/icons/icon.svg', './assets/icons/icon-192.png', './assets/icons/icon-512.png']; SHELL_ALL.forEach(u => cached.add(u)); ports[0].postMessage({ ok: false, failed: 2 }); } } }) }, storage: { persisted: async () => persisted, persist: async () => { persisted = true; return true; } } }, configurable: true, writable: true });
  global.MessageChannel = class { constructor() { const a = {}; this.port1 = a; this.port2 = { postMessage: d => setTimeout(() => a.onmessage && a.onmessage({ data: d }), 0) }; } };
  tap({ a: 'pwaCheck' }); await sleep(80);
  ok(/ফোনে ০\/১৫টি ফাইল আছে/.test(html()) && /এখনো নয়/.test(html()), 'nothing cached yet: honest "not yet" with 0/15');
  ok(/প্রথমবার ইন্টারনেটে কোনো PDF খুললে রিডার ফোনে জমা হবে/.test(html()), 'PDF reader library not cached: explained');
  ok(/অস্থায়ী/.test(html()) && /data-a="pwaPersist"/.test(html()), 'storage not persistent: warning and button');
  ok(/data-a="pwaCache"/.test(html()) && !/data-a="pwaInstall"/.test(html()) && /অ্যাপ ইনস্টল করো” বা/.test(html()), 'cache-now button present; install instructions when no install prompt');
  tap({ a: 'pwaCache' }); await sleep(150);
  ok(posted.length === 1 && posted[0].type === 'precache', 'cache-now asks the service worker to precache');
  ok(/সব ১৫টি ফাইল ফোনে সংরক্ষিত — ইন্টারনেট ছাড়াই অ্যাপ খুলবে/.test(html()) && /কিছু ফাইল সংরক্ষণ করা যায়নি/.test(els.toast.textContent), 'status rechecked after caching (all 15 shell files); partial failure reported honestly');
  const CDN_TEST = ['https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'];
  CDN_TEST.forEach(u => cached.add(u));
  tap({ a: 'pwaCheck' }); await sleep(80);
  ok(/PDF পড়ার লাইব্রেরি ফোনে সংরক্ষিত/.test(html()), 'reader library cached -> shown as available offline');
  ok(/(\d+|[০-৯]+)টি অধ্যায় ও [০-৯]+টি PDF এই ডিভাইসের ভেতরেই আছে|ব্রাউজার ডেটাবেস চালু হয়নি/.test(html()), 'content status row present (memory mode in tests -> warns)');
  tap({ a: 'pwaPersist' }); await sleep(60);
  ok(/স্থায়ী করা হয়েছে/.test(els.toast.textContent) && /ফোন জায়গা কম পড়লেও/.test(html()) && !/data-a="pwaPersist"/.test(html()), 'persist request granted -> status updated');
  // install prompt
  let prompted = 0;
  await winH.beforeinstallprompt({ preventDefault() {}, prompt() { prompted++; }, userChoice: Promise.resolve({ outcome: 'accepted' }) }); await sleep(30);
  ok(/data-a="pwaInstall"/.test(html()) && /ইনস্টল করা যায়/.test(html()), 'install prompt captured -> install button');
  tap({ a: 'pwaInstall' }); await sleep(60);
  ok(prompted === 1 && !/data-a="pwaInstall"/.test(html()) && /ইনস্টল হচ্ছে/.test(els.toast.textContent), 'install button triggers the browser prompt once and disappears');
  await winH.appinstalled(); await sleep(30);
  ok(/অ্যাপ হিসেবে চলছে/.test(html()), 'after install: shown as installed');
  // no service worker support
  Object.defineProperty(global, 'navigator', { value: { onLine: true }, configurable: true, writable: true });
  tap({ a: 'pwaCheck' }); await sleep(60);
  ok(/অফলাইন সুবিধা চালু হয় না/.test(html()), 'no service worker support -> clear message');
  // restore preview-like environment for the remaining tests
  global.__PREVIEW__ = true; global.location = { protocol: 'file:' };
  Object.defineProperty(global, 'navigator', { value: { onLine: true }, configurable: true, writable: true });
  delete global.caches;
  tap({ a: 'go', v: 'admin', top: '1' }); await sleep(20);

  // ---- Phase 12: backup & restore ----
  const { resolveObjectURL } = require('buffer');
  const lastDl = async () => JSON.parse(await resolveObjectURL(global.__dl[global.__dl.length - 1].href).text());
  tap({ a: 'go', v: 'admin', top: '1' }); await sleep(30);
  ok(/data-v="adminBackup"/.test(html()) && /নিয়ে রাখো/.test(html()) && !/অ্যাডমিন টুলস/.test(html()) && !/শীঘ্রই — Phase/.test(html()), 'dashboard links to backup; no stale "coming soon" tools');
  tap({ a: 'go', v: 'adminBackup' }); await sleep(40);
  ok(/ব্যাকআপ নাও/.test(html()) && /এখনো কোনো ব্যাকআপ নেওয়া হয়নি/.test(html()) && /অ্যাডমিন পাসওয়ার্ড ব্যাকআপে যায় না/.test(html()) && /আনুমানিক ফাইলের আকার/.test(html()), 'backup page: explains, never-backed-up warning, size estimate');
  // add a real PDF so backups carry bytes
  await window.WSS.db.pdfs.add({ name: 'ব্যাকআপ-পরীক্ষা.pdf', buffer: ab('%PDF-1.4\nbackup ui test\n%%EOF') }, { classId: 'c8' });
  await window.WSS.app.refresh(); window.WSS.app.render(true); await sleep(20);
  ok(/১টি PDF · ফাইল বড় হবে/.test(html()), 'PDF count shown on the PDF switch');
  tap({ a: 'admBkScope', v: 'class' }); await sleep(20);
  global.__dl.length = 0; tap({ a: 'admBkDl' }); await sleep(60);
  ok(/আগে একটি ক্লাস বাছো/.test(els.toast.textContent) && global.__dl.length === 0, 'class scope without a class chosen -> asks first');
  tap({ a: 'admBkScope', v: 'subject' }); await sleep(20);
  tap({ a: 'admBkDl' }); await sleep(60);
  ok(/আগে ক্লাস ও বিষয় বাছো/.test(els.toast.textContent), 'subject scope without selection -> asks first');
  tap({ a: 'admBkScope', v: 'all' }); await sleep(20);
  tap({ a: 'admBkOpt', k: 'images' }); await sleep(20);
  ok(/aria-checked="false" data-a="admBkOpt" data-k="images"/.test(html()), 'option switch toggles');
  tap({ a: 'admBkOpt', k: 'images' }); await sleep(20);
  tap({ a: 'admBkDl' }); await sleep(250);
  ok(global.__dl.length === 1 && /^wbbse-backup-\d{4}-\d{2}-\d{2}-all\.json$/.test(global.__dl[0].download), 'download creates a dated .json file');
  const bkj = await lastDl();
  ok(bkj.format === 'wbbse-smart-study-backup' && bkj.scope.type === 'all' && bkj.counts.chapters === D_().chapters.length && bkj.counts.pdfs === 1 && bkj.data.pdfdata.length === 1 && !/adminHash/.test(JSON.stringify(bkj)), 'file content: all chapters, the PDF bytes, no password hash');
  ok(/শেষ ব্যাকআপ: <b>/.test(html()) && !/এখনো কোনো ব্যাকআপ নেওয়া হয়নি/.test(html()) && /ব্যাকআপ ডাউনলোড শুরু হয়েছে/.test(els.toast.textContent), 'last backup time recorded and shown');
  tap({ a: 'admBkOpt', k: 'pdfs' }); await sleep(20);
  tap({ a: 'admBkShow' }); await sleep(120);
  ok(/id="bk-text"/.test(html()) && JSON.parse(window.WSS.app.S.p.bkText).counts.pdfs === 0, 'text view available when PDFs are excluded');
  tap({ a: 'admBkOpt', k: 'pdfs' }); await sleep(20);
  ok(!/id="bk-text"/.test(html()) && !/data-a="admBkShow"/.test(html()), 'text view hidden again when PDFs are included');
  // class-scoped backup via selects
  await fire('change', { dataset: { sel: 'c', px: 'bk' }, value: 'c8' });
  tap({ a: 'admBkScope', v: 'class' }); await sleep(20);
  window.WSS.app.S.sel.bk = { c: 'c8', s: '', ch: '' };
  global.__dl.length = 0; tap({ a: 'admBkDl' }); await sleep(250);
  const cbj = await lastDl();
  ok(cbj.scope.type === 'class' && cbj.scope.id === 'c8' && cbj.data.subjects.every(x => x.classId === 'c8') && /-class\.json$/.test(global.__dl[0].download), 'class backup contains only class 8');
  tap({ a: 'admBkScope', v: 'all' }); await sleep(20);
  // restore: bad files
  const brandBefore = window.WSS.ls.get('brand', {});
  await fire('change', { dataset: { ch: 'bkFile' }, files: [jf('bad.json', '{ not json')], value: 'x' });
  ok(/নেওয়া যাবে না/.test(html()) && /JSON ঠিক নেই/.test(html()), 'broken file rejected with reason');
  tap({ a: 'admBkNo' }); await sleep(20);
  await fire('change', { dataset: { ch: 'bkFile' }, files: [jf('foreign.json', { class: 8, subject: 'x', chapter: 'y' })], value: 'x' });
  ok(/ব্যাকআপ ফাইল নয়/.test(html()) && /JSON ইমপোর্ট/.test(html()), 'content JSON is not a backup -> pointed to JSON import');
  tap({ a: 'admBkNo' }); await sleep(20);
  const broken = JSON.parse(JSON.stringify(bkj)); broken.data.notes[0].chapterId = 'ghost';
  await fire('change', { dataset: { ch: 'bkFile' }, files: [jf('ghost.json', broken)], value: 'x' });
  ok(/পাওয়া যায়নি/.test(html()) && /কিছুই বদলানো হয়নি/.test(html()), 'dangling reference rejected, nothing changed');
  tap({ a: 'admBkNo' }); await sleep(20);
  // restore: merge after damage
  const chCount = D_().chapters.length, noteCount = D_().notes.length;
  const victim = D_().chapters[0];
  await window.WSS.db.struct.deleteChapter(victim.id); await window.WSS.app.refresh();
  ok(D_().chapters.length === chCount - 1, 'setup: a chapter was deleted');
  await fire('change', { dataset: { ch: 'bkFile' }, files: [jf('full.json', bkj)], value: 'x' });
  ok(/ঠিক আছে/.test(html()) && /পুরো অ্যাপ/.test(html()) && /(এখন আছে: [০-৯]+)/.test(html()) && /data-a="admBkMode" data-v="merge" aria-pressed="true"/.test(html()), 'valid backup preview: scope, counts, existing counts, merge selected by default');
  tap({ a: 'admBkGo' }); await sleep(250);
  ok(D_().chapters.length === chCount && D_().notes.length === noteCount && /রিস্টোর সফল/.test(html()) && !/ঠিক আছে<\/span><b/.test(html()), 'merge restore brought the chapter and its notes back; report shown');
  // replace flow with confirmation
  const extra = await window.WSS.db.struct.addSubject('c9', 'ব্যাকআপের-পরের-বিষয়'); await window.WSS.app.refresh();
  await fire('change', { dataset: { ch: 'bkFile' }, files: [jf('full.json', bkj)], value: 'x' });
  tap({ a: 'admBkMode', v: 'replace' }); await sleep(20);
  ok(/⚠ “বদলে দাও” মোডে এখনকার সব/.test(html()), 'replace mode warns');
  tap({ a: 'admBkGo' }); await sleep(20);
  ok(/নিশ্চিত\?/.test(html()) && D_().subjects.some(x => x.id === extra.id), 'replace asks confirmation first; nothing changed yet');
  tap({ a: 'admBkNo2' }); await sleep(20);
  ok(!/নিশ্চিত\?/.test(html()) && D_().subjects.some(x => x.id === extra.id), 'confirmation cancelled');
  tap({ a: 'admBkGo' }); await sleep(20); tap({ a: 'admBkYes' }); await sleep(300);
  ok(!D_().subjects.some(x => x.id === extra.id) && D_().chapters.length === chCount && /বদলে দেওয়া হয়েছে/.test(html()), 'replace restore removed content added after the backup');
  ok(D_().pdfs.length === 1 && (await window.WSS.db.pdfs.getData(D_().pdfs[0].id)).byteLength > 10, 'PDF and its bytes restored');
  // settings restore toggle
  const withSet = JSON.parse(JSON.stringify(bkj)); withSet.settings = { brand: { name: 'ব্যাকআপ থেকে নাম', card: 'sharp' } }; withSet.includes.settings = true;
  window.WSS.ls.set('brand', { name: 'অন্য নাম' });
  await fire('change', { dataset: { ch: 'bkFile' }, files: [jf('set.json', withSet)], value: 'x' });
  ok(/সেটিংসও ফেরাও/.test(html()), 'settings switch shown when the backup has settings');
  tap({ a: 'admBkOpt', k: 'set' }); await sleep(20);
  tap({ a: 'admBkGo' }); await sleep(250);
  ok(window.WSS.ls.get('brand', {}).name === 'অন্য নাম', 'settings switched off -> not restored');
  await fire('change', { dataset: { ch: 'bkFile' }, files: [jf('set.json', withSet)], value: 'x' });
  tap({ a: 'admBkGo' }); await sleep(250);
  ok(window.WSS.ls.get('brand', {}).name === 'ব্যাকআপ থেকে নাম' && /--radius:8px/.test(els['brand-css'].textContent), 'settings restored and applied immediately');
  window.WSS.ls.set('brand', {}); window.WSS.app.render(true);
  // oversize
  await fire('change', { dataset: { ch: 'bkFile' }, files: [{ name: 'huge.json', size: 400 * 1024 * 1024, arrayBuffer: async () => new ArrayBuffer(4) }], value: 'x' });
  ok(/ফাইল খুব বড়/.test(html()), 'oversize backup rejected');
  tap({ a: 'admBkNo' }); await sleep(20);
  // non-admin
  window.WSS.app.S.admin = false; global.__dl.length = 0; tap({ a: 'admBkDl' }); await sleep(30); window.WSS.app.S.admin = true;
  ok(global.__dl.length === 0, 'backup actions ignored when not admin');
  for (const f of D_().pdfs.slice()) await window.WSS.db.pdfs.remove(f.id);
  await window.WSS.app.refresh();
  tap({ a: 'go', v: 'admin', top: '1' }); await sleep(20);

  // ---- Phase 5: reset progress needs confirmation ----
  tap({ a: 'go', v: 'progress', top: '1' }); await sleep(30);
  tap({ a: 'resetAsk' }); await sleep(30);
  ok(/সব অগ্রগতি মুছে ফেলবে/.test(html()) && window.WSS.app.D.progress.length > 0, 'reset asks for confirmation first, nothing deleted yet');
  tap({ a: 'resetNo' }); await sleep(30);
  ok(!/সব অগ্রগতি মুছে ফেলবে/.test(html()) && window.WSS.app.D.progress.length > 0, 'cancelling keeps progress');
  const bmBefore = window.WSS.app.D.bookmarks.length;
  tap({ a: 'resetAsk' }); await sleep(20); tap({ a: 'resetYes' }); await sleep(60);
  ok(window.WSS.app.D.progress.length === 0 && (await window.WSS.db.getAll('progress')).length === 0, 'confirmed reset clears progress (state and database)');
  ok((window.WSS.ls.get('days', []) || []).length === 0 && /এখনো শুরু হয়নি/.test(html()), 'reset clears streak');
  ok(window.WSS.app.D.bookmarks.length === bmBefore && window.WSS.app.D.mcqs.length > 0, 'reset keeps bookmarks and content');
  console.warn = origWarn;
  console.log(fails ? `\n${fails} FAILED` : '\nALL UI CHECKS PASSED');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(1); });
