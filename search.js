/* WBBSE Smart Study — AI Ask Your Book: খোঁজার ইঞ্জিন (ধাপ B)
   ফোনেই চলে, ইন্টারনেট লাগে না। বাংলা ও ইংরেজি দুটোতেই কাজ করে।
   পদ্ধতি: শব্দ ভাঙা → হালকা “স্টেম” (বিভক্তি ছাঁটা) → BM25 র‍্যাঙ্কিং → কভারেজ যাচাই।
   যথেষ্ট মিল না পেলে `sufficient:false` ফেরায় — তখন “উত্তর পাওয়া যায়নি” বলার ভিত্তি এটাই। */
(function (g) {
  'use strict';
  var W = g.WSS = g.WSS || {};

  var BN_DIG = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
  var STOP = {};
  ('এবং ও এর এই এটি ওই সেই যে যা কী কি কে কেন কখন কোথায় কীভাবে কিভাবে কত কোন কোনটি হয় হয়ে হল হলো হবে হচ্ছে হয়েছে আছে ছিল থেকে করে করা করো কর করতে জন্য সঙ্গে সাথে ভাবে না নয় বা অথবা তবে কিন্তু যদি তাহলে তার তাদের আমরা আমি তুমি সে তারা এক একটি একটা মধ্যে পর পরে আগে উপর নিচে দিয়ে বলো বলে বলা লেখো কয়টি কয়টা কয় বর্ণনা ব্যাখ্যা কাকে কাদের কাকে ' +
    'a an the is are was were be been of in on at to for from by with and or not no what which who whom whose why when where how do does did can could should would will shall may might this that these those it its as into about than then there their them they we you your i he she his her explain describe write give state define').split(' ').forEach(function (w) { STOP[w] = 1; });

  var BN_SUF = ['গুলোর', 'গুলির', 'গুলিকে', 'গুলোকে', 'গুলো', 'গুলি', 'দের', 'েরা', 'ের', 'টির', 'টার', 'টিকে', 'টাকে', 'টি', 'টা', 'কে', 'তে', 'রা', 'র', 'ে', 'য়', 'ও'];
  function cps(s) { return Array.from(s).length; }

  function normalize(t) {
    t = String(t == null ? '' : t);
    try { t = t.normalize('NFC'); } catch (e) { /* ignore */ }
    return t.toLowerCase().replace(/[​-‏﻿­]/g, '').replace(/[০-৯]/g, function (d) { return BN_DIG[d]; });
  }
  function stem(w) {
    if (/^[a-z]+$/.test(w)) {                     /* ইংরেজি */
      if (w.length > 5 && /ies$/.test(w)) return w.slice(0, -3) + 'y';
      if (w.length > 5 && /(ing|ed)$/.test(w)) return w.replace(/(ing|ed)$/, '');
      if (w.length > 4 && /s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1);
      return w;
    }
    if (/[ঀ-৿]/.test(w)) {              /* বাংলা: সবচেয়ে লম্বা বিভক্তি একবার ছাঁটো, অন্তত ২টি অক্ষর রেখে */
      for (var i = 0; i < BN_SUF.length; i++) {
        var sf = BN_SUF[i];
        if (w.length > sf.length && w.slice(-sf.length) === sf && cps(w.slice(0, -sf.length)) >= 2) return w.slice(0, -sf.length);
      }
    }
    return w;
  }
  /* লেখা → স্টেমের তালিকা (স্টপওয়ার্ড বাদে) */
  function tokens(text, keepStop) {
    var out = [];
    normalize(text).split(/[^\p{L}\p{M}\p{N}]+/u).forEach(function (w) {
      if (!w) return;
      if (!keepStop && STOP[w]) return;
      if (w.length < 2 && !/[0-9]/.test(w)) return;
      out.push(stem(w));
    });
    return out;
  }

  /* ---------- সূচি (BM25) ---------- */
  var K1 = 1.2, B = 0.75;
  function buildIndex(chunks) {
    var docs = [], df = {}, vocab = {}, total = 0;
    (chunks || []).forEach(function (c, i) {
      var tf = {}, tk = tokens(c.text, true);
      tk.forEach(function (t) { tf[t] = (tf[t] || 0) + 1; });
      Object.keys(tf).forEach(function (t) { df[t] = (df[t] || 0) + 1; vocab[t] = 1; });
      docs.push({ c: c, tf: tf, len: tk.length || 1, norm: normalize(c.text) });
      total += tk.length || 1;
    });
    return { docs: docs, df: df, vocab: Object.keys(vocab), N: docs.length, avg: docs.length ? total / docs.length : 1 };
  }
  function idf(ix, t) { var n = ix.df[t] || 0; return Math.log(1 + (ix.N - n + 0.5) / (n + 0.5)); }

  /* শব্দ সূচিতে নেই হলে, প্রায় একই শুরুর শব্দগুলো (যেমন বানানের ছোট ভেদ) খোঁজো */
  function expand(ix, t) {
    if (ix.df[t]) return [{ t: t, w: 1 }];
    var res = [], minP = Math.min(4, Array.from(t).length);
    if (minP < 3) return res;
    for (var i = 0; i < ix.vocab.length; i++) {
      var v = ix.vocab[i];
      if (Math.abs(v.length - t.length) > 3) continue;
      var k = 0, L = Math.min(v.length, t.length);
      while (k < L && v.charCodeAt(k) === t.charCodeAt(k)) k++;
      if (k >= minP && k >= Math.floor(Math.min(v.length, t.length) * 0.7)) res.push({ t: v, w: 0.6 });
      if (res.length >= 6) break;
    }
    return res;
  }

  /* opts: { topK, minCoverage, minScore } — ফেরত: { hits, sufficient, terms, reason } */
  function query(ix, q, opts) {
    opts = opts || {};
    var topK = opts.topK || 6, terms = Array.from(new Set(tokens(q)));
    var res = { hits: [], sufficient: false, terms: terms, reason: '' };
    if (!terms.length) { res.reason = 'প্রশ্নে খোঁজার মতো শব্দ নেই।'; return res; }
    if (!ix || !ix.N) { res.reason = 'খোঁজার জন্য কোনো বই নেই।'; return res; }
    var qn = normalize(q).replace(/\s+/g, ' ').trim();
    var plans = terms.map(function (t) { return { t: t, ex: expand(ix, t), idf: 0 }; });
    /* বইয়ে একেবারেই নেই এমন শব্দও পুরো ওজন পায় — না মিললে কভারেজ কমবে (নইলে অচেনা শব্দ চুপচাপ বাদ পড়ত) */
    var missW = Math.log(1 + (ix.N + 0.5) / 0.5);
    plans.forEach(function (p) { p.idf = p.ex.length ? Math.max.apply(null, p.ex.map(function (e) { return idf(ix, e.t) * e.w; })) : missW; });
    var maxIdf = plans.reduce(function (a, p) { return a + p.idf; }, 0);
    var scored = [];
    ix.docs.forEach(function (d, di) {
      var s = 0, hit = 0, hitIdf = 0, matched = [];
      plans.forEach(function (p) {
        var best = 0;
        p.ex.forEach(function (e) {
          var f = d.tf[e.t]; if (!f) return;
          var sc = idf(ix, e.t) * e.w * (f * (K1 + 1)) / (f + K1 * (1 - B + B * d.len / ix.avg));
          if (sc > best) best = sc;
        });
        if (best > 0) { s += best; hit++; hitIdf += p.idf; matched.push(p.t); }
      });
      if (!hit) return;
      if (qn.length >= 6 && d.norm.indexOf(qn) >= 0) s *= 1.5;   /* প্রশ্নের পুরো বাক্যাংশ হুবহু মিললে বাড়তি */
      scored.push({ chunk: d.c, score: s, coverage: maxIdf ? hitIdf / maxIdf : 0, matched: matched, hitCount: hit, di: di });
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    res.hits = scored.slice(0, topK);
    var top = res.hits[0];
    var minCov = opts.minCoverage == null ? 0.5 : opts.minCoverage, minScore = opts.minScore == null ? 0 : opts.minScore;
    /* যথেষ্ট কি না: সেরা টুকরোয় প্রশ্নের গুরুত্বপূর্ণ শব্দের অন্তত ৫০% (idf-ভারে) মিলতে হবে, এবং একাধিক শব্দের প্রশ্নে কমপক্ষে ২টি শব্দ।
       এটি অনুমতি-ছাঁকনি মাত্র; চূড়ান্ত “বইয়ে নেই” সিদ্ধান্তে AI-কেও শুধু বইয়ের অংশ থেকে উত্তর দিতে বাধ্য করা হবে (ধাপ C)। */
    if (top && top.coverage >= minCov && top.score > minScore && (terms.length === 1 || top.hitCount >= 2)) res.sufficient = true;
    else res.reason = top ? 'প্রশ্নের মূল শব্দগুলোর যথেষ্ট অংশ কোনো টুকরোয় মেলেনি।' : 'কোনো মিল পাওয়া যায়নি।';
    return res;
  }

  /* ---------- কোন টুকরোগুলো খোঁজার যোগ্য ---------- */
  function subjKey(s) { return normalize(s).replace(/\s+/g, ' ').trim(); }
  /* সূত্র: ডিভাইসের নিজের ইনডেক্স (AI চালু ও ইনডেক্স প্রস্তুত) + আনা বুক প্যাক। opts: {classNum, subjectName, bookKey, includeDisabled} */
  async function eligible(opts) {
    opts = opts || {};
    var db = W.db, pdfs = await db.getAll('pdfs'), packs = await db.packs.list(), all = await db.books.all();
    var off = {};   /* বন্ধ ক্লাসের বই ছাত্রের AI-তে আসে না (অ্যাডমিনের পরীক্ষায় includeDisabled দিলে আসে) */
    if (!opts.includeDisabled) (await db.getAll('classes')).forEach(function (k) { if (k.active === false) off[k.number] = 1; });
    var okLocal = {}, localIds = {};
    pdfs.forEach(function (f) {
      localIds[f.id] = 1;
      var st = f.idx && f.idx.status;
      if ((st === 'done' || st === 'partial') && (f.aiEnabled || opts.includeDisabled)) okLocal[f.id] = 1;
    });
    var okPack = {};
    packs.forEach(function (m) { if (!(localIds[m.id] && pdfs.some(function (f) { return f.id === m.id && f.idx && f.idx.status === 'done'; }))) okPack[m.id] = 1; });
    var out = all.filter(function (c) {
      if (c.pdfId.indexOf('pack:') === 0) { if (!okPack[c.pdfId.slice(5)]) return false; }
      else if (!okLocal[c.pdfId]) return false;
      if (c.classNum && off[c.classNum]) return false;
      if (opts.classNum && c.classNum && Number(c.classNum) !== Number(opts.classNum)) return false;
      if (opts.subjectName && subjKey(c.subjectName) !== subjKey(opts.subjectName)) return false;
      if (opts.bookKey && c.pdfId !== opts.bookKey) return false;
      if (opts.chapter && c.chapter !== opts.chapter) return false;
      return true;
    });
    return out;
  }

  /* এক ধাপে খোঁজা (ছোট ডেটায় প্রতিবার সূচি বানায়; ধাপ D-তে ক্যাশ হবে) */
  var CACHE = { key: '', ix: null };
  async function search(q, opts) {
    var list = await eligible(opts);
    var key = list.length + ':' + (list[0] ? list[0].id : '') + ':' + (list.length ? list[list.length - 1].id : '') + ':' + JSON.stringify(opts || {});
    if (CACHE.key !== key) { CACHE = { key: key, ix: buildIndex(list) }; }
    var r = query(CACHE.ix, q, opts);
    r.searched = list.length;
    return r;
  }
  function resetCache() { CACHE = { key: '', ix: null }; }

  /* হিটের চারপাশের টুকরো (একই পাতার আগের/পরের অংশ) — AI-কে বেশি প্রসঙ্গ দিতে */
  function neighbours(ix, hit, n) {
    var out = [], d = ix.docs, i = hit.di;
    for (var k = 1; k <= (n || 1); k++) {
      [i - k, i + k].forEach(function (j) { if (d[j] && d[j].c.pdfId === hit.chunk.pdfId && Math.abs(d[j].c.page - hit.chunk.page) <= 1) out.push(d[j].c); });
    }
    return out;
  }

  W.search = { normalize: normalize, stem: stem, tokens: tokens, buildIndex: buildIndex, query: query, eligible: eligible, search: search, resetCache: resetCache, neighbours: neighbours };
})(window);
