/* WBBSE Smart Study — AI Ask Your Book: নথি প্রক্রিয়াকরণ (ধাপ A)
   PDF → পাতাভিত্তিক লেখা → অধ্যায়ের শিরোনাম খোঁজা → টুকরো (chunk) → IndexedDB-র `chunks` স্টোর।
   নিয়ম: প্রতিটি টুকরো ঠিক একটি পাতার ভেতরেই থাকে, তাই পাতার নম্বর সবসময় নির্ভুল।
   এই ফাইল ফোনে চলে; কোনো সার্ভার বা ইন্টারনেট লাগে না (শুধু pdf.js লাইব্রেরি লাগে, যা রিডারের সঙ্গে ক্যাশ হয়)। */
(function (g) {
  'use strict';
  var W = g.WSS = g.WSS || {};

  var TARGET = 650, MAX = 950, MIN_TAIL = 140;
  var MIN_TEXT_CHARS = 20;     /* এর কম অক্ষর থাকলে পাতাটিকে “লেখাহীন (স্ক্যান হতে পারে)” ধরা হয় */

  /* ---------- লেখা পরিষ্কার ---------- */
  function clean(t) {
    t = String(t == null ? '' : t);
    try { t = t.normalize('NFC'); } catch (e) { /* পুরনো ব্রাউজার */ }
    return t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F​‎‏﻿]/g, '')
      .replace(/­/g, '')
      .replace(/[ \t ]+/g, ' ')
      .replace(/ *\n */g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  function letters(t) { return (String(t).match(/[\p{L}\p{N}]/gu) || []).length; }
  function bnLetters(t) { return (String(t).match(/[ঀ-৿]/g) || []).length; }

  /* pdf.js-এর textContent.items থেকে লাইন সাজানো (y-অবস্থান বদলালেই নতুন লাইন) */
  function itemsToText(items) {
    var out = [], lastY = null, line = '';
    (items || []).forEach(function (it) {
      if (!it || typeof it.str !== 'string') return;
      var y = it.transform ? Math.round(it.transform[5]) : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 2 && line) { out.push(line); line = ''; }
      line += it.str;
      if (it.hasEOL && line) { out.push(line); line = ''; lastY = null; }
      else if (y !== null) lastY = y;
    });
    if (line) out.push(line);
    return clean(out.join('\n'));
  }

  /* বাংলা লেখা “দৃশ্য-ক্রমে” বেরোলে (ি ে ৈ ব্যঞ্জনের আগে বসে যায়, যেমন “িবষয়”) শব্দের শুরুতেই এই চিহ্ন দেখা যায়।
     সঠিক বাংলায় শব্দের প্রথমে ি/ে/ৈ কখনো আসে না, তাই এটি ভাঙা এনকোডিংয়ের নির্ভরযোগ্য লক্ষণ। */
  function visualOrderHits(t) {
    t = String(t);
    var initial = (t.match(/(^|[\s(\[“"'‘—–\-:;,।])[\u09BF\u09C7\u09C8]/g) || []).length;
    var total = (t.match(/[\u09BF\u09C7]/g) || []).length;
    var fin = (t.match(/[\u09BF\u09C7](?=[\s.,;:।?!)\]”"'’—–\-]|$)/g) || []).length;
    /* সঠিক বাংলায় ি/ে দিয়ে শব্দ শেষ হওয়া খুব সাধারণ (একটি, করে); দৃশ্য-ক্রমে কখনোই হয় না */
    return initial + (total >= 10 && fin === 0 ? 2 : 0);
  }

  /* ---------- অধ্যায়ের শিরোনাম চেনা ---------- */
  var ORD = '(?:প্রথম|দ্বিতীয়|তৃতীয়|চতুর্থ|পঞ্চম|ষষ্ঠ|সপ্তম|অষ্টম|নবম|দশম|একাদশ|দ্বাদশ|ত্রয়োদশ|চতুর্দশ|পঞ্চদশ|ষোড়শ|সপ্তদশ|অষ্টাদশ)';
  var RE_CH = [
    new RegExp('^\\s*(?:[০-৯0-9]+\\s*[.)]\\s*)?' + ORD + '\\s+অধ্যায়(?:\\s*[:\\-–—.]\\s*.*)?\\s*$'),
    /^\s*অধ্যায়\s*[:\-–—]?\s*[০-৯0-9]+(?:\s*[:\-–—.]\s*.*)?\s*$/,
    /^\s*[০-৯0-9]+\s*[.:)\-–—]?\s*অধ্যায়(?:\s*[:\-–—.]\s*.*)?\s*$/,
    /^\s*chapter\s+(?:[0-9]+|[ivxlc]+|one|two|three|four|five|six|seven|eight|nine|ten)\b.{0,70}$/i,
    /^\s*unit\s+[0-9ivx]+\b.{0,70}$/i
  ];
  function detectChapter(line) {
    line = String(line || '').trim();
    if (!line || line.length > 90) return null;
    for (var i = 0; i < RE_CH.length; i++) if (RE_CH[i].test(line)) return line.replace(/\s+/g, ' ');
    return null;
  }

  /* ---------- বাক্যে ভাগ (দাঁড়ি “।”, ?, !, .) ---------- */
  function sentences(text) {
    var parts = [], buf = '';
    String(text).split(/\n/).forEach(function (ln) {
      ln = ln.trim();
      if (!ln) { if (buf) { parts.push(buf); buf = ''; } return; }
      buf += (buf ? ' ' : '') + ln;
      var m;
      while ((m = /^([\s\S]*?[।?!]|[\s\S]*?[a-zঀ-৿০-৯0-9)]\.(?=\s|$))\s+([\s\S]*)$/.exec(buf))) { parts.push(m[1]); buf = m[2]; }
    });
    if (buf) parts.push(buf);
    return parts.map(function (s) { return s.trim(); }).filter(Boolean);
  }

  /* একটি পাতার লেখাকে টুকরোয় ভাগ (টুকরো ~TARGET অক্ষর, কখনো MAX-এর বেশি নয়) */
  function splitPage(text) {
    var out = [], cur = '';
    function push() { if (cur.trim()) out.push(cur.trim()); cur = ''; }
    sentences(text).forEach(function (s) {
      while (s.length > MAX) {            /* অস্বাভাবিক লম্বা বাক্য: শব্দের সীমায় কাটো */
        var cut = s.lastIndexOf(' ', MAX); if (cut < MAX / 2) cut = MAX;
        if (cur) push();
        out.push(s.slice(0, cut).trim()); s = s.slice(cut).trim();
      }
      if (cur && (cur.length + s.length + 1) > TARGET) push();
      cur += (cur ? ' ' : '') + s;
    });
    push();
    if (out.length > 1 && out[out.length - 1].length < MIN_TAIL && (out[out.length - 2].length + out[out.length - 1].length) <= MAX) {
      var t = out.pop(); out[out.length - 1] += ' ' + t;
    }
    return out;
  }

  /* pages: [{ n, text }]; meta: { pdfId, classId, subjectId, className, subjectName, bookName }
     ফেরত: { chunks, report } — report-এ লেখাহীন পাতা, সতর্কতা ইত্যাদি */
  function build(pages, meta) {
    var chunks = [], chapter = '', noText = [], garbled = [], visual = [], withText = 0, keep = [];
    meta = meta || {};
    (pages || []).forEach(function (pg) {
      var text = clean(pg.text);
      if (letters(text) < MIN_TEXT_CHARS) { noText.push(pg.n); return; }
      withText++;
      /* ভাঙা ফন্ট/এনকোডিং: বাংলা অক্ষর একটিও নেই, অথচ বিরাম চিহ্ন বেশি (পুরনো “বিজয়/সুতনী” ফন্টের লক্ষণ) */
      var lt = letters(text), sym = (text.match(/[^\p{L}\p{N}\s]/gu) || []).length;
      if (bnLetters(text) === 0 && sym / Math.max(1, text.length) > 0.28 && lt > 0) garbled.push(pg.n);
      if (visualOrderHits(text) >= 2) { visual.push(pg.n); garbled.push(pg.n); }
      keep.push(pg);
      text.split('\n').slice(0, 8).forEach(function (ln) { var c = detectChapter(ln); if (c) chapter = c; });
      splitPage(text).forEach(function (t, i) {
        chunks.push({
          id: meta.pdfId + ':' + pg.n + ':' + i, pdfId: meta.pdfId,
          classId: meta.classId || '', subjectId: meta.subjectId || '', classNum: meta.classNum || 0, edition: meta.edition || '',
          className: meta.className || '', subjectName: meta.subjectName || '', bookName: meta.bookName || '',
          chapter: chapter, page: pg.n, text: t, len: t.length
        });
      });
    });
    var total = (pages || []).length, warnings = [];
    if (noText.length) warnings.push(bn(noText.length) + 'টি পাতায় পড়ার মতো লেখা পাওয়া যায়নি (স্ক্যান করা ছবি হতে পারে — OCR লাগবে)।');
    if (visual.length) warnings.push(bn(visual.length) + 'টি পাতায় বাংলা লেখার বর্ণক্রম ভাঙা (ি/ে ব্যঞ্জনের আগে বসে গেছে)। এই PDF-এ ফন্টের এনকোডিং সমস্যা আছে।');
    if (garbled.length > visual.length) warnings.push(bn(garbled.length - visual.length) + 'টি পাতার লেখা অস্বাভাবিক (পুরনো ফন্টের কারণে ভাঙা হতে পারে)। “নমুনা পাঠ” দেখে যাচাই করো।');
    if (!chunks.length) warnings.push('কোনো লেখা বের করা যায়নি।');
    return { chunks: chunks, report: { total: total, withText: withText, noText: noText, garbled: garbled, visual: visual, broken: visual.length > 0 && visual.length * 2 >= withText, warnings: warnings } };
  }
  function bn(n) { return W.bn ? W.bn(n) : String(n); }

  /* ---------- pdf.js দিয়ে PDF থেকে লেখা বের ---------- */
  /* ocr (ঐচ্ছিক): { recognizePage(page, n) → Promise<string>, max } — শুধু লেখাহীন পাতায় ডাকা হয়। ocrLog-এ ফল জমে। */
  var OCR_MAX = 400;
  async function extractPages(pdfjsLib, bytes, onProgress, shouldStop, ocr, ocrLog) {
    var task = pdfjsLib.getDocument({ data: new Uint8Array(bytes.slice ? bytes.slice(0) : bytes) });
    var doc = await task.promise, pages = [];
    try {
      for (var n = 1; n <= doc.numPages; n++) {
        if (shouldStop && shouldStop()) throw new Error('বন্ধ করা হয়েছে');
        var page = await doc.getPage(n), tc = await page.getTextContent();
        var txt = itemsToText(tc.items);
        if (ocr && letters(clean(txt)) < MIN_TEXT_CHARS) {
          if (ocrLog.tried >= (ocr.max || OCR_MAX)) ocrLog.skipped.push(n);
          else {
            ocrLog.tried++;
            try { var ot = await ocr.recognizePage(page, n); if (ot && letters(clean(ot)) >= MIN_TEXT_CHARS) { txt = ot; ocrLog.done.push(n); } else ocrLog.empty.push(n); }
            catch (oe) { if (ocrLog.fatal === undefined) ocrLog.fatal = errMsg(oe); ocrLog.failed.push(n); if (/OCR_FATAL/.test(String(oe && oe.message))) throw oe; }
          }
        }
        pages.push({ n: n, text: txt });
        if (page.cleanup) page.cleanup();
        if (onProgress) onProgress(n, doc.numPages);
        if (n % 5 === 0) await new Promise(function (r) { setTimeout(r, 0); });   /* স্ক্রিন যেন আটকে না যায় */
      }
    } finally { try { doc.destroy(); } catch (e) { /* ignore */ } }
    return pages;
  }

  function errMsg(e) {
    var m = String((e && (e.message || e.name)) || e || '');
    if (/PasswordException|password/i.test(m)) return 'PDF-টি পাসওয়ার্ড দিয়ে সুরক্ষিত।';
    if (/InvalidPDF|Invalid PDF|MissingPDF/i.test(m)) return 'PDF ফাইলটি নষ্ট বা পড়া যাচ্ছে না।';
    if (/load failed|pdfjsLib|Failed to fetch|NetworkError/i.test(m)) return 'PDF পড়ার লাইব্রেরি লোড হয়নি। ইন্টারনেট চালু করে আবার চেষ্টা করো।';
    return m ? 'ইনডেক্স করা যায়নি: ' + m.slice(0, 160) : 'ইনডেক্স করা যায়নি।';
  }

  /* একটি PDF ইনডেক্স করা। deps = { loadLib: ()=>Promise<pdfjsLib>, onProgress(n,total), shouldStop() } */
  async function run(pdfId, deps) {
    deps = deps || {};
    var db = W.db, f = (await db.getAll('pdfs')).filter(function (x) { return x.id === pdfId; })[0];
    if (!f) return { ok: false, error: 'PDF পাওয়া যায়নি।' };
    await db.books.setIndex(pdfId, { status: 'processing', at: Date.now() });
    try {
      var bytes = await db.pdfs.getData(pdfId);
      if (!bytes) throw new Error('ফাইলের ডেটা পাওয়া যায়নি');
      var lib = await deps.loadLib();
      var ocrLog = { tried: 0, done: [], empty: [], failed: [], skipped: [] };
      var pages = await extractPages(lib, bytes, deps.onProgress, deps.shouldStop, deps.ocr, ocrLog);
      var cls = (await db.getAll('classes')).filter(function (c) { return c.id === f.classId; })[0];
      var sub = (await db.getAll('subjects')).filter(function (s) { return s.id === f.subjectId; })[0];
      var res = build(pages, {
        pdfId: pdfId, classId: f.classId, subjectId: f.subjectId, classNum: cls ? cls.number : 0, edition: f.edition || '', className: cls ? cls.name : '', subjectName: sub ? sub.name : '',
        bookName: f.bookName || f.name
      });
      if (res.chunks.length && res.report.broken) {
        var e1 = { status: 'error', at: Date.now(), pages: pages.length, chunks: 0, warnings: res.report.warnings,
          error: 'এই PDF থেকে বাংলা লেখা সঠিকভাবে বের হচ্ছে না (বর্ণক্রম ভাঙা)। ভাঙা লেখা দিয়ে AI ভুল উত্তর দিত, তাই ইনডেক্স করা হয়নি। অন্য ফাইল (যেমন অফিশিয়াল সাইটের টেক্সট-সহ PDF) চেষ্টা করো, নয়তো JSON ইমপোর্টে নিজে লেখা যোগ করো।' };
        await db.books.saveChunks(pdfId, []); await db.books.setIndex(pdfId, e1);
        return { ok: false, error: e1.error, idx: e1 };
      }
      if (!res.chunks.length) {
        var e0 = { status: 'error', at: Date.now(), pages: pages.length, chunks: 0, ocrPages: res.report.noText, warnings: res.report.warnings,
          error: deps.ocr ? 'OCR করেও পড়ার মতো লেখা পাওয়া যায়নি' + (ocrLog.fatal ? ' (' + ocrLog.fatal + ')' : '') + '। পাতার ছবি ঝাপসা বা OCR ভাষা-ডেটা লোড না হয়ে থাকতে পারে।' : res.report.noText.length === pages.length ? 'এটি স্ক্যান করা PDF মনে হচ্ছে — লেখা নেই। OCR দিয়ে চেষ্টা করা যায় (অ্যাডমিন → AI বই ম্যানেজার → “OCR দিয়ে ইনডেক্স”)।' : 'কোনো লেখা বের করা যায়নি।' };
        await db.books.saveChunks(pdfId, []); await db.books.setIndex(pdfId, e0);
        return { ok: false, error: e0.error, idx: e0 };
      }
      await db.books.saveChunks(pdfId, res.chunks);
      var warns = res.report.warnings.slice();
      if (ocrLog.done.length) warns.unshift(bn(ocrLog.done.length) + 'টি পাতার লেখা OCR (ছবি থেকে পড়া) — ভুল বানান থাকতে পারে। “নমুনা পাঠ”-এর মতো করে যাচাই করো।');
      if (ocrLog.failed.length) warns.push('OCR ব্যর্থ: ' + bn(ocrLog.failed.length) + 'টি পাতা' + (ocrLog.fatal ? ' (' + ocrLog.fatal + ')' : '') + '।');
      if (ocrLog.skipped.length) warns.push(bn(ocrLog.skipped.length) + 'টি পাতায় OCR করা হয়নি (এক দফায় সর্বোচ্চ ' + bn(deps.ocr && deps.ocr.max || OCR_MAX) + ' পাতা)। বইটি ভাগ করে আলাদা PDF বানিয়ে নাও।');
      var idx = { status: res.report.noText.length ? 'partial' : 'done', at: Date.now(), pages: pages.length, chunks: res.chunks.length,
        ocrPages: res.report.noText, ocrUsed: ocrLog.done, garbled: res.report.garbled, warnings: warns };
      await db.books.setIndex(pdfId, idx);
      return { ok: true, idx: idx };
    } catch (e) {
      var ex = { status: 'error', at: Date.now(), error: errMsg(e) };
      try { await db.books.setIndex(pdfId, ex); } catch (e2) { /* ignore */ }
      return { ok: false, error: ex.error, idx: ex };
    }
  }

  /* অ্যাডমিন যাচাইয়ের জন্য: একটি পাতার বের করা লেখা */
  async function samplePage(pdfId, pageNo, loadLib) {
    var bytes = await W.db.pdfs.getData(pdfId);
    if (!bytes) return { ok: false, error: 'ফাইলের ডেটা পাওয়া যায়নি।' };
    try {
      var lib = await loadLib();
      var doc = await lib.getDocument({ data: new Uint8Array(bytes.slice(0)) }).promise;
      try {
        var n = Math.max(1, Math.min(doc.numPages, parseInt(pageNo, 10) || 1)), page = await doc.getPage(n);
        var text = itemsToText((await page.getTextContent()).items);
        return { ok: true, page: n, pages: doc.numPages, text: text };
      } finally { try { doc.destroy(); } catch (e) { /* ignore */ } }
    } catch (e) { return { ok: false, error: errMsg(e) }; }
  }

  W.indexer = {
    clean: clean, itemsToText: itemsToText, detectChapter: detectChapter, sentences: sentences, splitPage: splitPage,
    build: build, visualOrderHits: visualOrderHits, extractPages: extractPages, run: run, samplePage: samplePage, errMsg: errMsg,
    LIMITS: { TARGET: TARGET, MAX: MAX }
  };
})(window);
