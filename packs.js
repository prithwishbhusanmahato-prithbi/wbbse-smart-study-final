/* WBBSE Smart Study — AI Ask Your Book: বুক প্যাক (ধাপ B)
   বুক প্যাক = একটি বইয়ের “লেখার টুকরো + পাতার নম্বর” সূচি (JSON)। PDF-এর বদলে এটাই ছাত্রদের ফোনে যায়।
   অ্যাডমিন প্যাকগুলো ZIP হিসেবে এক্সপোর্ট করে অ্যাপের `books/` ফোল্ডারে রেখে হোস্ট করে;
   ছাত্রের অ্যাপ `books/index.json` দেখে নতুন/বদলানো বই নিজে নামিয়ে ফোনে রাখে (অফলাইনেও খোঁজা চলে)। */
(function (g) {
  'use strict';
  var W = g.WSS = g.WSS || {};
  var FORMAT = 'wbbse-book-pack', INDEX_FORMAT = 'wbbse-book-index', VERSION = 1;
  var MAX_BYTES = 25 * 1024 * 1024, MAX_CHUNKS = 30000, MAX_TEXT = 4000;

  function fnv(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; }
    return ('00000000' + h.toString(16)).slice(-8);
  }
  function fileSafe(id) { return String(id).replace(/[^A-Za-z0-9_\-]/g, '_'); }

  /* ---------- ZIP (শুধু সংরক্ষণ, সংকোচন নেই) ---------- */
  var CRC_T = null;
  function crc32(u8) {
    if (!CRC_T) { CRC_T = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); CRC_T[n] = c >>> 0; } }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) crc = CRC_T[(crc ^ u8[i]) & 255] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function zipStore(files) {   /* files: [{name, data:Uint8Array}] */
    var enc = new TextEncoder(), parts = [], central = [], off = 0, dt = new Date();
    var dosT = ((dt.getHours() << 11) | (dt.getMinutes() << 5) | (dt.getSeconds() >> 1)) & 0xFFFF;
    var dosD = (((dt.getFullYear() - 1980) << 9) | ((dt.getMonth() + 1) << 5) | dt.getDate()) & 0xFFFF;
    files.forEach(function (f) {
      var nm = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, dosT, true); lh.setUint16(12, dosD, true); lh.setUint32(14, crc, true); lh.setUint32(18, sz, true); lh.setUint32(22, sz, true);
      lh.setUint16(26, nm.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), nm, f.data);
      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, dosT, true); ch.setUint16(14, dosD, true); ch.setUint32(16, crc, true); ch.setUint32(20, sz, true); ch.setUint32(24, sz, true);
      ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
      central.push(new Uint8Array(ch.buffer), nm);
      off += 30 + nm.length + sz;
    });
    var cdSize = central.reduce(function (a, p) { return a + p.length; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
    var all = parts.concat(central, [new Uint8Array(end.buffer)]), total = all.reduce(function (a, p) { return a + p.length; }, 0), out = new Uint8Array(total), pos = 0;
    all.forEach(function (p) { out.set(p, pos); pos += p.length; });
    return out;
  }

  /* ---------- প্যাক তৈরি ---------- */
  /* একটি ইনডেক্স-করা বই থেকে প্যাক বানায়। ফেরত: { ok, pack } */
  async function buildPack(pdfId, opts) {
    opts = opts || {};
    var db = W.db, f = (await db.getAll('pdfs')).filter(function (x) { return x.id === pdfId; })[0];
    if (!f) return { ok: false, error: 'PDF পাওয়া যায়নি।' };
    var st = f.idx && f.idx.status;
    if (st !== 'done' && st !== 'partial') return { ok: false, error: '“' + (f.bookName || f.name) + '” এখনো ইনডেক্স হয়নি।' };
    var ch = (await db.books.chunksOf(pdfId)).slice().sort(function (a, b) { return a.page - b.page || (a.id < b.id ? -1 : 1); });
    if (!ch.length) return { ok: false, error: '“' + (f.bookName || f.name) + '”-এর কোনো টুকরো নেই। আবার ইনডেক্স করো।' };
    var chapters = [], cmap = {};
    var rows = ch.map(function (c) {
      if (!(c.chapter in cmap)) { cmap[c.chapter] = chapters.length; chapters.push(c.chapter); }
      return [c.page, cmap[c.chapter], c.text];
    });
    var cls = (await db.getAll('classes')).filter(function (c) { return c.id === f.classId; })[0];
    var sub = (await db.getAll('subjects')).filter(function (s) { return s.id === f.subjectId; })[0];
    if (!cls || !sub) return { ok: false, error: '“' + (f.bookName || f.name) + '”-এ ক্লাস বা বিষয় ঠিক করা নেই। PDF ম্যানেজারে ক্লাস ও বিষয় দাও।' };
    var pack = {
      format: FORMAT, version: VERSION, created: new Date().toISOString(), id: f.id,
      sig: fnv(rows.map(function (r) { return r[0] + r[2]; }).join('|')),
      book: { name: f.bookName || f.name, edition: f.edition || '', classNum: cls.number, subjectName: sub.name, pages: (f.idx && f.idx.pages) || 0, pdf: opts.withPdf ? 'books/' + fileSafe(f.id) + '.pdf' : '' },
      chapters: chapters, chunks: rows
    };
    return { ok: true, pack: pack, file: f };
  }
  function packFile(id) { return 'books/' + fileSafe(id) + '.json'; }

  /* সব (বা বাছাই করা) AI-চালু বই → ফাইলের তালিকা + index.json। ফেরত: { ok, files, skipped, zip } */
  async function exportAll(opts) {
    opts = opts || {};
    var db = W.db, list = (await db.getAll('pdfs')).filter(function (f) { return f.aiEnabled && (!opts.ids || opts.ids.indexOf(f.id) >= 0); });
    var files = [], index = [], skipped = [], enc = new TextEncoder();
    for (var i = 0; i < list.length; i++) {
      var r = await buildPack(list[i].id, opts);
      if (!r.ok) { skipped.push(r.error); continue; }
      var json = JSON.stringify(r.pack);
      files.push({ name: packFile(r.pack.id), data: enc.encode(json) });
      var pdfBytes = null;
      if (opts.withPdf) {
        pdfBytes = await db.pdfs.getData(r.file.id);
        if (pdfBytes) files.push({ name: r.pack.book.pdf, data: new Uint8Array(pdfBytes) }); else r.pack.book.pdf = '';
      }
      index.push({ id: r.pack.id, name: r.pack.book.name, edition: r.pack.book.edition, classNum: r.pack.book.classNum, subjectName: r.pack.book.subjectName,
        pages: r.pack.book.pages, chunks: r.pack.chunks.length, sig: r.pack.sig, file: packFile(r.pack.id), pdf: pdfBytes ? r.pack.book.pdf : '' });
    }
    if (!index.length) return { ok: false, error: skipped.length ? skipped[0] : 'AI-র জন্য চালু করা কোনো বই নেই। আগে বই ইনডেক্স করে “AI প্রশ্নের জন্য চালু” করো।', skipped: skipped };
    /* AI-র সেটিং (প্রক্সির ঠিকানা গোপন নয়; API কী নয়) ছাত্রদের কাছে পৌঁছাতে index.json-এ দেওয়া হয় */
    var idxObj = { format: INDEX_FORMAT, version: VERSION, created: new Date().toISOString(), books: index };
    var aic = W.ai ? W.ai.cfg() : null;
    if (aic && aic.source === 'local' && aic.proxyUrl && !/^http:\/\/(localhost|127\.)/.test(aic.proxyUrl)) idxObj.ai = { enabled: !!aic.enabled, proxy: aic.proxyUrl };
    files.unshift({ name: 'books/index.json', data: enc.encode(JSON.stringify(idxObj)) });
    files.push({ name: 'books/README.txt', data: enc.encode('এই ফোল্ডারটি অ্যাপের index.html-এর পাশে (একই জায়গায়) রেখে হোস্ট করো।\nছাত্রদের অ্যাপ নিজে নিজে index.json দেখে বইয়ের তথ্য নামিয়ে নেবে।\n') });
    return { ok: true, files: files, index: index, skipped: skipped, zip: zipStore(files) };
  }

  /* ---------- প্যাক যাচাই ও ইমপোর্ট ---------- */
  function validate(p) {
    var errors = [];
    if (!p || typeof p !== 'object') return { ok: false, errors: ['ফাইলটি বুক প্যাক নয়।'] };
    if (p.format !== FORMAT) errors.push('এটি বুক প্যাক ফাইল নয় (format মেলেনি)।');
    if (p.version !== VERSION) errors.push('প্যাকের সংস্করণ সমর্থিত নয়।');
    if (typeof p.id !== 'string' || !/^[A-Za-z0-9_\-]{1,80}$/.test(p.id)) errors.push('প্যাকের id ঠিক নেই।');
    var b = p.book || {};
    if (!b.name || typeof b.name !== 'string') errors.push('বইয়ের নাম নেই।');
    if (!(Number(b.classNum) >= 1 && Number(b.classNum) <= 12)) errors.push('ক্লাস ঠিক নেই।');
    if (!b.subjectName || typeof b.subjectName !== 'string') errors.push('বিষয়ের নাম নেই।');
    if (!Array.isArray(p.chapters) || !Array.isArray(p.chunks)) errors.push('অধ্যায় বা টুকরোর তালিকা নেই।');
    else {
      if (!p.chunks.length) errors.push('কোনো টুকরো নেই।');
      if (p.chunks.length > MAX_CHUNKS) errors.push('টুকরো অনেক বেশি (সর্বোচ্চ ' + MAX_CHUNKS + ')।');
      for (var i = 0; i < p.chunks.length && !errors.length; i++) {
        var r = p.chunks[i];
        if (!Array.isArray(r) || !(r[0] >= 1) || Math.floor(r[0]) !== r[0] || typeof r[2] !== 'string' || !r[2].trim() || r[2].length > MAX_TEXT || !(r[1] >= 0 && r[1] < p.chapters.length)) { errors.push('টুকরো ' + (i + 1) + ' ঠিক নেই।'); }
      }
    }
    return { ok: !errors.length, errors: errors };
  }
  function clip(s, n) { return String(s == null ? '' : s).slice(0, n); }
  async function importPack(p) {
    var v = validate(p);
    if (!v.ok) return { ok: false, error: v.errors[0], errors: v.errors };
    var b = p.book, rows = p.chunks.map(function (r, i) {
      return { id: 'pack:' + p.id + ':' + i, pdfId: 'pack:' + p.id, packId: p.id, src: 'pack', classId: '', subjectId: '', classNum: Number(b.classNum), className: 'ক্লাস ' + W.bn(Number(b.classNum)),
        subjectName: clip(b.subjectName, 80), bookName: clip(b.name, 120), edition: clip(b.edition, 40), chapter: clip(p.chapters[r[1]], 120), page: r[0], text: r[2], len: r[2].length };
    });
    var meta = { id: p.id, name: clip(b.name, 120), edition: clip(b.edition, 40), classNum: Number(b.classNum), subjectName: clip(b.subjectName, 80), pages: b.pages || 0, chunks: rows.length,
      sig: p.sig || '', pdf: typeof b.pdf === 'string' && /^books\/[A-Za-z0-9_\-]+\.pdf$/.test(b.pdf) ? b.pdf : '', loadedAt: Date.now() };
    await W.db.packs.put(meta, rows);
    if (W.search) W.search.resetCache();
    return { ok: true, meta: meta };
  }
  async function importText(text) {
    if (text.length > MAX_BYTES) return { ok: false, error: 'ফাইলটি অনেক বড়।' };
    var j; try { j = JSON.parse(text); } catch (e) { return { ok: false, error: 'ফাইলটি পড়া যায়নি (JSON ভুল)।' }; }
    return importPack(j);
  }

  /* ---------- হোস্ট করা `books/` থেকে নামানো ---------- */
  var SYNC_KEY = 'packSync';
  async function sync(opts) {
    opts = opts || {};
    var f = opts.fetch || (g.fetch && g.fetch.bind(g)), base = opts.base || 'books/';
    if (!f) return { ok: false, error: 'এই ব্রাউজারে নামানো সম্ভব নয়।' };
    var res = { ok: true, checked: 0, added: 0, updated: 0, same: 0, errors: [], none: false };
    var idx;
    try {
      var r = await f(base + 'index.json', { cache: 'no-store' });
      if (!r.ok) { res.none = true; res.ok = r.status === 404; res.error = r.status === 404 ? '' : 'বইয়ের তালিকা পাওয়া যায়নি।'; if (res.none && r.status === 404) return finish(res); return finish(res); }
      idx = await r.json();
    } catch (e) { res.ok = false; res.offline = true; res.error = 'ইন্টারনেট নেই বা তালিকা পড়া যায়নি।'; return finish(res); }
    if (!idx || idx.format !== INDEX_FORMAT || !Array.isArray(idx.books)) { res.ok = false; res.error = 'books/index.json ঠিক নেই।'; return finish(res); }
    try {                                   /* AI-র সেটিং: ঠিকানা যাচাই করে রাখো; না থাকলে আগেরটা মুছো */
      var aiv = idx.ai && W.ai ? { enabled: !!idx.ai.enabled, proxy: W.ai.validProxy(idx.ai.proxy) } : null;
      if (aiv && aiv.proxy) W.ls.set('aiRemote', aiv); else W.ls.set('aiRemote', null);
    } catch (eAi) { /* ঠিক আছে */ }
    var have = {}; (await W.db.packs.list()).forEach(function (m) { have[m.id] = m; });
    var pdfs = await W.db.getAll('pdfs');
    for (var i = 0; i < idx.books.length; i++) {
      var e = idx.books[i]; res.checked++;
      if (!e || typeof e.file !== 'string' || !/^books\/[A-Za-z0-9_\-]+\.json$/.test(e.file)) { res.errors.push('তালিকার একটি এন্ট্রি ঠিক নেই'); continue; }
      if (have[e.id] && have[e.id].sig === e.sig) { res.same++; continue; }
      if (pdfs.some(function (x) { return x.id === e.id && x.idx && x.idx.status === 'done'; })) { res.same++; continue; }   /* এই ডিভাইসে নিজের ইনডেক্স আছে */
      try {
        var pr = await f(e.file, { cache: 'no-store' });
        if (!pr.ok) { res.errors.push((e.name || e.id) + ': ফাইল নামানো যায়নি'); continue; }
        var imp = await importText(await pr.text());
        if (!imp.ok) { res.errors.push((e.name || e.id) + ': ' + imp.error); continue; }
        if (have[e.id]) res.updated++; else res.added++;
      } catch (err) { res.errors.push((e.name || e.id) + ': নামানো যায়নি'); }
    }
    /* তালিকা থেকে বাদ পড়া বইয়ের প্যাক সরাও */
    var ids = {}; idx.books.forEach(function (e) { if (e) ids[e.id] = 1; });
    var meta = await W.db.packs.list();
    for (var k = 0; k < meta.length; k++) if (!ids[meta[k].id]) { await W.db.packs.remove(meta[k].id); res.removed = (res.removed || 0) + 1; }
    if (res.errors.length) res.ok = false;
    return finish(res);
    function finish(r2) { try { W.ls.set(SYNC_KEY, { at: Date.now(), ok: r2.ok, added: r2.added, updated: r2.updated, none: !!r2.none }); } catch (e2) { /* ignore */ } if (W.search) W.search.resetCache(); return r2; }
  }

  W.packs = { FORMAT: FORMAT, INDEX_FORMAT: INDEX_FORMAT, zipStore: zipStore, crc32: crc32, buildPack: buildPack, exportAll: exportAll, validate: validate, importPack: importPack, importText: importText, sync: sync, fnv: fnv };
})(window);
