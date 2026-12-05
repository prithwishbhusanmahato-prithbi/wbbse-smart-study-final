/* WBBSE Smart Study — AI Ask Your Book: AI সংযোগ মডিউল (ধাপ C)
   ক্রম: ফোনে বইয়ে খোঁজো → যথেষ্ট মিল না পেলে AI ডাকাই হয় না (“পাওয়া যায়নি”) → মিললে নিরাপদ প্রক্সিকে বইয়ের অংশসহ প্রশ্ন পাঠাও
   → উত্তর যাচাই করে পাতার সূত্র ফোনের নিজের তথ্য থেকে বসাও। পাতার নম্বর AI কখনো বানাতে পারে না।
   এখানে কোনো API কী নেই; কী শুধু প্রক্সির সার্ভার-সেটিংসে (proxy/worker.js)। */
(function (g) {
  'use strict';
  var W = g.WSS = g.WSS || {};
  var NOT_FOUND = 'এই প্রশ্নের উত্তর নির্বাচিত পাঠ্যবইয়ে পাওয়া যায়নি।';
  var FORMATS = { simple: 'সহজ ব্যাখ্যা', short: 'সংক্ষিপ্ত (২ নম্বর)', medium: 'মাঝারি (৩–৫ নম্বর)', long: 'বিস্তারিত (৫–১০ নম্বর)', points: 'পয়েন্ট আকারে' };
  var MAX_PASSAGES = 5, MAX_CHARS = 8000, TIMEOUT = 30000;

  function validProxy(u) {
    u = String(u || '').trim().replace(/\/+$/, '');
    if (!u) return '';
    if (/^https:\/\/[A-Za-z0-9.\-]+(:\d+)?(\/[A-Za-z0-9._~\-\/]*)?$/.test(u)) return u;
    if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/[A-Za-z0-9._~\-\/]*)?$/.test(u)) return u;   /* শুধু নিজের কম্পিউটারে পরীক্ষার জন্য */
    return '';
  }
  /* কার্যকর সেটিং: এই ডিভাইসে অ্যাডমিন যা দিয়েছে, নইলে books/index.json থেকে আসা */
  function cfg() {
    var loc = W.ls.get('aiCfg', null), rem = W.ls.get('aiRemote', null), out = { enabled: false, proxyUrl: '', source: 'none' };
    if (loc && typeof loc === 'object' && (loc.proxyUrl || loc.enabled !== undefined)) { out = { enabled: !!loc.enabled, proxyUrl: validProxy(loc.proxyUrl), source: 'local' }; }
    else if (rem && typeof rem === 'object') { out = { enabled: !!rem.enabled, proxyUrl: validProxy(rem.proxy), source: 'remote' }; }
    out.ready = !!(out.enabled && out.proxyUrl);
    return out;
  }
  function setCfg(c) { W.ls.set('aiCfg', { enabled: !!c.enabled, proxyUrl: validProxy(c.proxyUrl) }); }

  /* ---------- ব্যবহারের হিসাব (শুধু এই ডিভাইসের) ---------- */
  function today() { return new Date().toISOString().slice(0, 10); }
  function usage() {
    var u = W.ls.get('aiUsage', null);
    if (!u || typeof u !== 'object') u = { total: { asked: 0, answered: 0, notFound: 0, errors: 0, tin: 0, tout: 0 }, day: today(), d: { asked: 0, answered: 0, notFound: 0, errors: 0, tin: 0, tout: 0 } };
    if (u.day !== today()) { u.day = today(); u.d = { asked: 0, answered: 0, notFound: 0, errors: 0, tin: 0, tout: 0 }; }
    return u;
  }
  function bump(k, n, tin, tout) {
    var u = usage(); n = n || 1;
    [u.d, u.total].forEach(function (o) { o[k] = (o[k] || 0) + n; if (tin) o.tin += tin; if (tout) o.tout += tout; });
    W.ls.set('aiUsage', u);
  }

  function logErr(code) { var l = W.ls.get('aiLog', []); if (!Array.isArray(l)) l = []; l.push({ at: Date.now(), code: String(code || '').slice(0, 20) }); W.ls.set('aiLog', l.slice(-20)); }
  function log() { var l = W.ls.get('aiLog', []); return Array.isArray(l) ? l : []; }
  function resetUsage() { W.ls.set('aiUsage', null); W.ls.set('aiLog', []); }

  /* ---------- প্রসঙ্গ সাজানো ---------- */
  function buildPassages(hits) {
    var out = [], total = 0;
    (hits || []).slice(0, MAX_PASSAGES).forEach(function (h) {
      var c = h.chunk, t = String(c.text || '').slice(0, 1400);
      if (total + t.length > MAX_CHARS) return;
      total += t.length;
      out.push({ chunk: c, wire: { book: c.bookName || '', chapter: c.chapter || '', text: t } });
    });
    return out;
  }

  /* উত্তরের শব্দগুলোর কত অংশ উদ্ধৃত অংশগুলোয় আছে (০–১)। কম হলে সতর্কবার্তা দেখানো হয়। */
  function grounding(answer, texts) {
    var a = Array.from(new Set(W.search.tokens(answer))).filter(function (t) { return Array.from(t).length >= 2; });
    if (!a.length) return 1;
    var have = {}; W.search.tokens(texts.join(' '), true).forEach(function (t) { have[t] = 1; });
    var hit = a.filter(function (t) { return have[t]; }).length;
    return hit / a.length;
  }

  function withTimeout(f, url, init, ms) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, timer = null;
    if (ctl) { init.signal = ctl.signal; timer = setTimeout(function () { ctl.abort(); }, ms); }
    return f(url, init).then(function (r) { clearTimeout(timer); return r; }, function (e) { clearTimeout(timer); throw e; });
  }

  /* opts: { question, classNum, subjectName, bookKey, chapter, format, lang, history:[{q,a}], fetch } */
  async function ask(opts) {
    opts = opts || {};
    var q = String(opts.question || '').trim();
    if (!q) return { ok: false, error: 'প্রশ্ন লেখো।' };
    if (q.length > 500) return { ok: false, error: 'প্রশ্ন একটু ছোট করো (সর্বোচ্চ ৫০০ অক্ষর)।' };
    bump('asked');
    var filters = { classNum: opts.classNum || 0, subjectName: opts.subjectName || '', bookKey: opts.bookKey || '', chapter: opts.chapter || '' };
    var r = await W.search.search(q, filters);
    var closest = (r.hits || []).slice(0, 3);
    if (!r.sufficient) {
      bump('notFound');
      return { ok: true, found: false, source: 'local', message: NOT_FOUND, reason: r.reason || '', closest: closest, searched: r.searched };
    }
    var c = cfg(), ps = buildPassages(r.hits);
    var searchOnly = function (why, code) { return { ok: true, found: true, mode: 'search', note: why, aiError: code || '', passages: ps.map(function (p) { return p.chunk; }), searched: r.searched }; };
    if (!c.ready) return searchOnly('AI এখন চালু নেই। বইয়ে পাওয়া অংশগুলো নিচে দেওয়া হলো।', 'off');
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return searchOnly('ইন্টারনেট নেই, তাই AI-র উত্তর পাওয়া গেল না। বইয়ে পাওয়া অংশগুলো দেখো।', 'offline');
    var f = opts.fetch || (g.fetch && g.fetch.bind(g));
    if (!f) return searchOnly('এই ব্রাউজারে AI ডাকা যায় না।', 'nofetch');
    var body = { question: q, passages: ps.map(function (p) { return p.wire; }), format: FORMATS[opts.format] ? opts.format : 'simple', lang: opts.lang === 'en' ? 'en' : 'bn', classNum: opts.classNum || 0, subject: opts.subjectName || '', history: (opts.history || []).slice(-3) };
    var res, data;
    try {
      res = await withTimeout(f, c.proxyUrl + '/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, TIMEOUT);
      try { data = await res.json(); } catch (e) { data = null; }
    } catch (e) {
      bump('errors'); logErr(e && e.name === 'AbortError' ? 'timeout' : 'network');
      return searchOnly(e && e.name === 'AbortError' ? 'AI সময়মতো উত্তর দেয়নি। বইয়ে পাওয়া অংশগুলো দেখো।' : 'AI-র সঙ্গে যোগাযোগ করা যায়নি। বইয়ে পাওয়া অংশগুলো দেখো।', 'network');
    }
    if (!res.ok || !data) {
      bump('errors'); logErr((data && data.code) || 'http' + res.status);
      var msg = (data && data.error) ? data.error : 'AI এখন পাওয়া যাচ্ছে না।';
      return searchOnly(msg + ' বইয়ে পাওয়া অংশগুলো নিচে দেওয়া হলো।', (data && data.code) || 'http' + res.status);
    }
    var tin = data.usage && data.usage.in || 0, tout = data.usage && data.usage.out || 0;
    /* ক্লায়েন্ট-পক্ষের যাচাই: প্রক্সির উত্তরও বিশ্বাস না করে আবার দেখা */
    var used = (Array.isArray(data.used) ? data.used : []).map(function (x) { var m = /^P(\d+)$/.exec(String(x)); return m ? Number(m[1]) - 1 : -1; })
      .filter(function (i, k, a) { return i >= 0 && i < ps.length && a.indexOf(i) === k; });
    var ans = typeof data.book_answer === 'string' ? data.book_answer.trim() : '';
    if (data.found !== true || !ans || !used.length) {
      bump('answered', 0, tin, tout); bump('notFound');
      return { ok: true, found: false, source: 'ai', message: NOT_FOUND, closest: closest, searched: r.searched };
    }
    bump('answered', 1, tin, tout);
    var cites = used.map(function (i, n) {
      var ch = ps[i].chunk;
      return { n: n + 1, book: ch.bookName || '', chapter: ch.chapter || '', page: ch.page, className: ch.className || '', subjectName: ch.subjectName || '', pdfId: ch.pdfId.indexOf('pack:') === 0 ? '' : ch.pdfId, packId: ch.packId || '', quote: ch.text.slice(0, 160) };
    });
    var gr = grounding(ans, used.map(function (i) { return ps[i].chunk.text; }));
    return {
      ok: true, found: true, mode: 'ai', bookAnswer: ans, extra: typeof data.extra_explanation === 'string' ? data.extra_explanation.trim() : '',
      followups: (Array.isArray(data.followups) ? data.followups : []).filter(function (x) { return typeof x === 'string' && x.trim(); }).slice(0, 3),
      citations: cites, grounding: gr, lowGrounding: gr < 0.35, usage: { in: tin, out: tout }, searched: r.searched
    };
  }

  async function health(url, f) {
    var u = validProxy(url); if (!u) return { ok: false, error: 'ঠিকানা ঠিক নেই। https:// দিয়ে শুরু হতে হবে।' };
    f = f || (g.fetch && g.fetch.bind(g)); if (!f) return { ok: false, error: 'এই ব্রাউজারে পরীক্ষা করা যায় না।' };
    try {
      var r = await withTimeout(f, u + '/health', { method: 'GET' }, 10000), j = await r.json();
      if (!r.ok || !j || j.service !== 'wbbse-smart-study-proxy') return { ok: false, error: 'এই ঠিকানায় আমাদের প্রক্সি পাওয়া যায়নি।' };
      return { ok: true, configured: !!j.configured, provider: j.provider || '' };
    } catch (e) { return { ok: false, error: 'প্রক্সির সঙ্গে যোগাযোগ করা যায়নি (ঠিকানা ভুল, ইন্টারনেট নেই, বা অনুমতি নেই)।' }; }
  }

  async function remoteUsage(url, token, f) {
    var u = validProxy(url); if (!u) return { ok: false, error: 'ঠিকানা ঠিক নেই।' };
    if (!token) return { ok: false, error: 'অ্যাডমিন টোকেন লেখো।' };
    f = f || (g.fetch && g.fetch.bind(g));
    try {
      var r = await withTimeout(f, u + '/usage', { method: 'GET', headers: { 'x-admin-token': token } }, 10000), j = await r.json();
      if (r.status === 401) return { ok: false, error: 'টোকেন মেলেনি (বা প্রক্সিতে ADMIN_TOKEN সেট করা নেই)।' };
      if (!r.ok || !j || j.ok !== true) return { ok: false, error: 'প্রক্সি থেকে হিসাব পাওয়া যায়নি।' };
      return { ok: true, day: j.day, total: j.total, cap: j.cap, durable: !!j.durable };
    } catch (e) { return { ok: false, error: 'প্রক্সির সঙ্গে যোগাযোগ করা যায়নি।' }; }
  }
  W.ai = { log: log, resetUsage: resetUsage, remoteUsage: remoteUsage, NOT_FOUND: NOT_FOUND, FORMATS: FORMATS, validProxy: validProxy, cfg: cfg, setCfg: setCfg, usage: usage, ask: ask, health: health, buildPassages: buildPassages, grounding: grounding };
})(window);
