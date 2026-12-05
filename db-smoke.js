// Runs db.js + sample-data.js in Node (no IndexedDB -> memory mode) and checks seeding/import/validation.
const fs = require('fs');
global.window = global;
global.localStorage = undefined;
const load = f => (0, eval)(fs.readFileSync(f, 'utf8'));
load('js/db.js'); load('js/sample-data.js');
(async () => {
  const W = global.WSS;
  await W.db.init();
  const s = await W.db.stats();
  console.log('mode:', W.db.mode, JSON.stringify(s));
  const assert = (c, m) => { if (!c) { console.log('FAIL:', m); process.exitCode = 1; } else console.log('ok:', m); };
  assert(s.classes === 6, '6 classes seeded');
  assert(s.subjects === 1 && s.chapters === 2, '1 subject, 2 chapters');
  assert(s.notes === 4 && s.mcqs === 4 && s.saqs === 3 && s.activities === 2, 'sample notes/mcq/saq/activities counts');
  // duplicate detection: re-import same sample -> all skipped
  const r = await W.db.importContent(W.SAMPLE[0], { sample: true });
  assert(r.ok && r.counts.mcqs.added === 0 && r.counts.mcqs.skipped === 4, 'duplicate import is skipped');
  // sample JSON file imports as a new chapter
  const j = JSON.parse(fs.readFileSync('data/sample-class8-science-light.json', 'utf8'));
  const r2 = await W.db.importContent(j);
  assert(r2.ok && r2.newChapter && r2.counts.mcqs.added === 1, 'sample JSON file imports as new chapter');
  // validation catches errors
  const bad = W.db.validate({ class: 'x', subject: '', mcq: [{ question: 'q', options: ['a', 'b'], answer: 'z' }] });
  assert(bad.length >= 3, 'validation reports errors (' + bad.length + ')');
  const bad2 = W.db.validate({ class: 8, subject: 's', chapter: 'c', mcq: [{ question: 'q', options: ['a', 'b', 'c', 'd'], answer: 'z' }] });
  assert(bad2.length === 1 && /answer/.test(bad2[0]), 'answer must match an option');
  // ---- Phase 4: sample reseed keeps user content ----
  const lightCh = (await W.db.getAll('chapters')).find(c => /আলো/.test(c.title));
  const userImp = await W.db.importContent({ class: 8, subject: 'বিজ্ঞান', chapter: 'অন্য', notes: [{ heading: 'আমার নোট', content: 'আমার নিজের লেখা' }] });
  const sampleNote = (await W.db.getAll('notes')).find(n => n.chapterId === lightCh.id && n.heading === 'ভূমিকা');
  sampleNote.content = 'OLD CONTENT'; await W.db.put('notes', sampleNote);
  await W.db.put('meta', { id: 'seeded', version: 1, at: 1 });
  await W.db.reseed();
  const fresh = (await W.db.getAll('notes')).find(n => n.chapterId === lightCh.id && n.heading === 'ভূমিকা');
  assert(fresh && fresh.content !== 'OLD CONTENT' && /আলোর কয়েকটি উৎস/.test(fresh.content), 'reseed restores updated sample note content');
  assert((await W.db.getAll('notes')).some(n => n.heading === 'আমার নোট' && !n.sample), 'reseed keeps admin-added (non-sample) notes');
  assert((await W.db.get('meta', 'seeded')).version === 2, 'seed version updated');
  assert((await W.db.getAll('classes')).filter(c => c.number >= 5 && c.number <= 10).length === 6, 'reseed does not duplicate classes');

  // ---- Phase 6: content CRUD ----
  const ct = W.db.content;
  const lch = (await W.db.getAll('chapters')).find(c => /আলো/.test(c.title));
  const mq = { question: 'নতুন প্রশ্ন?', options: ['এক', 'দুই', 'তিন', 'চার'], answer: 'দুই', explanation: 'ব্যাখ্যা' };
  const a1c = await ct.add('mcqs', lch.id, mq);
  assert(a1c.ok, 'add MCQ');
  assert(!(await ct.add('mcqs', lch.id, mq)).ok, 'duplicate MCQ question rejected');
  assert(!(await ct.add('mcqs', lch.id, Object.assign({}, mq, { question: 'অন্য?', answer: 'পাঁচ' }))).ok, 'MCQ answer must be one of the options');
  assert(!(await ct.add('mcqs', lch.id, Object.assign({}, mq, { question: 'অন্য?', options: ['এক', 'এক', 'তিন', 'চার'] }))).ok, 'MCQ with repeated options rejected');
  assert(!(await ct.add('mcqs', lch.id, Object.assign({}, mq, { question: 'অন্য?', options: ['এক', 'দুই', 'তিন', ''] }))).ok, 'MCQ with empty option rejected');
  assert(!(await ct.add('saqs', lch.id, { question: 'প্রশ্ন', answer: '  ' })).ok, 'SAQ without answer rejected');
  assert(!(await ct.add('notes', lch.id, { heading: '', content: 'x' })).ok, 'note without heading rejected');
  assert(!(await ct.add('mcqs', 'nope', mq)).ok, 'adding to missing chapter rejected');
  const n1 = await ct.add('notes', lch.id, { heading: 'নতুন নোট', content: 'প্রথম লাইন\n- তালিকা' });
  assert(n1.ok, 'add note');
  const mrec = await W.db.get('mcqs', a1c.id);
  assert(mrec.sample === false && mrec.options.length === 4 && mrec.chapterId === lch.id, 'new MCQ stored as non-sample with 4 options');
  // bookmarks survive edit; sample flag cleared on edit of a sample item
  const sampleQ = (await W.db.getAll('mcqs')).find(m => m.chapterId === lch.id && m.sample);
  await W.db.put('bookmarks', { id: 'q:mcq:' + sampleQ.id, kind: 'mcq', refId: sampleQ.id, at: 1 });
  const u1 = await ct.update('mcqs', sampleQ.id, { question: sampleQ.question + ' (সম্পাদিত)', options: sampleQ.options, answer: sampleQ.answer, explanation: 'নতুন ব্যাখ্যা' });
  const edited = await W.db.get('mcqs', sampleQ.id);
  assert(u1.ok && edited.id === sampleQ.id && edited.sample === false && /সম্পাদিত/.test(edited.question), 'edit keeps id, clears sample flag');
  assert(!!(await W.db.get('bookmarks', 'q:mcq:' + sampleQ.id)), 'bookmark kept after edit');
  assert(!(await ct.update('mcqs', sampleQ.id, { question: 'নতুন প্রশ্ন?', options: sampleQ.options, answer: sampleQ.answer })).ok, 'edit into another question\'s text is rejected as duplicate');
  assert((await ct.update('mcqs', sampleQ.id, { question: edited.question, options: edited.options, answer: edited.answer })).ok, 'saving without changing the text is fine');
  // reseed must not delete edited sample items
  await W.db.put('meta', { id: 'seeded', version: 1, at: 1 }); await W.db.reseed();
  assert(!!(await W.db.get('mcqs', sampleQ.id)) && !!(await W.db.get('mcqs', a1c.id)), 'reseed keeps edited and admin-added MCQs');
  // import dedupe by content key, also for edited items
  const impDup = await W.db.importContent({ class: 8, subject: 'বিজ্ঞান', chapter: lch.label, mcq: [{ question: 'নতুন প্রশ্ন?', options: ['এক', 'দুই', 'তিন', 'চার'], answer: 'দুই' }] });
  assert(impDup.ok && impDup.counts.mcqs.added === 0 && impDup.counts.mcqs.skipped === 1, 'import skips a question already added by admin');
  // order, move, remove
  const sq1 = await ct.add('saqs', lch.id, { question: 'প্রথম?', answer: 'ক' }), sq2 = await ct.add('saqs', lch.id, { question: 'দ্বিতীয়?', answer: 'খ' });
  const saqOrder = async () => (await W.db.byIndex('saqs', 'chapterId', lch.id)).sort((a, b) => a.order - b.order).map(x => x.question);
  const saqBefore = (await saqOrder()).slice(-2).join();
  await ct.move('saqs', sq2.id, -1);
  assert((await saqOrder()).slice(-2).join() === 'দ্বিতীয়?,প্রথম?' && saqBefore === 'প্রথম?,দ্বিতীয়?', 'move content item up');
  assert((await ct.move('saqs', sq2.id, -1)).ok, 'move continues to work');
  await W.db.put('bookmarks', { id: 'q:saq:' + sq1.id, kind: 'saq', refId: sq1.id, at: 1 });
  assert((await ct.remove('saqs', sq1.id)).ok && !(await W.db.get('saqs', sq1.id)) && !(await W.db.get('bookmarks', 'q:saq:' + sq1.id)), 'remove deletes item and its bookmark');
  assert(!(await ct.remove('saqs', sq1.id)).ok, 'removing twice reports error');
  await ct.remove('mcqs', a1c.id); await ct.remove('notes', n1.id); await ct.remove('saqs', sq2.id);

  // ---- Phase 7: PDF data layer ----
  const toAB = (t) => { const b = Buffer.from(t); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
  const mkPdf = (txt) => { const b = Buffer.from('%PDF-1.4\n' + txt + '\n%%EOF'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
  const pdApi = W.db.pdfs;
  const pdfCh = (await W.db.getAll('chapters')).find(c => /আলো/.test(c.title));
  const pa = await pdApi.add({ name: ' আলো  অধ্যায়.pdf ', buffer: mkPdf('one') }, { chapterId: pdfCh.id });
  assert(pa.ok, 'add PDF to a chapter');
  const precA = await W.db.get('pdfs', pa.id);
  assert(precA.name === 'আলো অধ্যায়.pdf' && precA.chapterId === pdfCh.id && precA.subjectId === pdfCh.subjectId && precA.classId === pdfCh.classId && precA.size > 10, 'chapter assignment fills subject and class; name is tidied');
  assert((await pdApi.getData(pa.id)).byteLength === precA.size, 'PDF bytes stored separately and readable');
  assert(!(await pdApi.add({ name: 'copy.pdf', buffer: mkPdf('one') }, {})).ok, 'same file content is rejected as duplicate');
  assert(/আলো অধ্যায়/.test((await pdApi.add({ name: 'copy.pdf', buffer: mkPdf('one') }, {})).error), 'duplicate message names the existing file');
  assert(!(await pdApi.add({ name: 'x.pdf', buffer: toAB('hello world') }, {})).ok, 'non-PDF content rejected even with .pdf name');
  assert(!(await pdApi.add({ name: 'e.pdf', buffer: new ArrayBuffer(0) }, {})).ok, 'empty file rejected');
  assert(!(await pdApi.add({ name: 'big.pdf', buffer: new ArrayBuffer(pdApi.MAX + 1) }, {})).ok, 'file over 60 MB rejected');
  assert(!(await pdApi.add({ name: '  ', buffer: mkPdf('n') }, {})).ok, 'empty name rejected');
  assert(!(await pdApi.add({ name: 'bad.pdf', buffer: mkPdf('b') }, { chapterId: 'nope' })).ok, 'unknown chapter rejected');
  const pb = await pdApi.add({ name: 'ক্লাস ৮ সাধারণ.pdf', buffer: mkPdf('two') }, { classId: 'c8' });
  const pc = await pdApi.add({ name: 'বিষয়.pdf', buffer: mkPdf('three') }, { subjectId: pdfCh.subjectId });
  const pd4 = await pdApi.add({ name: 'বরাদ্দহীন.pdf', buffer: mkPdf('four') }, {});
  assert(pb.ok && pc.ok && pd4.ok, 'add PDFs at class level, subject level and unassigned');
  const precC = await W.db.get('pdfs', pc.id), precD = await W.db.get('pdfs', pd4.id);
  assert(precC.chapterId === '' && precC.classId === pdfCh.classId && precD.classId === '' && precD.chapterId === '', 'assignment levels stored correctly');
  assert((await W.db.stats()).pdfs === 4 && (await W.db.stats()).pdfBytes > 40, 'stats count PDFs and bytes');
  assert((await pdApi.update(pd4.id, { name: 'নতুন নাম.pdf', chapterId: pdfCh.id })).ok && (await W.db.get('pdfs', pd4.id)).classId === pdfCh.classId, 'rename and assign later');
  assert(!(await pdApi.update(pd4.id, { name: '' })).ok, 'empty rename rejected');
  assert((await pdApi.update(pd4.id, { name: 'নতুন নাম.pdf', classId: '', subjectId: '', chapterId: '' })).ok && (await W.db.get('pdfs', pd4.id)).chapterId === '', 'assignment can be cleared');
  assert((await pdApi.replace(pd4.id, mkPdf('four-v2'))).ok && new Uint8Array(await pdApi.getData(pd4.id)).length === (await W.db.get('pdfs', pd4.id)).size, 'replace file updates bytes and size');
  assert(!(await pdApi.replace(pd4.id, mkPdf('one'))).ok, 'replace with a file that already exists elsewhere is rejected');
  assert(!(await pdApi.replace(pd4.id, toAB('junk'))).ok && /four-v2/.test(Buffer.from(await pdApi.getData(pd4.id)).toString()), 'failed replace keeps the old file');
  assert((await pdApi.replace(pd4.id, mkPdf('four-v2'))).ok, 'replacing a file with identical content of itself is fine');
  assert((await pdApi.remove(pd4.id)).ok && !(await W.db.get('pdfs', pd4.id)) && !(await W.db.get('pdfdata', pd4.id)), 'remove deletes record and bytes');
  assert(!(await pdApi.remove(pd4.id)).ok, 'removing twice reports error');
  const impPdf = await W.db.struct.impact('subject', pdfCh.subjectId);
  assert(impPdf.pdfs === 2, 'subject impact counts chapter-level and subject-level PDFs (' + impPdf.pdfs + ')');
  const impCls = await W.db.struct.impact('class', 'c8');
  assert(impCls.pdfs === 3, 'class impact counts all PDFs in the class (' + impCls.pdfs + ')');
  // cascade: deleting a chapter removes its PDFs incl. bytes
  const tmpSub = await W.db.struct.addSubject('c9', 'পরীক্ষা'), tmpCh = await W.db.struct.addChapter(tmpSub.id, 'অধ্যায়');
  const tpA = await pdApi.add({ name: 't.pdf', buffer: mkPdf('t1') }, { chapterId: tmpCh.id }), tpB = await pdApi.add({ name: 't2.pdf', buffer: mkPdf('t2') }, { subjectId: tmpSub.id });
  await W.db.struct.deleteChapter(tmpCh.id);
  assert(!(await W.db.get('pdfs', tpA.id)) && !(await W.db.get('pdfdata', tpA.id)) && !!(await W.db.get('pdfs', tpB.id)), 'deleting a chapter removes its PDFs and bytes, keeps subject-level ones');
  await W.db.struct.deleteSubject(tmpSub.id);
  assert(!(await W.db.get('pdfs', tpB.id)) && !(await W.db.get('pdfdata', tpB.id)), 'deleting a subject removes subject-level PDFs and bytes');
  const cpA = await pdApi.add({ name: 'c.pdf', buffer: mkPdf('c1') }, { classId: 'c10' });
  await W.db.struct.deleteClass('c10');
  assert(!(await W.db.get('pdfs', cpA.id)) && !(await W.db.get('pdfdata', cpA.id)), 'deleting a class removes class-level PDFs and bytes');
  await W.db.struct.addClass(10);
  for (const id of [pa.id, pb.id, pc.id]) await pdApi.remove(id);

  // ---- Phase 3: structure ----
  const st = W.db.struct;
  const a1 = await st.addClass(11); assert(a1.ok && a1.id === 'c11', 'add class 11');
  assert(!(await st.addClass(11)).ok, 'duplicate class rejected');
  assert(!(await st.addClass(100)).ok, 'class number out of range rejected');
  assert(!(await st.addClass(0)).ok && !(await st.addClass('abc')).ok && !(await st.addClass('1e1')).ok, 'zero / non-numeric class numbers rejected');
  assert((await st.renameClass('c11', 'একাদশ শ্রেণি')).ok, 'rename class');
  const sb = await st.addSubject('c5', 'বাংলা'); assert(sb.ok, 'add subject to class 5');
  assert(!(await st.addSubject('c5', '  বাংলা ')).ok, 'duplicate subject (name-normalised) rejected');
  assert(!(await st.addSubject('c5', '')).ok, 'empty subject name rejected');
  const c1 = await st.addChapter(sb.id, 'প্রথম অধ্যায়'); const c2 = await st.addChapter(sb.id, 'দ্বিতীয় অধ্যায়'); const c3 = await st.addChapter(sb.id, 'তৃতীয় অধ্যায়');
  assert(c1.ok && c2.ok && c3.ok, 'add 3 chapters');
  assert(!(await st.addChapter(sb.id, 'প্রথম অধ্যায়')).ok, 'duplicate chapter rejected');
  let order = () => W.db.byIndex('chapters', 'subjectId', sb.id).then(l => l.sort((a, b) => a.order - b.order).map(x => x.title));
  assert((await order()).join() === 'প্রথম অধ্যায়,দ্বিতীয় অধ্যায়,তৃতীয় অধ্যায়', 'chapter order initial');
  await st.move('chapters', c3.id, -1);
  assert((await order()).join() === 'প্রথম অধ্যায়,তৃতীয় অধ্যায়,দ্বিতীয় অধ্যায়', 'move chapter up');
  assert((await st.move('chapters', c1.id, -1)).moved === false, 'moving first chapter up is a no-op');
  // rename subject, then import with the OLD name must NOT create a duplicate if name matches new one
  const sci = (await W.db.getAll('subjects')).find(x => x.name === 'বিজ্ঞান');
  assert((await st.renameSubject(sci.id, 'সাধারণ বিজ্ঞান')).ok, 'rename subject');
  const before = (await W.db.stats()).subjects;
  const imp = await W.db.importContent({ class: 8, subject: ' সাধারণ  বিজ্ঞান ', chapter: 'নমুনা অধ্যায় ৯', saq: [{ question: 'q?', answer: 'a' }] });
  assert(imp.ok && (await W.db.stats()).subjects === before, 'import matches renamed subject by name (no duplicate)');
  const imp2 = await W.db.importContent({ class: 8, subject: 'বিজ্ঞান', chapter: 'অন্য', saq: [{ question: 'q?', answer: 'a' }] });
  assert(imp2.ok && (await W.db.stats()).subjects === before + 1, 'old name now creates a separate subject');
  // impact + cascade delete
  await W.db.put('bookmarks', { id: 'ch:' + imp.chapterId, kind: 'chapter', refId: imp.chapterId, at: 1 });
  await W.db.put('progress', { id: imp.chapterId, chapterId: imp.chapterId, notesRead: true, mcqBest: 0, mcqTotal: 0, mcqAttempts: 0, lastOpened: 1 });
  const imp3 = await st.impact('subject', sci.id);
  assert(imp3.chapters === 5 && imp3.mcqs === 6 && imp3.saqs >= 4, 'impact counts (' + JSON.stringify(imp3) + ')');
  const dsub = await st.deleteSubject(sci.id);
  assert(dsub.ok, 'delete subject');
  const s2 = await W.db.stats();
  assert(s2.chapters === 4 && s2.subjects === 2 && s2.mcqs === 0 && s2.notes === 0 && s2.saqs === 1 && s2.activities === 0, 'cascade removed that subject only; the separate old-name subject (1 chapter, 1 SAQ) and class 5 chapters remain (' + JSON.stringify(s2) + ')');
  assert((await W.db.getAll('progress')).length === 0 && (await W.db.getAll('bookmarks')).length === 0, 'progress and bookmarks cleaned up');
  const dcl = await st.deleteClass('c5'); const s3 = await W.db.stats();
  assert(dcl.ok && s3.chapters === 1 && !(await W.db.get('classes', 'c5')), 'delete class removes its subjects/chapters');
  assert(!(await st.deleteChapter('nope')).ok, 'deleting missing chapter reports error');

  // ---- Phase 8: parseJson / preview / exportChapter ----
  const pj = W.db.parseJson;
  assert(!pj('').ok && !pj('   ').ok, 'empty text rejected');
  const p8_bad = pj('{\n "class": 8,\n "subject": "x",,\n}');
  assert(!p8_bad.ok && /গঠনে ভুল/.test(p8_bad.error), 'syntax error reported in Bengali: ' + p8_bad.error);
  assert(pj('﻿{"class":8}').ok, 'BOM tolerated');
  assert(pj('[]').ok === false, 'empty list rejected');
  assert(pj('[{"a":1},{"b":2}]').items.length === 2, 'array of chapters accepted');
  const p8_grp = pj('{"class":8,"subject":"গণিত","chapters":[{"chapter":"এক"},{"chapter":"দুই","subject":"অন্য"}]}');
  assert(p8_grp.ok && p8_grp.items[0].class === 8 && p8_grp.items[0].subject === 'গণিত' && p8_grp.items[1].subject === 'অন্য', '{chapters:[]} inherits class/subject');
  assert(!pj('x'.repeat(5 * 1024 * 1024 + 1)).ok, 'over 5MB rejected');
  const pv0 = await W.db.preview({ class: 8, subject: 'নতুন বিষয় ক', chapter: 'অধ্যায় ক', notes: [{ heading: 'ক', content: 'খ' }, { heading: ' ক ', content: 'গ' }], mcq: [{ question: 'q?', options: ['a', 'b', 'c', 'd'], answer: 'a' }] });
  assert(pv0.ok && pv0.newSubject && pv0.newChapter && !pv0.newClass && pv0.counts.notes.add === 1 && pv0.counts.notes.dup === 1 && pv0.adds === 2, 'preview: new subject/chapter; in-file duplicate heading counted');
  const p8_before = await W.db.stats();
  assert((await W.db.stats()).subjects === p8_before.subjects, 'preview wrote nothing');
  const pv1 = await W.db.preview({ class: 12, subject: 'x', chapter: 'y' });
  assert(pv1.ok && pv1.newClass && pv1.warnings.length === 2, 'preview: class outside 5-10 warns; empty chapter warns');
  const pv2 = await W.db.preview({ class: 8, subject: 'x', chapter: 'y', mcq: [{ question: 'q', options: ['a', 'a', 'c', 'd'], answer: 'z' }] });
  assert(!pv2.ok && pv2.errors.length >= 1, 'preview returns validation errors');
  const p8_imp = await W.db.importContent({ class: 8, subject: 'নতুন বিষয় ক', chapter: 'অধ্যায় ক', title: 'শিরোনাম', notes: [{ heading: 'ক', content: 'খ' }], mcq: [{ question: 'q?', options: ['a', 'b', 'c', 'd'], answer: 'b', explanation: 'e' }], saq: [{ question: 's', answer: 't' }], activities: [{ question: 'act', answer: 'z' }] });
  const pv3 = await W.db.preview({ class: 8, subject: 'নতুন বিষয় ক', chapter: 'অধ্যায় ক', notes: [{ heading: 'ক', content: 'খ' }, { heading: 'নতুন', content: 'গ' }] });
  assert(p8_imp.ok && !pv3.newChapter && pv3.counts.notes.dup === 1 && pv3.counts.notes.add === 1, 'preview after import detects existing content as duplicate');
  const p8_ex = await W.db.exportChapter(p8_imp.chapterId);
  assert(p8_ex.class === 8 && p8_ex.subject === 'নতুন বিষয় ক' && p8_ex.chapter === 'অধ্যায় ক' && p8_ex.title === 'শিরোনাম' && p8_ex.mcq[0].answer === 'b' && p8_ex.saq.length === 1 && p8_ex.activities.length === 1 && !('id' in p8_ex.notes[0]), 'export gives standard JSON without internal ids');
  assert(W.db.validate(p8_ex).length === 0, 'exported JSON passes validation');
  assert((await W.db.exportChapter('nope')) === null, 'export of missing chapter -> null');
  const p8_rt = await W.db.importContent(p8_ex);
  assert(p8_rt.ok && p8_rt.counts.mcqs.added === 0 && p8_rt.counts.mcqs.skipped === 1 && !p8_rt.newChapter, 'export -> import round trip is all-duplicate');

  // ---- Phase 12: backup / restore ----
  const p12 = {};
  const p12_subA = await W.db.struct.addSubject('c7', 'ব্যাকআপ বিষয় A'); const p12_subB = await W.db.struct.addSubject('c7', 'ব্যাকআপ বিষয় B');
  const p12_chA = await W.db.struct.addChapter(p12_subA.id, { label: 'বা-অধ্যায় ১', title: 'ব্যাকআপ' });
  await W.db.content.add('notes', p12_chA.id, { heading: 'ব্যাক নোট', content: 'লেখা' });
  await W.db.content.add('mcqs', p12_chA.id, { question: 'ব্যাক প্রশ্ন?', options: ['১', '২', '৩', '৪'], answer: '২', explanation: '' });
  const p12_pdfBytes = toAB('%PDF-1.4\nbackup test bytes ' + 'x'.repeat(5000));
  const p12_pd = await W.db.pdfs.add({ name: 'ব্যাক.pdf', buffer: p12_pdfBytes }, { classId: 'c7', subjectId: p12_subA.id, chapterId: p12_chA.id });
  assert(p12_pd.ok, 'phase12 setup pdf: ' + JSON.stringify(p12_pd));
  await W.db.put('images', { id: 'logo', kind: 'logo', data: 'data:image/png;base64,AAAA', w: 1, h: 1, size: 20, updated: 1 });
  W.ls.set('brand', { name: 'ব্যাকআপ-নাম' }); W.ls.set('adminHash', 'SECRET-HASH-VALUE');
  const p12_full = await W.db.exportBackup({ scope: { type: 'all' }, pdfs: true, images: true, progress: true, settings: true });
  assert(p12_full.ok && p12_full.backup.format === 'wbbse-smart-study-backup' && p12_full.backup.version === 1 && p12_full.backup.counts.pdfdata === p12_full.backup.counts.pdfs && p12_full.backup.counts.pdfs >= 1, 'p12_full backup built with pdf bytes');
  const p12_fullTxt = JSON.stringify(p12_full.backup);
  assert(!/SECRET-HASH-VALUE|adminHash/.test(p12_fullTxt), 'backup never contains the admin password hash');
  assert(p12_full.backup.settings.brand.name === 'ব্যাকআপ-নাম', 'settings included');
  const p12_re = JSON.parse(p12_fullTxt);
  const p12_v0 = await W.db.validateBackup(p12_re);
  assert(p12_v0.ok && p12_v0.info.existing.subjects === p12_v0.info.counts.subjects, 'valid backup; everything already exists');
  const p12_noPdf = await W.db.exportBackup({ scope: { type: 'all' }, pdfs: false, images: false, progress: false });
  assert(p12_noPdf.backup.counts.pdfs === 0 && p12_noPdf.backup.counts.images === 0 && p12_noPdf.backup.counts.progress === 0 && (await W.db.validateBackup(p12_noPdf.backup)).ok, 'backup without pdf/images/progress is valid');
  // invalid files
  assert(!(await W.db.validateBackup({ hello: 1 })).ok && /ব্যাকআপ ফাইল নয়/.test((await W.db.validateBackup({ hello: 1 })).errors[0]), 'foreign JSON rejected');
  assert(!(await W.db.validateBackup(Object.assign({}, p12_re, { version: 9 }))).ok, 'future version rejected');
  const p12_brk = JSON.parse(p12_fullTxt); p12_brk.data.chapters[0].subjectId = 'nope-subject';
  assert(!(await W.db.validateBackup(p12_brk)).ok, 'dangling reference rejected');
  const p12_b64bad = JSON.parse(p12_fullTxt); p12_b64bad.data.pdfdata[0].b64 = '***not base64***';
  assert(!(await W.db.validateBackup(p12_b64bad)).ok, 'invalid base64 rejected');
  const p12_mq = JSON.parse(p12_fullTxt); p12_mq.data.mcqs[0].options = 'abc';
  assert(!(await W.db.validateBackup(p12_mq)).ok, 'malformed MCQ rejected');
  const p12_nodata = JSON.parse(p12_fullTxt); p12_nodata.data.pdfdata = [];
  assert(!(await W.db.validateBackup(p12_nodata)).ok, 'pdf listed but bytes missing -> rejected');
  const p12_dup = JSON.parse(p12_fullTxt); p12_dup.data.notes.push(p12_dup.data.notes[0]);
  assert(!(await W.db.validateBackup(p12_dup)).ok, 'duplicate ids rejected');
  const p12_rr = await W.db.restoreBackup(p12_brk, { mode: 'replace' });
  assert(!p12_rr.ok && (await W.db.getAll('subjects')).length > 0, 'invalid backup restore changes nothing (even in replace mode)');
  // merge restore into modified state
  await W.db.struct.deleteSubject(p12_subA.id);
  assert(!(await W.db.getAll('subjects')).some(x => x.id === p12_subA.id), 'setup: subject deleted');
  const p12_extraSub = await W.db.struct.addSubject('c7', 'ব্যাকআপের পরে যোগ');
  const p12_m1 = await W.db.restoreBackup(p12_re, { mode: 'merge' });
  assert(p12_m1.ok && (await W.db.getAll('subjects')).some(x => x.id === p12_subA.id) && (await W.db.getAll('subjects')).some(x => x.id === p12_extraSub.id), 'merge restores deleted subject and keeps newer ones');
  const p12_gotPdf = await W.db.pdfs.getData(p12_pd.id);
  assert(p12_gotPdf && p12_gotPdf.byteLength === p12_pdfBytes.byteLength && Buffer.from(p12_gotPdf).equals(Buffer.from(p12_pdfBytes)), 'PDF bytes restored byte-for-byte');
  assert((await W.db.byIndex('notes', 'chapterId', p12_chA.id)).length === 1 && (await W.db.byIndex('mcqs', 'chapterId', p12_chA.id)).length === 1, 'notes and MCQs restored');
  const p12_m2 = await W.db.restoreBackup(p12_re, { mode: 'merge' });
  assert(p12_m2.ok && p12_m2.added.subjects === 0 && p12_m2.updated.subjects > 0 && (await W.db.byIndex('notes', 'chapterId', p12_chA.id)).length === 1, 'merge twice is idempotent (no duplicates)');
  // replace restore
  const p12_rep = await W.db.restoreBackup(p12_re, { mode: 'replace', settings: true });
  assert(p12_rep.ok && !(await W.db.getAll('subjects')).some(x => x.id === p12_extraSub.id) && (await W.db.getAll('subjects')).some(x => x.id === p12_subA.id), 'replace (all) removes content added after the backup');
  const p12_gp2 = await W.db.pdfs.getData(p12_pd.id); assert(p12_gp2 && p12_gp2.byteLength === p12_pdfBytes.byteLength, 'pdf present after p12_full replace');
  assert((await W.db.getAll('classes')).length >= 6, 'classes 5-10 still present after replace');
  W.ls.set('brand', { name: 'বদলানো' }); await W.db.restoreBackup(p12_re, { mode: 'merge', settings: true });
  assert(W.ls.get('brand', {}).name === 'ব্যাকআপ-নাম' && W.ls.get('adminHash', '') === 'SECRET-HASH-VALUE', 'settings restored on request; admin password untouched');
  W.ls.set('brand', { name: 'বদলানো' }); await W.db.restoreBackup(p12_re, { mode: 'merge', settings: false });
  assert(W.ls.get('brand', {}).name === 'বদলানো', 'settings not restored unless asked');
  // scoped: subject and class
  const p12_sb = await W.db.exportBackup({ scope: { type: 'subject', id: p12_subA.id }, pdfs: true, images: false, progress: false });
  assert(p12_sb.ok && p12_sb.backup.counts.subjects === 1 && p12_sb.backup.counts.chapters === 1 && p12_sb.backup.counts.pdfs === 1 && p12_sb.backup.counts.classes === 1 && !p12_sb.backup.settings, 'subject backup contains only that subject');
  const p12_cb = await W.db.exportBackup({ scope: { type: 'class', id: 'c7' }, pdfs: true, images: false, progress: false });
  assert(p12_cb.ok && p12_cb.backup.counts.subjects >= 2 && p12_cb.backup.data.subjects.every(x => x.classId === 'c7'), 'class backup contains only that class');
  assert(!(await W.db.exportBackup({ scope: { type: 'subject', id: 'zzz' } })).ok, 'backup of missing subject -> error');
  const p12_sbTxt = JSON.parse(JSON.stringify(p12_sb.backup));
  await W.db.content.add('notes', p12_chA.id, { heading: 'পরে-যোগ-নোট', content: 'x' });
  const p12_sr = await W.db.restoreBackup(p12_sbTxt, { mode: 'replace' });
  assert(p12_sr.ok && (await W.db.byIndex('notes', 'chapterId', p12_chA.id)).length === 1 && (await W.db.getAll('subjects')).some(x => x.id === p12_subB.id), 'subject replace resets that subject only (other subjects untouched)');
  const p12_crt = await W.db.restoreBackup(JSON.parse(JSON.stringify(p12_cb.backup)), { mode: 'replace' });
  assert(p12_crt.ok && (await W.db.getAll('subjects')).filter(x => x.classId === 'c7').length === p12_cb.backup.counts.subjects, 'class replace: class 7 matches the backup (later subject removed)');
  assert((await W.db.getAll('subjects')).some(x => x.classId === 'c8'), 'class replace left other classes alone');
  const p12_scopeMerge = await W.db.restoreBackup(p12_sbTxt, { mode: 'merge' });
  assert(p12_scopeMerge.ok, 'subject backup can be merged into a database that lacks nothing');
  // backup restored into an EMPTY database (p12_fresh phone): classes only
  for (const k of ['subjects', 'chapters', 'notes', 'mcqs', 'saqs', 'activities', 'pdfs', 'pdfdata', 'images', 'bookmarks', 'progress']) await W.db.clear(k);
  const p12_fresh = await W.db.restoreBackup(p12_re, { mode: 'merge' });
  assert(p12_fresh.ok && (await W.db.getAll('pdfs')).length === p12_re.data.pdfs.length && (await W.db.getAll('subjects')).length === p12_re.data.subjects.length, 'restore into an empty database brings everything back');
  const p12_gp3 = await W.db.pdfs.getData(p12_pd.id); assert(p12_gp3 && Buffer.from(p12_gp3).equals(Buffer.from(p12_pdfBytes)), 'PDF bytes intact after p12_fresh restore');

  // ---- admin auth ----
  const PW = process.env.WSS_INITIAL_PW; if (!PW) { console.error('WSS_INITIAL_PW env দাও'); process.exit(2); }
  const U = 'prithwish.admin';
  W.ls.set('adminAuth', null); W.ls.set('adminLock', null); W.auth.sessionEnd();
  assert(W.auth.isInitial(), 'initial account exists before any change');
  assert(W.auth.info.user === U && W.auth.info.role === 'Super Administrator' && W.auth.info.name === 'Prithwish Bhusan Mahato (96)', 'account details');
  assert(!(await W.auth.check('admin123')) && !(await W.auth.check('')), 'old default / blank password rejected');
  assert(!(await W.auth.login(U, 'wrong')).ok, 'wrong password rejected');
  assert(!(await W.auth.login('someone', PW)).ok, 'wrong username rejected even with right password');
  assert(!W.auth.sessionValid(), 'no session after failed logins');
  assert((await W.auth.login(' Prithwish.Admin ', PW)).ok, 'initial credentials log in (username case/space tolerant)');
  assert(W.auth.sessionValid(), 'session valid after login');
  W.auth.sessionEnd(); assert(!W.auth.sessionValid(), 'logout ends session');
  // lockout after 5 failures
  W.ls.set('adminLock', null);
  for (let i = 0; i < 5; i++) await W.auth.login(U, 'bad' + i);
  assert(W.auth.lockLeft() > 0, 'locked after 5 wrong attempts');
  const lk = await W.auth.login(U, PW); assert(!lk.ok && lk.locked > 0, 'correct password refused while locked');
  W.ls.set('adminLock', null);
  // change password
  assert(!(await W.auth.change('nope', 'NewPass#2026')).ok, 'change refused with wrong current password');
  assert(!(await W.auth.change(PW, 'short')).ok, 'short new password refused');
  assert(!(await W.auth.change(PW, PW)).ok, 'same password refused');
  const ch = await W.auth.change(PW, 'NewPass#2026');
  assert(ch.ok, 'password change ok');
  assert(!W.auth.isInitial(), 'no longer initial');
  assert(await W.auth.check('NewPass#2026') && !(await W.auth.check(PW)), 'new password active, old rejected');
  assert((await W.auth.login(U, 'NewPass#2026')).ok, 'login with new password');
  const raw = JSON.stringify(W.ls.get('adminAuth')); assert(!raw.includes('NewPass#2026') && !raw.includes(PW), 'stored record has no plain-text password');
  const src = require('fs').readFileSync('js/db.js', 'utf8') + require('fs').readFileSync('js/app.js', 'utf8') + require('fs').readFileSync('tests/README.md', 'utf8');
  assert(!src.includes(PW) && !src.includes('admin123'), 'initial password not present anywhere in sources');
  // pure-JS SHA-256 gives the same hash as WebCrypto (for http hosting without crypto.subtle)
  const real = global.crypto; Object.defineProperty(global, 'crypto', { value: {}, configurable: true });
  W.ls.set('adminAuth', null);
  assert(await W.auth.check(PW), 'initial password verifies with pure-JS fallback (no crypto.subtle)');
  Object.defineProperty(global, 'crypto', { value: real, configurable: true });
  // ---- গতিশীল ক্লাস (৫–১২, ১৩+), চালু/বন্ধ, মাইগ্রেশন ----
  {
    const st = W.db.struct, cn = async () => (await W.db.getAll('classes')).map(c => c.number).sort((a, b) => a - b);
    const nums = await cn();
    assert([6,7,8,9,10].every(n => nums.includes(n)), 'existing classes 6–10 are present (5 was deleted by an earlier test)');
    await st.addClass(12, '');                                                     // ১১ আগেই অন্য টেস্টে যোগ/মোছা হতে পারে
    const c13 = await st.addClass(13, 'ক্লাস ১৩ (ভবিষ্যৎ)'); assert(c13.ok && c13.id === 'c13', 'class 13 (future) can be added without code change');
    assert(!(await st.addClass(14, 'ক্লাস ১৩ (ভবিষ্যৎ)')).ok, 'duplicate class NAME rejected');
    assert(!(await st.renameClass('c12', 'ক্লাস ১৩ (ভবিষ্যৎ)')).ok, 'rename to an existing class name rejected');
    const c12 = (await W.db.getAll('classes')).find(c => c.id === 'c12'); assert(c12 && c12.active === true && c12.number === 12, 'new class stored with active:true');
    const sub12 = await st.addSubject('c12', 'পদার্থবিদ্যা'); assert(sub12.ok, 'subject under class 12');
    const ch12 = await st.addChapter(sub12.id, 'গতিবিদ্যা', 1); assert(ch12.ok, 'chapter under that subject');
    const imp12 = await W.db.importContent({ class: 12, subject: 'পদার্থবিদ্যা', chapter: 'গতিবিদ্যা', notes: [{ heading: 'বেগ', content: 'সময়ের সাথে সরণের হার' }], mcqs: [{ question: 'বেগের একক?', options: ['m/s', 'kg', 'N', 'J'], answer: 0 }] });
    assert(imp12.ok, 'JSON import into class 12 works');
    const imp14 = await W.db.importContent({ class: 14, subject: 'ভবিষ্যৎ', chapter: 'প্রথম', notes: [{ heading: 'ক', content: 'খ' }] });
    assert(imp14.ok && (await cn()).includes(14), 'JSON import auto-creates a never-seen class (14) as active');
    assert(!(await W.db.importContent({ class: 100, subject: 'x', chapter: 'y', notes: [{ heading: 'ক', content: 'খ' }] })).ok && !(await W.db.importContent({ class: 0, subject: 'x', chapter: 'y', notes: [{ heading: 'ক', content: 'খ' }] })).ok, 'import rejects class 0 and 100 with an error');
    const tg = await st.setClassActive('c12', false); assert(tg.ok && tg.active === false && (await W.db.getAll('classes')).find(c => c.id === 'c12').active === false, 'class can be deactivated');
    assert((await W.db.getAll('chapters')).some(x => x.classId === 'c12') && (await W.db.getAll('notes')).length > 0, 'deactivating keeps all content');
    assert(!(await st.setClassActive('c999', true)).ok, 'activating a missing class is an error');
    await st.setClassActive('c12', true);
    // মাইগ্রেশন: active ছাড়া পুরোনো রেকর্ড
    const old = (await W.db.getAll('classes')).find(c => c.id === 'c7'); delete old.active; await W.db.put('classes', old);
    assert((await W.db.getAll('classes')).find(c => c.id === 'c7').active === undefined, 'legacy class row without "active" (setup)');
    await st.ensureFlags(); assert((await W.db.getAll('classes')).find(c => c.id === 'c7').active === true, 'migration sets legacy rows to active:true');
    const before = JSON.stringify((await W.db.getAll('chapters')).map(x => x.id).sort()); await st.ensureFlags(); assert(JSON.stringify((await W.db.getAll('chapters')).map(x => x.id).sort()) === before, 'migration is idempotent and touches no content');
    // ব্যাকআপে active থাকে; রিস্টোরে বজায়
    await st.setClassActive('c13', false);
    const bk = await W.db.exportBackup({ scope: { type: 'all' }, pdfs: false, images: false, progress: false, settings: false });
    assert(bk.ok && bk.backup.data.classes.find(c => c.id === 'c13').active === false, 'backup carries the active flag');
    await st.deleteClass('c13'); assert(!(await cn()).includes(13), 'class 13 deleted');
    const rs = await W.db.restoreBackup(bk.backup, 'merge'); assert(rs.ok && (await W.db.getAll('classes')).find(c => c.id === 'c13') && (await W.db.getAll('classes')).find(c => c.id === 'c13').active === false, 'restore brings the class back with its (inactive) state');
    await st.deleteClass('c13');
  }
  // ---- লগইন সংকট-মেরামত: পুরোনো অবস্থা, তালা, রিকভারি ----
  const RC = process.env.WSS_RECOVERY_CODE;
  W.ls.set('adminAuth', null); W.ls.set('adminLock', null); W.auth.sessionEnd();
  W.ls.set('adminAuth', { salt: 'oldsalt', hash: 'a'.repeat(64), changed: 1 });   // পুরোনো সংস্করণের রেকর্ড (v নেই)
  assert(W.auth.isInitial() && await W.auth.check(PW), 'legacy password record (no version) is discarded → initial password works again');
  assert(W.ls.get('adminAuth', null) === null, 'legacy record cleaned from storage');
  W.ls.set('adminLock', { n: 3, until: Date.now() + 10 * 3600 * 1000 });          // ভাঙা/ভবিষ্যতের তালা
  assert(W.auth.lockLeft() === 0 && W.ls.get('adminLock', null) === null, 'absurd lock (hours) is cleared, valid login not blocked');
  assert((await W.auth.login(U, PW)).ok, 'login works after cleaning stale state'); W.auth.sessionEnd();
  W.ls.set('adminLock', null);
  for (let i = 0; i < 4; i++) await W.auth.login(U, 'x' + i);
  const lk0 = W.ls.get('adminLock'); lk0.last = Date.now() - 11 * 60000; W.ls.set('adminLock', lk0);   // ১১ মিনিট আগের ভুল
  await W.auth.login(U, 'x9'); assert(W.auth.lockLeft() === 0 && W.ls.get('adminLock').n === 1, 'old failures decay (11 min ago do not count toward lockout)');
  W.ls.set('adminLock', null);
  for (let i = 0; i < 5; i++) await W.auth.login(U, 'y' + i);
  const lk1 = W.auth.lockLeft(); assert(lk1 > 0 && lk1 <= 60, 'lockout lasts at most 60 s: ' + lk1);
  const l2 = W.ls.get('adminLock'); l2.until = Date.now() - 1; W.ls.set('adminLock', l2);
  assert(W.auth.lockLeft() === 0 && (await W.auth.login(U, PW)).ok, 'lock expires and right password then works'); W.auth.sessionEnd();
  assert((await W.auth.login(U, PW + ' ')).ok, 'initial password tolerates a trailing space typed by the phone keyboard'); W.auth.sessionEnd();
  const ch2 = await W.auth.change(PW, 'My#NewPass77'); assert(ch2.ok && W.ls.get('adminAuth').v === 2, 'change stores a versioned record');
  assert(!(await W.auth.check('My#NewPass77 ')), 'trailing space NOT tolerated for a user-chosen password'); W.auth.sessionEnd();
  if (RC) {
    W.ls.set('adminLock', null);
    assert(!(await W.auth.recover('wrong-code', 'AnotherPass88')).ok && !W.auth.sessionValid(), 'wrong recovery code refused');
    assert(!(await W.auth.recover(RC, 'short')).ok, 'recovery: short new password refused');
    for (let i = 0; i < 5; i++) await W.auth.recover('bad' + i, 'AnotherPass88');
    assert(W.auth.lockLeft() > 0 && !(await W.auth.recover(RC, 'AnotherPass88')).ok, 'recovery attempts share the lockout');
    W.ls.set('adminLock', null);
    const rv = await W.auth.recover(' ' + RC.toUpperCase() + ' ', 'AnotherPass88'); assert(rv.ok && W.auth.sessionValid(), 'correct recovery code (case/space tolerant) sets a new password and logs in');
    assert(await W.auth.check('AnotherPass88') && !(await W.auth.check('My#NewPass77')) && !(await W.auth.check(PW)), 'after recovery only the new password works');
    assert(!JSON.stringify(W.ls.get('adminAuth')).includes('AnotherPass88') && !require('fs').readFileSync('js/db.js', 'utf8').includes(RC), 'recovery code is not in the source and password not stored in plain text');
    W.auth.sessionEnd(); W.ls.set('adminAuth', null);
  }
  assert(W.bn(2026) === '২০২৬', 'Bengali numerals');
})();
