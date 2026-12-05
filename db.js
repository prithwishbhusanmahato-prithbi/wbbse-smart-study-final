/* WBBSE Smart Study — ডেটাবেস লেয়ার
   IndexedDB ব্যবহার করে। IndexedDB না পেলে সাময়িক (memory) মোডে চলে।
   সব স্ক্রিন এই ফাইলের W.db / W.ls / W.auth ব্যবহার করে। */
(function (g) {
  'use strict';
  var W = g.WSS = g.WSS || {};

  var DB_NAME = 'wbbse-smart-study';
  var DB_VERSION = 4;
  var SCHEMA = {
    classes: { indexes: [] },
    subjects: { indexes: ['classId'] },
    chapters: { indexes: ['classId', 'subjectId'] },
    notes: { indexes: ['chapterId'] },
    mcqs: { indexes: ['chapterId'] },
    saqs: { indexes: ['chapterId'] },
    activities: { indexes: ['chapterId'] },
    pdfs: { indexes: ['chapterId'] },
    pdfdata: { indexes: [] },
    chunks: { indexes: ['pdfId'] },
    packs: { indexes: [] },           /* “বুক প্যাক” (হোস্ট করা বা ফাইল থেকে আনা বইয়ের সূচি)-এর তথ্য */   /* AI Ask Your Book: বই থেকে বের করা লেখার টুকরো */
    images: { indexes: [] },
    bookmarks: { indexes: [] },
    progress: { indexes: [] },
    meta: { indexes: [] }
  };

  /* ---------- ছোট সহায়ক ফাংশন ---------- */
  var BN_DIGITS = '০১২৩৪৫৬৭৮৯';
  W.bn = function (n) {
    return String(n).replace(/\d/g, function (d) { return BN_DIGITS[+d]; });
  };

  function hash(s) {
    s = String(s).trim().toLowerCase();
    var h = 5381;
    for (var i = 0; i < s.length; i++) { h = ((h << 5) + h + s.charCodeAt(i)) | 0; }
    return (h >>> 0).toString(36);
  }
  W.hash = hash;

  /* ---------- LocalStorage (ছোট সেটিংসের জন্য) ---------- */
  var memLS = {};
  W.ls = {
    get: function (k, d) {
      try {
        var v = g.localStorage.getItem('wss.' + k);
        return v === null ? d : JSON.parse(v);
      } catch (e) { return k in memLS ? memLS[k] : d; }
    },
    set: function (k, v) {
      memLS[k] = v;
      try { g.localStorage.setItem('wss.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ }
    }
  };

  /* ---------- IndexedDB ব্যাকএন্ড ---------- */
  function openIdb() {
    return new Promise(function (res, rej) {
      var r = g.indexedDB.open(DB_NAME, DB_VERSION);
      r.onupgradeneeded = function () {
        var db = r.result;
        Object.keys(SCHEMA).forEach(function (name) {
          if (db.objectStoreNames.contains(name)) return;
          var os = db.createObjectStore(name, { keyPath: 'id' });
          SCHEMA[name].indexes.forEach(function (ix) { os.createIndex(ix, ix); });
        });
      };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
      r.onblocked = function () { rej(new Error('blocked')); };
    });
  }

  function makeIdb(db) {
    function run(store, mode, fn) {
      return new Promise(function (res, rej) {
        var t = db.transaction(store, mode);
        var os = t.objectStore(store);
        var out;
        var rq = fn(os);
        if (rq) rq.onsuccess = function () { out = rq.result; };
        t.oncomplete = function () { res(out); };
        t.onerror = t.onabort = function () { rej(t.error || new Error('transaction failed')); };
      });
    }
    return {
      mode: 'indexeddb',
      getAll: function (s) { return run(s, 'readonly', function (os) { return os.getAll(); }); },
      get: function (s, id) { return run(s, 'readonly', function (os) { return os.get(id); }); },
      put: function (s, o) { return run(s, 'readwrite', function (os) { return os.put(o); }); },
      putMany: function (s, arr) {
        if (!arr.length) return Promise.resolve();
        return run(s, 'readwrite', function (os) { arr.forEach(function (o) { os.put(o); }); });
      },
      del: function (s, id) { return run(s, 'readwrite', function (os) { return os.delete(id); }); },
      byIndex: function (s, ix, v) { return run(s, 'readonly', function (os) { return os.index(ix).getAll(v); }); },
      clear: function (s) { return run(s, 'readwrite', function (os) { return os.clear(); }); }
    };
  }

  /* ---------- সাময়িক (memory) ব্যাকএন্ড ---------- */
  function makeMem() {
    var data = {};
    Object.keys(SCHEMA).forEach(function (k) { data[k] = {}; });
    function vals(s) { return Object.keys(data[s]).map(function (k) { return data[s][k]; }); }
    return {
      mode: 'memory',
      getAll: function (s) { return Promise.resolve(vals(s)); },
      get: function (s, id) { return Promise.resolve(data[s][id]); },
      put: function (s, o) { data[s][o.id] = o; return Promise.resolve(); },
      putMany: function (s, arr) { arr.forEach(function (o) { data[s][o.id] = o; }); return Promise.resolve(); },
      del: function (s, id) { delete data[s][id]; return Promise.resolve(); },
      byIndex: function (s, ix, v) { return Promise.resolve(vals(s).filter(function (o) { return o[ix] === v; })); },
      clear: function (s) { data[s] = {}; return Promise.resolve(); }
    };
  }

  var be = null;
  var api = { mode: 'none' };

  /* ---------- JSON যাচাই (স্ট্যান্ডার্ড কাঠামো) ---------- */
  function isStr(x) { return typeof x === 'string' && x.trim().length > 0; }

  function validate(j) {
    var e = [];
    if (!j || typeof j !== 'object' || Array.isArray(j)) return ['JSON অবশ্যই একটি অবজেক্ট { } হতে হবে।'];
    if (!Number.isInteger(j.class) || j.class < 1 || j.class > MAX_CLASS) e.push('"class" একটি পূর্ণসংখ্যা (১–' + W.bn(MAX_CLASS) + ') হতে হবে (যেমন 8)।');
    if (!isStr(j.subject)) e.push('"subject" লেখা দরকার।');
    if (!isStr(j.chapter)) e.push('"chapter" লেখা দরকার।');
    ['notes', 'mcq', 'saq', 'activities'].forEach(function (k) {
      if (j[k] !== undefined && !Array.isArray(j[k])) e.push('"' + k + '" অবশ্যই একটি তালিকা [ ] হতে হবে।');
    });
    (Array.isArray(j.notes) ? j.notes : []).forEach(function (n, i) {
      if (!n || !isStr(n.heading) || !isStr(n.content)) e.push('notes[' + i + ']: "heading" ও "content" দরকার।');
    });
    (Array.isArray(j.mcq) ? j.mcq : []).forEach(function (q, i) {
      if (!q || !isStr(q.question)) { e.push('mcq[' + i + ']: "question" দরকার।'); return; }
      if (!Array.isArray(q.options) || q.options.length !== 4 || !q.options.every(isStr)) e.push('mcq[' + i + ']: ঠিক ৪টি "options" দরকার।');
      else if (q.options.indexOf(q.answer) < 0) e.push('mcq[' + i + ']: "answer" অবশ্যই options-এর একটির হুবহু সমান হতে হবে।');
    });
    ['saq', 'activities'].forEach(function (k) {
      (Array.isArray(j[k]) ? j[k] : []).forEach(function (q, i) {
        if (!q || !isStr(q.question) || !isStr(q.answer)) e.push(k + '[' + i + ']: "question" ও "answer" দরকার।');
      });
    });
    return e;
  }
  api.validate = validate;

  /* ---------- নাম মেলানো ও আইডি ---------- */
  function norm(x) { return String(x == null ? '' : x).trim().replace(/\s+/g, ' ').toLowerCase(); }
  async function uniqueId(store, base) {
    var id = base, n = 2;
    while (await be.get(store, id)) { id = base + '_' + n++; }
    return id;
  }
  async function findSubject(classId, name) {
    var list = await be.byIndex('subjects', 'classId', classId);
    return list.find(function (x) { return norm(x.name) === norm(name); }) || null;
  }
  async function findChapter(subjectId, text) {
    var list = await be.byIndex('chapters', 'subjectId', subjectId);
    var t = norm(text);
    return list.find(function (x) { return norm(x.label) === t || norm(x.title) === t; }) || null;
  }

  /* ---------- স্ট্যান্ডার্ড JSON ইমপোর্ট (Phase 8/9-এও ব্যবহার হবে) ---------- */
  async function importContent(j, opts) {
    opts = opts || {};
    var errors = validate(j);
    if (errors.length) return { ok: false, errors: errors };

    var cid = 'c' + j.class;
    if (!(await be.get('classes', cid))) {
      await be.put('classes', { id: cid, number: j.class, name: 'ক্লাস ' + W.bn(j.class), order: j.class, active: true });
    }
    var subjectRec = await findSubject(cid, j.subject);
    if (!subjectRec) {
      var sc = (await be.byIndex('subjects', 'classId', cid)).length;
      subjectRec = { id: await uniqueId('subjects', 's' + j.class + '_' + hash(j.subject)), classId: cid, name: j.subject.trim(), order: sc, sample: !!opts.sample };
      await be.put('subjects', subjectRec);
    }
    var sid = subjectRec.id;
    var chapterRec = await findChapter(sid, j.chapter);
    var newChapter = !chapterRec;
    if (newChapter) {
      var cc = (await be.byIndex('chapters', 'subjectId', sid)).length;
      chapterRec = {
        id: await uniqueId('chapters', sid + '_' + hash(j.chapter)), classId: cid, subjectId: sid, order: cc,
        title: (j.title || j.chapter).trim(), label: j.chapter.trim(),
        sample: !!opts.sample, updated: Date.now()
      };
      await be.put('chapters', chapterRec);
    }
    var chid = chapterRec.id;

    var counts = {};
    async function addAll(store, arr, keyFn, make) {
      var added = 0, skipped = 0, recs = [], have = {}, taken = {};
      (await be.byIndex(store, 'chapterId', chid)).forEach(function (x) { have[norm(keyFn(x))] = 1; });
      for (var i = 0; i < (arr || []).length; i++) {
        var it = arr[i], nk = norm(keyFn(it));
        if (have[nk]) { skipped++; continue; }
        have[nk] = 1;
        var id = await uniqueId(store, chid + '_' + store + '_' + hash(keyFn(it)));
        while (taken[id]) id += '_x';
        taken[id] = 1;
        var rec = make(it, id, i);
        rec.chapterId = chid;
        rec.order = i;
        rec.sample = !!opts.sample;
        recs.push(rec);
        added++;
      }
      await be.putMany(store, recs);
      counts[store] = { added: added, skipped: skipped };
    }
    await addAll('notes', j.notes, function (n) { return n.heading; }, function (n, id) { return { id: id, heading: n.heading, content: n.content }; });
    await addAll('mcqs', j.mcq, function (q) { return q.question; }, function (q, id) { return { id: id, question: q.question, options: q.options, answer: q.answer, explanation: q.explanation || '' }; });
    await addAll('saqs', j.saq, function (q) { return q.question; }, function (q, id) { return { id: id, question: q.question, answer: q.answer }; });
    await addAll('activities', j.activities, function (q) { return q.question; }, function (q, id) { return { id: id, question: q.question, answer: q.answer }; });

    return { ok: true, chapterId: chid, newChapter: newChapter, counts: counts };
  }
  api.importContent = importContent;

  /* ---------- JSON ফাইলের লেখা পড়া (পেস্ট ও ফাইল দুই ক্ষেত্রেই) ----------
     একটি অবজেক্ট, অবজেক্টের তালিকা [ ], অথবা { "chapters": [ ... ] } — তিনটিই চলে। */
  var MAX_JSON = 5 * 1024 * 1024;
  function parseJson(text) {
    text = String(text == null ? '' : text).replace(/^﻿/, '');
    if (!text.trim()) return { ok: false, error: 'লেখা খালি। JSON দাও।' };
    if (text.length > MAX_JSON) return { ok: false, error: 'ফাইল খুব বড় (সর্বোচ্চ ৫ MB)।' };
    var j;
    try { j = JSON.parse(text); } catch (err) {
      var msg = String(err && err.message || ''), m = /position (\d+)/.exec(msg), where = '';
      if (m) {
        var pos = +m[1], before = text.slice(0, pos), line = before.split('\n').length, col = pos - before.lastIndexOf('\n');
        where = ' (প্রায় ' + W.bn(line) + ' নম্বর লাইন, ' + W.bn(col) + ' নম্বর অক্ষরের কাছে)';
      }
      return { ok: false, error: 'JSON-এর গঠনে ভুল আছে' + where + '। কমা, কোটেশন ( " ) বা বন্ধনী { } [ ] ঠিক আছে কিনা দেখো।' };
    }
    var items;
    if (Array.isArray(j)) items = j;
    else if (j && typeof j === 'object' && Array.isArray(j.chapters)) {
      items = j.chapters.map(function (c) {
        if (!c || typeof c !== 'object') return c;
        var o = {}; Object.keys(c).forEach(function (k) { o[k] = c[k]; });
        if (o.class === undefined) o.class = j.class;
        if (o.subject === undefined) o.subject = j.subject;
        return o;
      });
    } else items = [j];
    if (!items.length) return { ok: false, error: 'তালিকাটি খালি — একটিও অধ্যায় নেই।' };
    if (items.length > 200) return { ok: false, error: 'একবারে সর্বোচ্চ ২০০টি অধ্যায় নেওয়া যায়।' };
    return { ok: true, items: items };
  }
  api.parseJson = parseJson;

  /* ---------- ইমপোর্টের আগে প্রিভিউ (কিছুই সংরক্ষণ করে না) ---------- */
  async function previewContent(j) {
    var errors = validate(j);
    if (errors.length) return { ok: false, errors: errors };
    var cid = 'c' + j.class, cls = await be.get('classes', cid);
    var sub = await findSubject(cid, j.subject);
    var ch = sub ? await findChapter(sub.id, j.chapter) : null;
    var out = { ok: true, classNum: j.class, subject: j.subject.trim(), chapter: j.chapter.trim(), newClass: !cls, newSubject: !sub, newChapter: !ch, counts: {}, warnings: [] };
    if (!cls) out.warnings.push('ক্লাস ' + W.bn(j.class) + ' আগে ছিল না; ইমপোর্টে নতুন ক্লাস হিসেবে যোগ হবে (চালু অবস্থায়)।');
    var map = [['notes', 'notes', function (n) { return n.heading; }], ['mcqs', 'mcq', function (q) { return q.question; }], ['saqs', 'saq', function (q) { return q.question; }], ['activities', 'activities', function (q) { return q.question; }]];
    for (var i = 0; i < map.length; i++) {
      var store = map[i][0], arr = j[map[i][1]] || [], keyFn = map[i][2], have = {}, add = 0, dup = 0;
      if (ch) (await be.byIndex(store, 'chapterId', ch.id)).forEach(function (x) { have[norm(keyFn(x))] = 1; });
      arr.forEach(function (it) { var k = norm(keyFn(it)); if (have[k]) dup++; else { have[k] = 1; add++; } });
      out.counts[store] = { total: arr.length, add: add, dup: dup };
    }
    var total = 0, adds = 0;
    Object.keys(out.counts).forEach(function (k) { total += out.counts[k].total; adds += out.counts[k].add; });
    out.total = total; out.adds = adds;
    if (!total) out.warnings.push('এই অধ্যায়ে নোট, MCQ, SAQ বা Activity কিছুই নেই।');
    else if (!adds) out.warnings.push('সবকিছুই আগে থেকে আছে — নতুন কিছু যোগ হবে না।');
    return out;
  }
  api.preview = previewContent;

  /* ---------- একটি অধ্যায়কে স্ট্যান্ডার্ড JSON হিসেবে বের করা ---------- */
  async function exportChapter(chid) {
    var ch = await be.get('chapters', chid);
    if (!ch) return null;
    var sub = await be.get('subjects', ch.subjectId), cls = await be.get('classes', ch.classId);
    function ord(a, b) { return (a.order || 0) - (b.order || 0); }
    async function rows(st) { return (await be.byIndex(st, 'chapterId', chid)).sort(ord); }
    var notes = await rows('notes'), mcqs = await rows('mcqs'), saqs = await rows('saqs'), acts = await rows('activities');
    return {
      class: cls ? cls.number : +String(ch.classId).slice(1),
      subject: sub ? sub.name : '',
      chapter: ch.label,
      title: ch.title,
      notes: notes.map(function (n) { return { heading: n.heading, content: n.content }; }),
      mcq: mcqs.map(function (q) { return { question: q.question, options: q.options, answer: q.answer, explanation: q.explanation || '' }; }),
      saq: saqs.map(function (q) { return { question: q.question, answer: q.answer }; }),
      activities: acts.map(function (q) { return { question: q.question, answer: q.answer }; })
    };
  }
  api.exportChapter = exportChapter;

  /* ---------- ব্যাকআপ ও রিস্টোর (ধাপ ১২) ----------
     ব্যাকআপ = একটি JSON ফাইল (PDF ও ছবি base64 হয়ে ভেতরে থাকে)। অ্যাডমিন পাসওয়ার্ডের হ্যাশ কখনো ব্যাকআপে যায় না। */
  var BK_FORMAT = 'wbbse-smart-study-backup', BK_VER = 1;
  var BK_STORES = ['classes', 'subjects', 'chapters', 'notes', 'mcqs', 'saqs', 'activities', 'pdfs', 'pdfdata', 'images', 'bookmarks', 'progress'];
  var BK_SETTINGS = ['brand', 'home', 'mcqCfg', 'fs', 'theme', 'days'];
  function toB64(buf) {
    var u = new Uint8Array(buf), s = '', n = 0x8000;
    for (var i = 0; i < u.length; i += n) s += String.fromCharCode.apply(null, u.subarray(i, i + n));
    return btoa(s);
  }
  function fromB64(str) {
    var b = atob(str), u = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u.buffer;
  }
  function inSet(set, v) { return Object.prototype.hasOwnProperty.call(set, v); }
  function idSet(rows) { var o = {}; rows.forEach(function (r) { o[r.id] = 1; }); return o; }

  async function exportBackup(o) {
    o = o || {};
    var sc = o.scope || { type: 'all' }, all = {};
    for (var i = 0; i < BK_STORES.length; i++) if (BK_STORES[i] !== 'pdfdata') all[BK_STORES[i]] = await be.getAll(BK_STORES[i]);
    var d = {};
    if (sc.type === 'all') { Object.keys(all).forEach(function (k) { d[k] = all[k]; }); }
    else {
      var sub = sc.type === 'subject' ? all.subjects.filter(function (s) { return s.id === sc.id; })[0] : null;
      var cid = sc.type === 'class' ? sc.id : (sub && sub.classId);
      var cl = all.classes.filter(function (c) { return c.id === cid; })[0];
      if (!cl || (sc.type === 'subject' && !sub)) return { ok: false, error: 'বাছা ক্লাস বা বিষয়টি পাওয়া যায়নি।' };
      d.classes = [cl];
      d.subjects = all.subjects.filter(function (s) { return sc.type === 'class' ? s.classId === cid : s.id === sc.id; });
      var sids = idSet(d.subjects);
      d.chapters = all.chapters.filter(function (c) { return inSet(sids, c.subjectId); });
      var chids = idSet(d.chapters);
      ['notes', 'mcqs', 'saqs', 'activities'].forEach(function (k) { d[k] = all[k].filter(function (r) { return inSet(chids, r.chapterId); }); });
      d.pdfs = all.pdfs.filter(function (f) { return sc.type === 'class' ? f.classId === cid : (f.subjectId === sc.id); });
      var refs = {}; Object.keys(chids).forEach(function (k) { refs[k] = 1; }); d.pdfs.forEach(function (f) { refs[f.id] = 1; });
      d.bookmarks = all.bookmarks.filter(function (b) { return inSet(refs, b.refId); });
      d.progress = all.progress.filter(function (p) { return inSet(chids, p.id); });
      d.images = all.images.filter(function (m) { return m.id === 'cls:' + cid || (m.id.indexOf('sub:') === 0 && inSet(sids, m.id.slice(4))); });
    }
    if (!o.pdfs) d.pdfs = [];
    d.pdfdata = [];
    for (var p = 0; p < d.pdfs.length; p++) {
      var row = await be.get('pdfdata', d.pdfs[p].id);
      if (!row || !row.data) return { ok: false, error: '“' + d.pdfs[p].name + '” PDF-এর ফাইল পাওয়া যায়নি; ব্যাকআপ অসম্পূর্ণ হতো।' };
      d.pdfdata.push({ id: d.pdfs[p].id, b64: toB64(row.data) });
    }
    if (!o.images) d.images = [];
    if (!o.progress) { d.bookmarks = []; d.progress = []; }
    var counts = {}; BK_STORES.forEach(function (k) { counts[k] = (d[k] || []).length; });
    var bk = { format: BK_FORMAT, version: BK_VER, created: new Date().toISOString(), scope: sc.type === 'all' ? { type: 'all' } : { type: sc.type, id: sc.id }, includes: { pdfs: !!o.pdfs, images: !!o.images, progress: !!o.progress, settings: false }, counts: counts, data: d };
    if (o.settings && sc.type === 'all') {
      bk.includes.settings = true; bk.settings = {};
      BK_SETTINGS.forEach(function (k) { var v = W.ls.get(k, undefined); if (v !== undefined) bk.settings[k] = v; });
    }
    return { ok: true, backup: bk };
  }
  api.exportBackup = exportBackup;

  var B64RE = /^[A-Za-z0-9+/]*={0,2}$/;
  function isStr(v) { return typeof v === 'string'; }
  var ROW_RULES = {
    classes: function (r) { return isStr(r.name); },
    subjects: function (r) { return isStr(r.name) && isStr(r.classId); },
    chapters: function (r) { return isStr(r.subjectId) && isStr(r.label); },
    notes: function (r) { return isStr(r.chapterId) && isStr(r.heading) && isStr(r.content); },
    mcqs: function (r) { return isStr(r.chapterId) && isStr(r.question) && Array.isArray(r.options) && r.options.length >= 2 && r.options.every(isStr) && isStr(r.answer); },
    saqs: function (r) { return isStr(r.chapterId) && isStr(r.question) && isStr(r.answer); },
    activities: function (r) { return isStr(r.chapterId) && isStr(r.question) && isStr(r.answer); },
    pdfs: function (r) { return isStr(r.name) && typeof r.size === 'number'; },
    pdfdata: function (r) { return isStr(r.b64) && B64RE.test(r.b64); },
    images: function (r) { return isStr(r.data) && /^data:image\//.test(r.data); },
    bookmarks: function () { return true; },
    progress: function () { return true; }
  };
  var BK_LBL = { classes: 'ক্লাস', subjects: 'বিষয়', chapters: 'অধ্যায়', notes: 'নোট', mcqs: 'MCQ', saqs: 'SAQ', activities: 'Activity', pdfs: 'PDF', pdfdata: 'PDF-ফাইল', images: 'ছবি', bookmarks: 'বুকমার্ক', progress: 'অগ্রগতি' };
  api.backupLabels = BK_LBL;

  async function validateBackup(bk) {
    var errs = [];
    function bad(m) { if (errs.length < 20) errs.push(m); }
    if (!bk || typeof bk !== 'object' || Array.isArray(bk)) return { ok: false, errors: ['এটি এই অ্যাপের ব্যাকআপ ফাইল নয়।'] };
    if (bk.format !== BK_FORMAT) return { ok: false, errors: ['এটি WBBSE Smart Study-র ব্যাকআপ ফাইল নয়। (কনটেন্ট JSON হলে “JSON ইমপোর্ট” ব্যবহার করো।)'] };
    if (bk.version !== BK_VER) return { ok: false, errors: ['এই ব্যাকআপের সংস্করণ (' + W.bn(bk.version) + ') এই অ্যাপ বুঝতে পারে না। অ্যাপ হালনাগাদ করো।'] };
    if (!bk.data || typeof bk.data !== 'object') return { ok: false, errors: ['ব্যাকআপে ডেটা অংশ নেই।'] };
    var sc = bk.scope && bk.scope.type;
    if (sc !== 'all' && sc !== 'class' && sc !== 'subject') return { ok: false, errors: ['ব্যাকআপের পরিধি (scope) বোঝা যায়নি।'] };
    var d = {}, seen = {};
    BK_STORES.forEach(function (k) {
      var arr = bk.data[k]; if (arr === undefined) arr = [];
      if (!Array.isArray(arr)) { bad('“' + BK_LBL[k] + '” অংশটি তালিকা নয়।'); d[k] = []; return; }
      d[k] = arr; seen[k] = {};
      arr.forEach(function (r, i) {
        if (!r || typeof r !== 'object' || !isStr(r.id) || !r.id || r.id.length > 200) { bad(BK_LBL[k] + ' #' + W.bn(i + 1) + ': id ঠিক নেই।'); return; }
        if (seen[k][r.id]) { bad(BK_LBL[k] + ': একই id দুবার (' + r.id + ')।'); return; }
        seen[k][r.id] = 1;
        if (!ROW_RULES[k](r)) bad(BK_LBL[k] + ' #' + W.bn(i + 1) + ' (' + r.id + '): গঠন ঠিক নেই।');
      });
    });
    var exC = idSet(await be.getAll('classes')), exS = idSet(await be.getAll('subjects')), exCh = idSet(await be.getAll('chapters'));
    var cs = seen.classes || {}, ss = seen.subjects || {}, chs = seen.chapters || {};
    d.subjects.forEach(function (r) { if (isStr(r.classId) && !inSet(cs, r.classId) && !inSet(exC, r.classId)) bad('বিষয় “' + r.name + '”-এর ক্লাস পাওয়া যায়নি।'); });
    d.chapters.forEach(function (r) { if (isStr(r.subjectId) && !inSet(ss, r.subjectId) && !inSet(exS, r.subjectId)) bad('অধ্যায় “' + r.label + '”-এর বিষয় পাওয়া যায়নি।'); });
    ['notes', 'mcqs', 'saqs', 'activities'].forEach(function (k) { d[k].forEach(function (r) { if (isStr(r.chapterId) && !inSet(chs, r.chapterId) && !inSet(exCh, r.chapterId)) bad(BK_LBL[k] + ' (' + r.id + ')-এর অধ্যায় পাওয়া যায়নি।'); }); });
    d.pdfs.forEach(function (r) {
      if (!inSet(seen.pdfdata || {}, r.id)) bad('PDF “' + r.name + '”-এর ফাইল ব্যাকআপে নেই।');
      if (r.chapterId && !inSet(chs, r.chapterId) && !inSet(exCh, r.chapterId)) bad('PDF “' + r.name + '”-এর অধ্যায় পাওয়া যায়নি।');
    });
    d.pdfdata.forEach(function (r) { if (!inSet(seen.pdfs || {}, r.id)) bad('PDF-ফাইল (' + r.id + ')-এর কোনো PDF তথ্য নেই।'); });
    if (bk.settings !== undefined && (typeof bk.settings !== 'object' || bk.settings === null || Array.isArray(bk.settings))) bad('সেটিংস অংশ ঠিক নেই।');
    if (errs.length) return { ok: false, errors: errs };
    var counts = {}; BK_STORES.forEach(function (k) { counts[k] = d[k].length; });
    var existing = {};
    for (var i = 0; i < BK_STORES.length; i++) { var k2 = BK_STORES[i]; if (k2 === 'pdfdata') continue; var have = idSet(await be.getAll(k2)); existing[k2] = d[k2].filter(function (r) { return inSet(have, r.id); }).length; }
    return { ok: true, errors: [], info: { created: bk.created, scope: bk.scope, includes: bk.includes || {}, counts: counts, existing: existing, hasSettings: !!bk.settings } };
  }
  api.validateBackup = validateBackup;

  async function restoreBackup(bk, o) {
    o = o || {};
    var v = await validateBackup(bk);
    if (!v.ok) return { ok: false, errors: v.errors };
    var d = bk.data, sc = bk.scope, mode = o.mode === 'replace' ? 'replace' : 'merge';
    var arr = function (k) { return d[k] || []; };
    if (mode === 'replace') {
      if (sc.type === 'all') {
        var wipe = ['subjects', 'chapters', 'notes', 'mcqs', 'saqs', 'activities', 'pdfs', 'pdfdata', 'chunks'];
        if (bk.includes && bk.includes.images) wipe.push('images');
        if (bk.includes && bk.includes.progress) { wipe.push('bookmarks'); wipe.push('progress'); }
        for (var w = 0; w < wipe.length; w++) await be.clear(wipe[w]);
      } else {
        var cid = sc.type === 'class' ? sc.id : (arr('classes')[0] || {}).id;
        var subs = sc.type === 'class' ? await be.byIndex('subjects', 'classId', cid) : [{ id: sc.id }];
        for (var s = 0; s < subs.length; s++) await api.struct.deleteSubject(subs[s].id);
        if (sc.type === 'class') {
          var cp = (await be.getAll('pdfs')).filter(function (f) { return f.classId === cid && !f.subjectId; });
          for (var q = 0; q < cp.length; q++) { await be.del('pdfs', cp[q].id); await be.del('pdfdata', cp[q].id); await clearChunks(cp[q].id); }
        }
      }
    }
    var added = {}, updated = {};
    var order = ['classes', 'subjects', 'chapters', 'notes', 'mcqs', 'saqs', 'activities', 'pdfs', 'images', 'bookmarks', 'progress'];
    try {
      for (var i = 0; i < order.length; i++) {
        var k = order[i], rows = arr(k);
        if (!rows.length) { added[k] = 0; updated[k] = 0; continue; }
        var have = idSet(await be.getAll(k)), up = rows.filter(function (r) { return inSet(have, r.id); }).length;
        await be.putMany(k, rows); added[k] = rows.length - up; updated[k] = up;
      }
      var pd = arr('pdfdata');
      for (var j = 0; j < pd.length; j++) await be.put('pdfdata', { id: pd[j].id, data: fromB64(pd[j].b64) });
      added.pdfdata = pd.length; updated.pdfdata = 0;
      if (o.settings && bk.settings && sc.type === 'all') BK_SETTINGS.forEach(function (key) { if (bk.settings[key] !== undefined) W.ls.set(key, bk.settings[key]); });
    } catch (e) {
      return { ok: false, errors: ['রিস্টোরের মাঝপথে সংরক্ষণ আটকে গেছে (ডিভাইসে জায়গা কম থাকতে পারে)। আবার চেষ্টা করো; “যোগ করো” মোডে আগের তথ্য নষ্ট হয় না।'], partial: true };
    }
    try { await api.books.fixStale(); } catch (e) { /* ঠিক আছে */ }
    try { await ensureClassFlags(); } catch (e2) { /* ঠিক আছে */ }
    return { ok: true, mode: mode, added: added, updated: updated };
  }
  api.restoreBackup = restoreBackup;

  /* ---------- প্রথমবার চালু হলে ক্লাস ৫–১০ ও নমুনা কনটেন্ট ----------
     SEED_VERSION বাড়ালে পুরনো নমুনা কনটেন্ট (sample:true) মুছে নতুন নমুনা বসে।
     অ্যাডমিনের নিজের যোগ করা কনটেন্টে হাত পড়ে না। */
  var SEED_VERSION = 2;
  var MAX_CLASS = 99;   /* ক্লাস ১–৯৯ — ১১, ১২, ১৩+ সবই অ্যাডমিন থেকে যোগ করা যায়, কোড বদলাতে হয় না */
  async function dropSampleContent() {
    var stores = ['notes', 'mcqs', 'saqs', 'activities'];
    for (var i = 0; i < stores.length; i++) {
      var rows = await be.getAll(stores[i]);
      for (var k = 0; k < rows.length; k++) if (rows[k].sample) await be.del(stores[i], rows[k].id);
    }
  }
  async function seedIfNeeded() {
    var m = await be.get('meta', 'seeded');
    if (m && m.version >= SEED_VERSION) return;
    if (!m) {
      for (var n = 5; n <= 10; n++) {
        await be.put('classes', { id: 'c' + n, number: n, name: 'ক্লাস ' + W.bn(n), order: n, active: true });
      }
    } else {
      await dropSampleContent();
    }
    var samples = Array.isArray(W.SAMPLE) ? W.SAMPLE : [];
    for (var i = 0; i < samples.length; i++) {
      var r = await importContent(samples[i], { sample: true });
      if (!r.ok) console.warn('Sample import failed', r.errors);
    }
    await be.put('meta', { id: 'seeded', version: SEED_VERSION, at: Date.now() });
  }
  api.reseed = seedIfNeeded;

  /* ---------- চালু করা ---------- */
  api.init = async function () {
    if (be) return be;
    try {
      if (!g.indexedDB) throw new Error('IndexedDB নেই');
      var db = await Promise.race([
        openIdb(),
        new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, 4000); })
      ]);
      be = makeIdb(db);
      await be.put('meta', { id: 'probe', at: Date.now() });
    } catch (err) {
      console.warn('IndexedDB ব্যবহার করা যায়নি, সাময়িক মোডে চলছে:', err && err.message);
      be = makeMem();
    }
    api.mode = be.mode;
    await seedIfNeeded();
    await ensureClassFlags();
    return be;
  };
  /* নিরাপদ মাইগ্রেশন: পুরোনো ক্লাস রেকর্ডে active নেই → চালু ধরা হয় ও লেখা হয়। কিছু মোছা/বদলানো হয় না; বারবার চালালেও একই। */
  async function ensureClassFlags() {
    var rows = await be.getAll('classes');
    for (var i = 0; i < rows.length; i++) if (typeof rows[i].active !== 'boolean') { rows[i].active = true; await be.put('classes', rows[i]); }
  }

  ['getAll', 'get', 'put', 'putMany', 'del', 'byIndex', 'clear'].forEach(function (m) {
    api[m] = function () { return be[m].apply(be, arguments); };
  });

  api.stats = async function () {
    var out = {};
    var map = { classes: 'classes', subjects: 'subjects', chapters: 'chapters', notes: 'notes', mcqs: 'mcqs', saqs: 'saqs', activities: 'activities', pdfs: 'pdfs', images: 'images' };
    var keys = Object.keys(map);
    var arrs = await Promise.all(keys.map(function (k) { return be.getAll(map[k]); }));
    keys.forEach(function (k, i) { out[k] = arrs[i].length; });
    out.pdfBytes = arrs[keys.indexOf('pdfs')].reduce(function (a, p) { return a + (p.size || 0); }, 0);
    out.usage = null;
    try {
      if (g.navigator && navigator.storage && navigator.storage.estimate) {
        var est = await navigator.storage.estimate();
        out.usage = est.usage;
        out.quota = est.quota;
      }
    } catch (e) { /* ignore */ }
    return out;
  };

  /* ---------- কাঠামো ব্যবস্থাপনা: ক্লাস / বিষয় / অধ্যায় ----------
     Phase 6-এর অ্যাডমিন প্যানেল এগুলো ব্যবহার করবে। মোছার আগে impact() দিয়ে
     কত কিছু মুছবে তা দেখানো যায়। মুছলে নিচের সব কনটেন্ট, অগ্রগতি ও বুকমার্কও যায়। */
  var CHILD_STORES = ['notes', 'mcqs', 'saqs', 'activities', 'pdfs'];
  var cleanName = function (x) { return String(x == null ? '' : x).trim().replace(/\s+/g, ' '); };
  var bad = function (msg) { return { ok: false, error: msg }; };

  async function removeChapterData(chid) {
    var gone = {};
    for (var i = 0; i < CHILD_STORES.length; i++) {
      var st = CHILD_STORES[i], rows = await be.byIndex(st, 'chapterId', chid);
      for (var k = 0; k < rows.length; k++) { gone[rows[k].id] = 1; await be.del(st, rows[k].id); if (st === 'pdfs') { await be.del('pdfdata', rows[k].id); await clearChunks(rows[k].id); } }
    }
    await be.del('progress', chid);
    var bms = await be.getAll('bookmarks');
    for (var b = 0; b < bms.length; b++) {
      if (bms[b].refId === chid || gone[bms[b].refId]) await be.del('bookmarks', bms[b].id);
    }
  }
  async function chapterIdsOf(kind, id) {
    if (kind === 'chapter') return [id];
    if (kind === 'subject') return (await be.byIndex('chapters', 'subjectId', id)).map(function (x) { return x.id; });
    var subs = await be.byIndex('subjects', 'classId', id), out = [];
    for (var i = 0; i < subs.length; i++) out = out.concat(await chapterIdsOf('subject', subs[i].id));
    return out;
  }

  api.struct = {
    addClass: async function (number, name, opts) {
      if (!/^\d{1,2}$/.test(String(number).trim())) return bad('ক্লাস নম্বর ১ থেকে ' + W.bn(MAX_CLASS) + '-এর মধ্যে একটি সংখ্যা হতে হবে।');
      number = parseInt(number, 10);
      if (!(number >= 1 && number <= MAX_CLASS)) return bad('ক্লাস নম্বর ১ থেকে ' + W.bn(MAX_CLASS) + '-এর মধ্যে হতে হবে।');
      var id = 'c' + number;
      if (await be.get('classes', id)) return bad('এই ক্লাস আগে থেকেই আছে।');
      var nm = cleanName(name) || 'ক্লাস ' + W.bn(number);
      var dupName = (await be.getAll('classes')).filter(function (c) { return String(c.name).toLowerCase() === nm.toLowerCase(); })[0];
      if (dupName) return bad('এই নামে আরেকটি ক্লাস আছে (“' + dupName.name + '”)।');
      await be.put('classes', { id: id, number: number, name: nm, order: number, active: !(opts && opts.active === false) });
      return { ok: true, id: id };
    },
    setClassActive: async function (id, on) {
      var c = await be.get('classes', id);
      if (!c) return bad('ক্লাস পাওয়া যায়নি।');
      c.active = !!on; await be.put('classes', c);
      return { ok: true, id: id, active: c.active };
    },
    ensureFlags: ensureClassFlags,
    renameClass: async function (id, name) {
      var c = await be.get('classes', id);
      if (!c) return bad('ক্লাস পাওয়া যায়নি।');
      if (!cleanName(name)) return bad('নাম খালি রাখা যাবে না।');
      var dupC = (await be.getAll('classes')).filter(function (x) { return x.id !== id && String(x.name).toLowerCase() === cleanName(name).toLowerCase(); })[0];
      if (dupC) return bad('এই নামে আরেকটি ক্লাস আছে।');
      c.name = cleanName(name);
      await be.put('classes', c);
      return { ok: true, id: id };
    },
    addSubject: async function (classId, name) {
      if (!(await be.get('classes', classId))) return bad('ক্লাস পাওয়া যায়নি।');
      if (!cleanName(name)) return bad('বিষয়ের নাম লিখতে হবে।');
      if (await findSubject(classId, name)) return bad('এই ক্লাসে এই নামে বিষয় আগে থেকেই আছে।');
      var n = (await be.byIndex('subjects', 'classId', classId)).length;
      var id = await uniqueId('subjects', 's' + classId.slice(1) + '_' + hash(name));
      await be.put('subjects', { id: id, classId: classId, name: cleanName(name), order: n });
      return { ok: true, id: id };
    },
    renameSubject: async function (id, name) {
      var s = await be.get('subjects', id);
      if (!s) return bad('বিষয় পাওয়া যায়নি।');
      if (!cleanName(name)) return bad('নাম খালি রাখা যাবে না।');
      var dup = await findSubject(s.classId, name);
      if (dup && dup.id !== id) return bad('এই ক্লাসে এই নামে আরেকটি বিষয় আছে।');
      s.name = cleanName(name);
      await be.put('subjects', s);
      return { ok: true, id: id };
    },
    addChapter: async function (subjectId, title, label) {
      var s = await be.get('subjects', subjectId);
      if (!s) return bad('বিষয় পাওয়া যায়নি।');
      if (!cleanName(title)) return bad('অধ্যায়ের নাম লিখতে হবে।');
      var lab = cleanName(label) || cleanName(title);
      if (await findChapter(subjectId, lab) || await findChapter(subjectId, title)) return bad('এই বিষয়ে এই নামে অধ্যায় আগে থেকেই আছে।');
      var n = (await be.byIndex('chapters', 'subjectId', subjectId)).length;
      var id = await uniqueId('chapters', subjectId + '_' + hash(lab));
      await be.put('chapters', { id: id, classId: s.classId, subjectId: subjectId, order: n, title: cleanName(title), label: lab, updated: Date.now() });
      return { ok: true, id: id };
    },
    updateChapter: async function (id, fields) {
      var c = await be.get('chapters', id);
      if (!c) return bad('অধ্যায় পাওয়া যায়নি।');
      fields = fields || {};
      if (fields.title !== undefined) { if (!cleanName(fields.title)) return bad('অধ্যায়ের নাম খালি রাখা যাবে না।'); c.title = cleanName(fields.title); }
      if (fields.label !== undefined && cleanName(fields.label)) c.label = cleanName(fields.label);
      c.updated = Date.now();
      await be.put('chapters', c);
      return { ok: true, id: id };
    },
    move: async function (store, id, dir) {
      if (store !== 'subjects' && store !== 'chapters') return bad('শুধু বিষয় ও অধ্যায়ের ক্রম বদলানো যায়।');
      var it = await be.get(store, id);
      if (!it) return bad('পাওয়া যায়নি।');
      var sib = store === 'subjects' ? await be.byIndex('subjects', 'classId', it.classId) : await be.byIndex('chapters', 'subjectId', it.subjectId);
      sib.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      var i = sib.findIndex(function (x) { return x.id === id; }), j = i + (dir < 0 ? -1 : 1);
      if (j < 0 || j >= sib.length) return { ok: true, moved: false };
      var t = sib[i]; sib[i] = sib[j]; sib[j] = t;
      sib.forEach(function (x, k) { x.order = k; });
      await be.putMany(store, sib);
      return { ok: true, moved: true };
    },
    /* মোছার আগে কত কী মুছবে তার হিসাব (নিশ্চিতকরণ বার্তার জন্য) */
    impact: async function (kind, id) {
      var chIds = await chapterIdsOf(kind, id), out = { chapters: chIds.length, notes: 0, mcqs: 0, saqs: 0, activities: 0, pdfs: 0, subjects: 0 };
      if (kind === 'class') out.subjects = (await be.byIndex('subjects', 'classId', id)).length;
      for (var i = 0; i < chIds.length; i++) {
        for (var k = 0; k < CHILD_STORES.length; k++) out[CHILD_STORES[k]] += (await be.byIndex(CHILD_STORES[k], 'chapterId', chIds[i])).length;
      }
      if (kind !== 'chapter') {
        out.pdfs = (await be.getAll('pdfs')).filter(function (p) { return kind === 'subject' ? p.subjectId === id : p.classId === id; }).length;
      }
      return out;
    },
    deleteChapter: async function (id) {
      if (!(await be.get('chapters', id))) return bad('অধ্যায় পাওয়া যায়নি।');
      await removeChapterData(id);
      await be.del('chapters', id);
      return { ok: true };
    },
    deleteSubject: async function (id) {
      if (!(await be.get('subjects', id))) return bad('বিষয় পাওয়া যায়নি।');
      var chs = await be.byIndex('chapters', 'subjectId', id);
      for (var i = 0; i < chs.length; i++) { await removeChapterData(chs[i].id); await be.del('chapters', chs[i].id); }
      var subPdfs = (await be.getAll('pdfs')).filter(function (p) { return p.subjectId === id; });
      for (var q = 0; q < subPdfs.length; q++) { await be.del('pdfs', subPdfs[q].id); await be.del('pdfdata', subPdfs[q].id); await clearChunks(subPdfs[q].id); }
      await be.del('subjects', id);
      return { ok: true };
    },
    deleteClass: async function (id) {
      if (!(await be.get('classes', id))) return bad('ক্লাস পাওয়া যায়নি।');
      var subs = await be.byIndex('subjects', 'classId', id);
      for (var i = 0; i < subs.length; i++) await api.struct.deleteSubject(subs[i].id);
      var clsPdfs = (await be.getAll('pdfs')).filter(function (p) { return p.classId === id; });
      for (var q = 0; q < clsPdfs.length; q++) { await be.del('pdfs', clsPdfs[q].id); await be.del('pdfdata', clsPdfs[q].id); await clearChunks(clsPdfs[q].id); }
      await be.del('classes', id);
      return { ok: true };
    }
  };

  /* ---------- কনটেন্ট ব্যবস্থাপনা: নোট / MCQ / SAQ / Activity ----------
     অ্যাডমিন যা বদলায় সেটা sample:false হয়ে যায়, তাই নমুনা হালনাগাদে (reseed) হারায় না। */
  var txt = function (x) { return String(x == null ? '' : x).replace(/\r/g, '').trim(); };
  var keyOf = function (store, x) { return store === 'notes' ? x.heading : x.question; };
  function cleanContent(store, f) {
    f = f || {};
    if (store === 'notes') {
      if (!txt(f.heading)) return bad('শিরোনাম লিখতে হবে।');
      if (!txt(f.content)) return bad('নোটের লেখা খালি রাখা যাবে না।');
      return { ok: true, rec: { heading: txt(f.heading), content: txt(f.content) } };
    }
    if (store === 'mcqs') {
      if (!txt(f.question)) return bad('প্রশ্ন লিখতে হবে।');
      var opts = Array.isArray(f.options) ? f.options.map(txt) : [];
      if (opts.length !== 4 || opts.some(function (o) { return !o; })) return bad('চারটি অপশনই লিখতে হবে।');
      var seenO = {};
      for (var i = 0; i < 4; i++) { if (seenO[norm(opts[i])]) return bad('দুটি অপশন একই হতে পারবে না।'); seenO[norm(opts[i])] = 1; }
      var ans = txt(f.answer);
      if (opts.indexOf(ans) < 0) return bad('সঠিক উত্তর অবশ্যই চারটি অপশনের একটি হতে হবে।');
      return { ok: true, rec: { question: txt(f.question), options: opts, answer: ans, explanation: txt(f.explanation) } };
    }
    if (store === 'saqs' || store === 'activities') {
      if (!txt(f.question)) return bad('প্রশ্ন লিখতে হবে।');
      if (!txt(f.answer)) return bad('উত্তর লিখতে হবে।');
      return { ok: true, rec: { question: txt(f.question), answer: txt(f.answer) } };
    }
    return bad('অজানা কনটেন্টের ধরন।');
  }
  function dupMsg(store) { return store === 'notes' ? 'এই অধ্যায়ে একই শিরোনামের নোট আগে থেকেই আছে।' : 'এই অধ্যায়ে একই প্রশ্ন আগে থেকেই আছে।'; }
  async function touchChapter(chid) {
    var c = await be.get('chapters', chid);
    if (c) { c.updated = Date.now(); await be.put('chapters', c); }
  }

  api.content = {
    add: async function (store, chapterId, f) {
      var c = cleanContent(store, f);
      if (!c.ok) return c;
      if (!(await be.get('chapters', chapterId))) return bad('অধ্যায় পাওয়া যায়নি।');
      var list = await be.byIndex(store, 'chapterId', chapterId), nk = norm(keyOf(store, c.rec));
      if (list.some(function (x) { return norm(keyOf(store, x)) === nk; })) return bad(dupMsg(store));
      var id = await uniqueId(store, chapterId + '_' + store + '_' + hash(keyOf(store, c.rec)));
      var order = list.reduce(function (m, x) { return Math.max(m, x.order || 0); }, -1) + 1;
      await be.put(store, Object.assign({ id: id, chapterId: chapterId, order: order, sample: false }, c.rec));
      await touchChapter(chapterId);
      return { ok: true, id: id };
    },
    update: async function (store, id, f) {
      var old = await be.get(store, id);
      if (!old) return bad('পাওয়া যায়নি।');
      var c = cleanContent(store, f);
      if (!c.ok) return c;
      var list = await be.byIndex(store, 'chapterId', old.chapterId), nk = norm(keyOf(store, c.rec));
      if (list.some(function (x) { return x.id !== id && norm(keyOf(store, x)) === nk; })) return bad(dupMsg(store));
      await be.put(store, Object.assign(old, c.rec, { sample: false }));
      await touchChapter(old.chapterId);
      return { ok: true, id: id };
    },
    remove: async function (store, id) {
      var old = await be.get(store, id);
      if (!old) return bad('পাওয়া যায়নি।');
      await be.del(store, id);
      var bms = await be.getAll('bookmarks');
      for (var i = 0; i < bms.length; i++) if (bms[i].refId === id) await be.del('bookmarks', bms[i].id);
      await touchChapter(old.chapterId);
      return { ok: true };
    },
    move: async function (store, id, dir) {
      var it = await be.get(store, id);
      if (!it) return bad('পাওয়া যায়নি।');
      var sib = (await be.byIndex(store, 'chapterId', it.chapterId)).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      var i = sib.findIndex(function (x) { return x.id === id; }), j = i + (dir < 0 ? -1 : 1);
      if (j < 0 || j >= sib.length) return { ok: true, moved: false };
      var t = sib[i]; sib[i] = sib[j]; sib[j] = t;
      sib.forEach(function (x, k) { x.order = k; });
      await be.putMany(store, sib);
      return { ok: true, moved: true };
    }
  };

  /* ---------- PDF লাইব্রেরি ----------
     মেটাডেটা থাকে 'pdfs' স্টোরে, ফাইলের বাইনারি আলাদা 'pdfdata' স্টোরে (তালিকা খুলতে সব ফাইল মেমরিতে ওঠে না)।
     একই ফাইল (বিষয়বস্তু মিললে) দ্বিতীয়বার নেওয়া হয় না। বরাদ্দ: ক্লাস / বিষয় / অধ্যায়, যেকোনো স্তরে। */
  var PDF_MAX = 60 * 1024 * 1024;
  function sigOf(buf) {
    var u = new Uint8Array(buf), h = 2166136261;
    for (var i = 0; i < u.length; i++) { h ^= u[i]; h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + '-' + u.length;
  }
  function looksLikePdf(buf) {
    var u = new Uint8Array(buf, 0, Math.min(buf.byteLength, 1024)), t = '';
    for (var i = 0; i < u.length; i++) t += String.fromCharCode(u[i]);
    return t.indexOf('%PDF-') >= 0;
  }
  async function resolveAssign(a) {
    a = a || {};
    if (a.chapterId) {
      var ch = await be.get('chapters', a.chapterId);
      return ch ? { ok: true, classId: ch.classId, subjectId: ch.subjectId, chapterId: ch.id } : bad('অধ্যায় পাওয়া যায়নি।');
    }
    if (a.subjectId) {
      var sb = await be.get('subjects', a.subjectId);
      return sb ? { ok: true, classId: sb.classId, subjectId: sb.id, chapterId: '' } : bad('বিষয় পাওয়া যায়নি।');
    }
    if (a.classId) {
      return (await be.get('classes', a.classId)) ? { ok: true, classId: a.classId, subjectId: '', chapterId: '' } : bad('ক্লাস পাওয়া যায়নি।');
    }
    return { ok: true, classId: '', subjectId: '', chapterId: '' };
  }
  function checkPdfBytes(buf) {
    if (!buf || !buf.byteLength) return bad('ফাইলটি খালি।');
    if (buf.byteLength > PDF_MAX) return bad('ফাইল ৬০ MB-এর বেশি বড়, তাই নেওয়া যায়নি।');
    if (!looksLikePdf(buf)) return bad('এটি সঠিক PDF ফাইল নয়।');
    return { ok: true };
  }
  var SAVE_FAIL = 'সংরক্ষণ করা যায়নি। ডিভাইসে জায়গা কম থাকতে পারে।';

  async function clearChunks(pdfId) {
    var old = await be.byIndex('chunks', 'pdfId', pdfId);
    for (var i = 0; i < old.length; i++) await be.del('chunks', old[i].id);
  }

  /* বইয়ের নাম/সংস্করণ/ক্লাস/বিষয় বদলালে ইনডেক্স-করা টুকরোর তথ্যও সঙ্গে সঙ্গে ঠিক করো (নইলে সূত্রে পুরনো নাম দেখাত) */
  async function syncChunkMeta(pdfId) {
    var p = await be.get('pdfs', pdfId); if (!p) return;
    var cls = p.classId ? await be.get('classes', p.classId) : null, sub = p.subjectId ? await be.get('subjects', p.subjectId) : null;
    var rows = await be.byIndex('chunks', 'pdfId', pdfId), out = [];
    rows.forEach(function (c) {
      c.classId = p.classId || ''; c.subjectId = p.subjectId || ''; c.classNum = cls ? cls.number : 0; c.className = cls ? cls.name : '';
      c.subjectName = sub ? sub.name : ''; c.bookName = p.bookName || p.name; c.edition = p.edition || ''; out.push(c);
    });
    if (out.length) await be.putMany('chunks', out);
  }

  /* ---------- AI Ask Your Book: বইয়ের তথ্য ও ইনডেক্সের অবস্থা ---------- */
  api.books = {
    /* বইয়ের নাম, সংস্করণ, AI-র জন্য চালু/বন্ধ */
    setMeta: async function (id, f) {
      var p = await be.get('pdfs', id);
      if (!p) return bad('PDF পাওয়া যায়নি।');
      f = f || {};
      if (f.bookName !== undefined) p.bookName = String(f.bookName || '').trim().slice(0, 120);
      if (f.edition !== undefined) p.edition = String(f.edition || '').trim().slice(0, 40);
      if (f.aiEnabled !== undefined) p.aiEnabled = !!f.aiEnabled;
      p.updated = Date.now();
      await be.put('pdfs', p);
      await syncChunkMeta(id);
      return { ok: true };
    },
    /* idx = { status:'none|processing|done|partial|error|stale', pages, chunks, ocrPages:[], warnings:[], error, at } */
    setIndex: async function (id, idx) {
      var p = await be.get('pdfs', id);
      if (!p) return bad('PDF পাওয়া যায়নি।');
      p.idx = idx;
      await be.put('pdfs', p);
      return { ok: true };
    },
    /* পুরনো টুকরো মুছে নতুনগুলো বসায় (পুনরায় ইনডেক্স) */
    saveChunks: async function (pdfId, chunks) {
      await clearChunks(pdfId);
      await be.putMany('chunks', chunks);
      return { ok: true, n: chunks.length };
    },
    chunksOf: function (pdfId) { return be.byIndex('chunks', 'pdfId', pdfId); },
    all: function () { return be.getAll('chunks'); },
    clear: clearChunks,
    /* ব্যাকআপ থেকে ফিরিয়ে আনার পর যেসব বইয়ের টুকরো নেই সেগুলোকে “আবার ইনডেক্স করো” অবস্থায় আনে */
    fixStale: async function () {
      var list = await be.getAll('pdfs'), have = {}, ch = await be.getAll('chunks');
      ch.forEach(function (c) { have[c.pdfId] = true; });
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        if (p.idx && (p.idx.status === 'done' || p.idx.status === 'partial') && !have[p.id]) {
          p.idx = { status: 'stale', at: Date.now(), note: 'ব্যাকআপ থেকে ফেরানো — আবার ইনডেক্স করো' };
          await be.put('pdfs', p);
        }
      }
    }
  };

  /* ---------- বুক প্যাক: অন্য ডিভাইসে তৈরি বইয়ের সূচি (শুধু টুকরো, PDF নয়) ---------- */
  api.packs = {
    list: function () { return be.getAll('packs'); },
    get: function (id) { return be.get('packs', id); },
    /* একই id-র পুরনো প্যাক সরিয়ে নতুনটা বসায় */
    put: async function (meta, chunks) {
      await clearChunks('pack:' + meta.id);
      await be.putMany('chunks', chunks);
      await be.put('packs', meta);
      return { ok: true, n: chunks.length };
    },
    remove: async function (id) { await clearChunks('pack:' + id); await be.del('packs', id); return { ok: true }; }
  };

  api.pdfs = {
    MAX: PDF_MAX,
    add: async function (file, assign) {
      var name = cleanName(file && file.name);
      if (!name) return bad('ফাইলের নাম খালি।');
      var chk = checkPdfBytes(file.buffer);
      if (!chk.ok) return chk;
      var a = await resolveAssign(assign);
      if (!a.ok) return a;
      var sig = sigOf(file.buffer), dup = (await be.getAll('pdfs')).find(function (p) { return p.sig === sig; });
      if (dup) return bad('এই PDF আগে থেকেই আছে (“' + dup.name + '”)।');
      var id = await uniqueId('pdfs', 'p_' + hash(name + sig)), now = Date.now();
      try {
        await be.put('pdfdata', { id: id, data: file.buffer });
        await be.put('pdfs', { id: id, name: name, size: file.buffer.byteLength, type: 'application/pdf', added: now, updated: now, classId: a.classId, subjectId: a.subjectId, chapterId: a.chapterId, sig: sig });
      } catch (e) {
        try { await be.del('pdfdata', id); } catch (e2) { /* ignore */ }
        return bad(SAVE_FAIL);
      }
      return { ok: true, id: id };
    },
    update: async function (id, f) {
      var p = await be.get('pdfs', id);
      if (!p) return bad('PDF পাওয়া যায়নি।');
      f = f || {};
      if (f.name !== undefined) {
        if (!cleanName(f.name)) return bad('ফাইলের নাম খালি রাখা যাবে না।');
        p.name = cleanName(f.name).slice(0, 150);
      }
      if (f.classId !== undefined || f.subjectId !== undefined || f.chapterId !== undefined) {
        var a = await resolveAssign(f);
        if (!a.ok) return a;
        p.classId = a.classId; p.subjectId = a.subjectId; p.chapterId = a.chapterId;
      }
      p.updated = Date.now();
      await be.put('pdfs', p);
      await syncChunkMeta(id);
      return { ok: true, id: id };
    },
    replace: async function (id, buffer) {
      var p = await be.get('pdfs', id);
      if (!p) return bad('PDF পাওয়া যায়নি।');
      var chk = checkPdfBytes(buffer);
      if (!chk.ok) return chk;
      var sig = sigOf(buffer), dup = (await be.getAll('pdfs')).find(function (x) { return x.id !== id && x.sig === sig; });
      if (dup) return bad('এই ফাইল আগে থেকেই আছে (“' + dup.name + '”)।');
      var oldData = await be.get('pdfdata', id);
      try {
        await be.put('pdfdata', { id: id, data: buffer });
        p.size = buffer.byteLength; p.sig = sig; p.updated = Date.now();
        if (p.idx && p.idx.status !== 'none') p.idx = { status: 'stale', at: Date.now(), note: 'ফাইল বদলানো হয়েছে — আবার ইনডেক্স করো' };
        await be.put('pdfs', p);
        await clearChunks(id);
      } catch (e) {
        try { if (oldData) await be.put('pdfdata', oldData); } catch (e2) { /* ignore */ }
        return bad(SAVE_FAIL);
      }
      return { ok: true, id: id };
    },
    remove: async function (id) {
      if (!(await be.get('pdfs', id))) return bad('PDF পাওয়া যায়নি।');
      await be.del('pdfs', id);
      await be.del('pdfdata', id);
      await clearChunks(id);
      return { ok: true };
    },
    getData: async function (id) {
      var r = await be.get('pdfdata', id);
      return r ? r.data : null;
    }
  };

  W.db = api;

  /* ---------- অ্যাডমিন লগইন (শুধু ক্লায়েন্ট-সাইড) ----------
     সতর্কতা: এটি সার্ভার-স্তরের নিরাপত্তা নয়। অ্যাপের কোড ও ডেটা ডিভাইসেই থাকে, তাই দক্ষ কেউ
     ব্রাউজারের ডেভেলপার টুল দিয়ে এটি এড়াতে পারে। এর কাজ সাধারণ ব্যবহারকারী ও ভুল ট্যাপ ঠেকানো।
     কোডে কোনো পাসওয়ার্ড লেখা নেই — শুধু একটি লবণ (salt) দেওয়া হ্যাশ আছে (৬,০০০ বার SHA-256)।
     পাসওয়ার্ড বদলালে নতুন হ্যাশ শুধু এই ডিভাইসের LocalStorage-এ থাকে। */
  var INIT = { user: 'prithwish.admin', name: 'Prithwish Bhusan Mahato (96)', role: 'Super Administrator',
    salt: '2db8ede10a1ca4106182e448a258c265', hash: '3b4b580091b2468e0340a32c0dcd1d9b5a5cda103af5ec490aed4ef156e5a8be',
    rsalt: 'a8a0b2ba211941bc3e7630aeb2730e54', rhash: '9f3b98d029e4211af2cbbe79e7b99b9971492a4a97494a17a0dba1fb0ba40286' };   /* rhash: রিকভারি কোডের হ্যাশ (কোডটি শুধু মালিকের কাছে) */
  var EPOCH = 2;   /* এর চেয়ে পুরোনো সংরক্ষিত পাসওয়ার্ড-রেকর্ড বাতিল (এককালীন রিসেট) */
  var ROUNDS = 6000;
  /* SHA-256: ব্রাউজারের crypto.subtle থাকলে সেটা, না থাকলে (http ঠিকানা) নিচের সাধারণ JS সংস্করণ — ফল একই */
  var K256 = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  function sha256js(str) {
    var m = unescape(encodeURIComponent(str)), l = m.length, w = new Array(64), i, j;
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var bytes = []; for (i = 0; i < l; i++) bytes.push(m.charCodeAt(i));
    bytes.push(0x80); while (bytes.length % 64 !== 56) bytes.push(0);
    var bits = l * 8; for (i = 7; i >= 0; i--) bytes.push(i > 3 ? 0 : (bits >>> (i * 8)) & 255);
    function rr(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (var o = 0; o < bytes.length; o += 64) {
      for (i = 0; i < 16; i++) w[i] = (bytes[o + i * 4] << 24) | (bytes[o + i * 4 + 1] << 16) | (bytes[o + i * 4 + 2] << 8) | bytes[o + i * 4 + 3];
      for (i = 16; i < 64; i++) { var s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g2 = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var t1 = (h + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g2)) + K256[i] + w[i]) | 0;
        var t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g2; g2 = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g2) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }
  async function sha256(str) {
    try {
      if (g.crypto && g.crypto.subtle) {
        var b = await g.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
        return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      }
    } catch (e) { /* নিচের সংস্করণে যাও */ }
    return sha256js(str);
  }
  async function derive(pw, salt, rounds) {
    var h = await sha256(salt + ':' + pw), n = rounds || ROUNDS;
    for (var i = 0; i < n; i++) h = await sha256(h + salt);
    return h;
  }
  function randHex(n) {
    var a = new Uint8Array(n);
    if (g.crypto && g.crypto.getRandomValues) g.crypto.getRandomValues(a); else for (var i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
    return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  }
  /* সংরক্ষিত রেকর্ড শুধু তখনই মানা হয় যখন সেটি এই সংস্করণের (v ≥ EPOCH)। পুরোনো সংস্করণে বদলানো পাসওয়ার্ড বাতিল হয়ে নতুন প্রথম পাসওয়ার্ড চলে — যাতে মিসম্যাচে আটকে না যায়। */
  function rec() {
    var r = W.ls.get('adminAuth', null);
    if (r && r.salt && r.hash && r.v >= EPOCH) return r;
    if (r) { W.ls.set('adminAuth', null); W.ls.set('adminLock', null); }   /* পুরোনো/ভাঙা রেকর্ড ও আটকে থাকা তালা সাফ */
    return { salt: INIT.salt, hash: INIT.hash, initial: true, v: EPOCH };
  }
  var MAX_FAIL = 5, LOCK_MS = 60000, DECAY_MS = 10 * 60000, IDLE_MS = 30 * 60000, SKEY = 'wss.session';
  var memS = null;   /* sessionStorage না চললে (প্রাইভেট মোড ইত্যাদি) মেমরিতে — রিফ্রেশে হারাবে */
  function sget() { try { if (g.sessionStorage) return JSON.parse(g.sessionStorage.getItem(SKEY) || 'null'); } catch (e) { /* মেমরিতে যাও */ } return memS; }
  function sset(v) { memS = v || null; try { if (g.sessionStorage) { if (v) g.sessionStorage.setItem(SKEY, JSON.stringify(v)); else g.sessionStorage.removeItem(SKEY); } } catch (e) { /* ঠিক আছে */ } }
  W.auth = {
    info: { user: INIT.user, name: INIT.name, role: INIT.role },
    isInitial: function () { return !!rec().initial; },
    /* তালা সর্বোচ্চ LOCK_MS; ঘড়ি বদলে বা ভাঙা ডেটায় অস্বাভাবিক বড় সময় থাকলে বাতিল */
    lockLeft: function () {
      var l = W.ls.get('adminLock', null), now = Date.now();
      if (!l || typeof l.until !== 'number') return 0;
      if (l.until - now > LOCK_MS + 5000) { W.ls.set('adminLock', null); return 0; }
      return l.until > now ? Math.ceil((l.until - now) / 1000) : 0;
    },
    check: async function (pw) {
      var r = rec(), p = String(pw);
      if ((await derive(p, r.salt, r.r)) === r.hash) return true;
      /* ফোনের কিবোর্ড কখনো শেষে ফাঁকা যোগ করে — শুধু প্রথম (অস্থায়ী) পাসওয়ার্ডের ক্ষেত্রে ফাঁকা ছেঁটে আবার দেখা হয় */
      return !!r.initial && p.trim() !== p && p.trim() !== '' && (await derive(p.trim(), r.salt, r.r)) === r.hash;
    },
    login: async function (user, pw) {
      var left = W.auth.lockLeft();
      if (left) return { ok: false, locked: left, error: 'অনেকবার ভুল হয়েছে। ' + left + ' সেকেন্ড পরে আবার চেষ্টা করো।' };
      var uOk = String(user || '').trim().toLowerCase() === INIT.user;
      var pOk = await W.auth.check(pw || '');   /* ইউজারনেম ভুল হলেও পাসওয়ার্ড যাচাই হয়, যাতে কোনটা ভুল তা বোঝা না যায় */
      if (uOk && pOk) { W.ls.set('adminLock', null); W.auth.sessionStart(); return { ok: true }; }
      var l = W.ls.get('adminLock', null) || { n: 0, until: 0 };
      if (l.last && Date.now() - l.last > DECAY_MS) l.n = 0;   /* অনেকক্ষণ আগের ভুল জমে থাকে না */
      l.n = (l.n || 0) + 1; l.last = Date.now();
      if (l.n >= MAX_FAIL) { l = { n: 0, until: Date.now() + LOCK_MS }; }
      W.ls.set('adminLock', l);
      return { ok: false, error: l.until > Date.now() ? 'অনেকবার ভুল হয়েছে। ১ মিনিট পরে আবার চেষ্টা করো।' : 'ইউজারনেম বা পাসওয়ার্ড ভুল। আবার চেষ্টা করো।' };
    },
    change: async function (oldPw, newPw) {
      if (!(await W.auth.check(oldPw))) return { ok: false, error: 'বর্তমান পাসওয়ার্ড ভুল।' };
      newPw = String(newPw);
      if (newPw.length < 8) return { ok: false, error: 'নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।' };
      if (newPw === String(oldPw)) return { ok: false, error: 'নতুন পাসওয়ার্ড আগেরটার থেকে আলাদা হতে হবে।' };
      var salt = randHex(16), hash = await derive(newPw, salt);
      W.ls.set('adminAuth', { salt: salt, hash: hash, v: EPOCH, r: ROUNDS, changed: Date.now() });
      W.ls.set('adminHash', null);   /* পুরোনো সংস্করণের হ্যাশ মুছে ফেলো */
      W.ls.set('adminLock', null);
      W.auth.sessionStart();
      return { ok: true };
    },
    /* ভুলে গেলে: মালিকের কাছে থাকা রিকভারি কোড দিয়ে নতুন পাসওয়ার্ড বসানো। ভুল চেষ্টা একই তালা-গণনায় যায়। */
    recover: async function (code, newPw) {
      var left = W.auth.lockLeft();
      if (left) return { ok: false, locked: left, error: 'অনেকবার ভুল হয়েছে। ' + left + ' সেকেন্ড পরে আবার চেষ্টা করো।' };
      newPw = String(newPw || '');
      var c = String(code || '').trim().toLowerCase().replace(/\s+/g, '');
      var good = c.length > 0 && (await derive(c, INIT.rsalt)) === INIT.rhash;
      if (!good) {
        var l = W.ls.get('adminLock', null) || { n: 0, until: 0 };
        if (l.last && Date.now() - l.last > DECAY_MS) l.n = 0;
        l.n = (l.n || 0) + 1; l.last = Date.now();
        if (l.n >= MAX_FAIL) l = { n: 0, until: Date.now() + LOCK_MS };
        W.ls.set('adminLock', l);
        return { ok: false, error: 'রিকভারি কোড মেলেনি।' };
      }
      if (newPw.length < 8) return { ok: false, error: 'নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।' };
      var salt = randHex(16), hash = await derive(newPw, salt);
      W.ls.set('adminAuth', { salt: salt, hash: hash, v: EPOCH, r: ROUNDS, changed: Date.now() });
      W.ls.set('adminHash', null); W.ls.set('adminLock', null);
      W.auth.sessionStart();
      return { ok: true };
    },
    /* সেশন: ট্যাব/অ্যাপ খোলা থাকা পর্যন্ত, রিফ্রেশেও থাকে; ৩০ মিনিট নিষ্ক্রিয় থাকলে শেষ */
    sessionStart: function () { sset({ u: INIT.user, exp: Date.now() + IDLE_MS, tag: rec().hash.slice(0, 12) }); },
    sessionValid: function () { var s = sget(); return !!(s && s.u === INIT.user && s.exp > Date.now() && s.tag === rec().hash.slice(0, 12)); },
    sessionTouch: function () { var s = sget(); if (s && s.exp > Date.now()) { s.exp = Date.now() + IDLE_MS; sset(s); } },
    sessionEnd: function () { sset(null); }
  };
})(window);
