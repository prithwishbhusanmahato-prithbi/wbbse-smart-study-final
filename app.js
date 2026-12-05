/* WBBSE Smart Study — মূল অ্যাপ (স্ক্রিন, নেভিগেশন, ক্রিয়া)
   Phase 1: হোম, ক্লাস, বিষয়, অধ্যায়, নোট, MCQ অনুশীলন, SAQ, Activity,
   বুকমার্ক, অগ্রগতি, সার্চ, সেটিংস, অ্যাডমিন লগইন ও ড্যাশবোর্ড। */
(function () {
  'use strict';
  var W = window.WSS, bn = W.bn, ls = W.ls;

  var D = { classes: [], subjects: [], chapters: [], notes: [], mcqs: [], saqs: [], activities: [], pdfs: [], images: [], bookmarks: [], progress: [] };
  var S = { view: 'home', p: {}, stack: [], admin: false, pr: null, stats: null };
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- সহায়ক ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function paras(t) {
    return String(t || '').split(/\n+/).filter(Boolean).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('');
  }
  /* নোটের লেখা সাজানো: "- " দিয়ে শুরু হলে তালিকা; "সংজ্ঞা:", "উদাহরণ:", "সূত্র:" ইত্যাদি দিয়ে শুরু হলে রঙিন বক্স */
  var CALL = { 'সংজ্ঞা': 'def', 'উদাহরণ': 'ex', 'গুরুত্বপূর্ণ': 'key', 'মনে রাখো': 'key', 'সূত্র': 'key', 'প্রথম সূত্র': 'key', 'দ্বিতীয় সূত্র': 'key', 'তৃতীয় সূত্র': 'key' };
  function noteHtml(text) {
    var out = '', inList = false;
    String(text || '').split(/\n+/).filter(Boolean).forEach(function (line) {
      var li = line.match(/^\s*[-•*]\s+(.*)$/);
      if (li) {
        if (!inList) { out += '<ul>'; inList = true; }
        out += '<li>' + esc(li[1]) + '</li>';
        return;
      }
      if (inList) { out += '</ul>'; inList = false; }
      var m = line.match(/^\s*([^:：]{2,16})\s*[:：]\s*(.+)$/);
      if (m && CALL[m[1].trim()]) out += '<p class="call call-' + CALL[m[1].trim()] + '"><b>' + esc(m[1].trim()) + ':</b> ' + esc(m[2]) + '</p>';
      else out += '<p>' + esc(line) + '</p>';
    });
    return out + (inList ? '</ul>' : '');
  }
  function fmtBytes(b) {
    if (b == null) return 'জানা যায়নি';
    if (b < 1024) return bn(b) + ' B';
    if (b < 1048576) return bn((b / 1024).toFixed(1)) + ' KB';
    return bn((b / 1048576).toFixed(1)) + ' MB';
  }
  function byOrder(a, b) { return (a.order || 0) - (b.order || 0); }
  var toastT;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  /* ---------- আইকন ও লোগো ---------- */
  var IC = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V22h16"/>',
    note: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    flask: '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2.2h12.4a1.5 1.5 0 0 0 1.3-2.2L14 9V3"/><path d="M7.5 14h9"/>',
    pdf: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8.5 16.5h1.6a1.2 1.2 0 0 0 0-2.4H8.5v4.2"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    shield: '<path d="M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    back: '<path d="m15 5-7 7 7 7"/>',
    next: '<path d="m9 5 7 7-7 7"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
  };
  function ic(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + (IC[n] || '') + '</svg>'; }

  function logo(sz) {
    var lu = (D.images || []).filter(function (x) { return x.id === 'logo'; })[0];
    if (lu && lu.data) return '<img class="logo-img" src="' + esc(lu.data) + '" width="' + sz + '" height="' + sz + '" alt="">';
    var id = 'lg' + Math.random().toString(36).slice(2, 7);
    return '<svg viewBox="0 0 64 64" width="' + sz + '" height="' + sz + '" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F59E0B"/><stop offset="1" stop-color="#E11D48"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#' + id + ')"/><circle cx="32" cy="14" r="5" fill="#FDE68A"/><path d="M32 22c-5-3-11-3.5-17-2v24c6-1.5 12-1 17 2 5-3 11-3.5 17-2V20c-6-1.5-12-1-17 2z" fill="#fff"/><path d="M32 22v24" stroke="#E11D48" stroke-width="2.4" fill="none"/></svg>';
  }

  /* ---------- ডেটা ---------- */
  async function refresh() {
    var keys = Object.keys(D);
    var r = await Promise.all(keys.map(function (k) { return W.db.getAll(k); }));
    keys.forEach(function (k, i) { D[k] = r[i] || []; });
  }
  var cls = function (id) { return D.classes.find(function (c) { return c.id === id; }); };
  var subj = function (id) { return D.subjects.find(function (s) { return s.id === id; }); };
  var chap = function (id) { return D.chapters.find(function (c) { return c.id === id; }); };
  var subjOf = function (cid) { return D.subjects.filter(function (s) { return s.classId === cid; }).sort(byOrder); };
  var chapOf = function (sid) { return D.chapters.filter(function (c) { return c.subjectId === sid; }).sort(byOrder); };
  /* চালু/বন্ধ ক্লাস: ছাত্রের স্ক্রিনে শুধু চালু ক্লাসের কনটেন্ট দেখায় (active নেই = চালু) */
  var live = function (cid) { var c = cls(cid); return !!c && c.active !== false; };
  var liveClasses = function () { return D.classes.filter(function (c) { return c.active !== false; }); };
  var chapL = function (id) { var c = chap(id); return c && live(c.classId) ? c : undefined; };
  var liveCh = function (chid) { var c = chap(chid); return !!c && live(c.classId); };
  var progL = function () { return D.progress.filter(function (p) { return liveCh(p.chapterId); }); };
  var pdfsL = function () { return D.pdfs.filter(function (f) { return !f.classId || live(f.classId); }); };
  var items = function (arr, chid) { return arr.filter(function (x) { return x.chapterId === chid; }).sort(byOrder); };
  var cnt = function (arr, chid) { return items(arr, chid).length; };
  function prog(chid) {
    return D.progress.find(function (p) { return p.id === chid; }) ||
      { id: chid, chapterId: chid, notesRead: false, mcqBest: 0, mcqTotal: 0, mcqAttempts: 0, lastOpened: 0 };
  }
  function savePg(p) {
    var i = D.progress.findIndex(function (x) { return x.id === p.id; });
    if (i < 0) D.progress.push(p); else D.progress[i] = p;
    return W.db.put('progress', p);
  }
  function touch(chid) { var p = prog(chid); p.lastOpened = Date.now(); savePg(p); }

  /* ---------- পড়ার ধারাবাহিকতা: কোন কোন দিন অ্যাপে পড়া হয়েছে (শুধু এই ডিভাইসে) ---------- */
  var WD = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'];
  function dayKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function markToday() {
    var days = ls.get('days', []) || [], k = dayKey();
    if (days.indexOf(k) < 0) { days.push(k); ls.set('days', days.slice(-400)); }
  }
  function streakInfo() {
    var days = ls.get('days', []) || [], set = {};
    days.forEach(function (x) { set[x] = 1; });
    var d = new Date(), n = 0;
    if (!set[dayKey(d)]) d.setDate(d.getDate() - 1);
    while (set[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    var week = [];
    for (var i = 6; i >= 0; i--) {
      var x = new Date(); x.setDate(x.getDate() - i);
      week.push({ on: !!set[dayKey(x)], label: WD[x.getDay()], today: i === 0 });
    }
    return { streak: n, week: week, total: days.length };
  }
  function streakLine() {
    var st = streakInfo();
    return '<div class="muted small">' + (st.streak ? 'টানা ' + bn(st.streak) + ' দিন পড়ছ — চালিয়ে যাও!' : 'আজ একটি অধ্যায় খুললেই ধারাবাহিকতা শুরু হবে।') + '</div>';
  }
  function fmtDay(ts) { var d = new Date(ts); return bn(d.getDate()) + '/' + bn(d.getMonth() + 1); }
  function pct(chid) {
    var p = prog(chid), parts = [];
    if (cnt(D.notes, chid)) parts.push(p.notesRead ? 1 : 0);
    if (cnt(D.mcqs, chid)) parts.push(p.mcqTotal ? p.mcqBest / p.mcqTotal : 0);
    if (!parts.length) return 0;
    return Math.round(parts.reduce(function (a, b) { return a + b; }, 0) / parts.length * 100);
  }
  /* অধ্যায়ের অবস্থা: new = শুরু হয়নি, going = চলছে, done = নোট পড়া ও MCQ অন্তত একবার করা শেষ */
  function chStatus(chid) {
    var p = prog(chid), hasN = cnt(D.notes, chid) > 0, hasM = cnt(D.mcqs, chid) > 0;
    if (!hasN && !hasM) return 'new';
    if ((!hasN || p.notesRead) && (!hasM || p.mcqAttempts > 0)) return 'done';
    return (p.notesRead || p.mcqAttempts || p.lastOpened) ? 'going' : 'new';
  }
  function statusTag(chid) {
    var st = chStatus(chid);
    return st === 'done' ? '<span class="tag tag-ok">শেষ</span>' : st === 'going' ? '<span class="tag tag-soon">চলছে</span>' : '';
  }
  function subjPct(sid) {
    var chs = chapOf(sid).filter(function (c) { return cnt(D.notes, c.id) || cnt(D.mcqs, c.id); });
    if (!chs.length) return 0;
    return Math.round(chs.reduce(function (a, c) { return a + pct(c.id); }, 0) / chs.length);
  }
  var isBm = function (id) { return D.bookmarks.some(function (b) { return b.id === id; }); };
  function bmId(kind, id) { return kind === 'chapter' ? 'ch:' + id : 'q:' + kind + ':' + id; }
  async function toggleBm(kind, id) {
    var key = bmId(kind, id);
    if (isBm(key)) {
      await W.db.del('bookmarks', key);
      D.bookmarks = D.bookmarks.filter(function (b) { return b.id !== key; });
      toast('বুকমার্ক সরানো হয়েছে');
    } else {
      var rec = { id: key, kind: kind, refId: id, at: Date.now() };
      await W.db.put('bookmarks', rec);
      D.bookmarks.push(rec);
      toast('বুকমার্কে যোগ হয়েছে');
    }
    render(true);
  }
  function clsClass(c) { return !c ? 'g0' : (c.number >= 5 && c.number <= 10) ? 'g' + c.number : 'g' + (5 + (c.number % 6)); }   /* ১১, ১২, ১৩… ও যেকোনো ক্লাসের রং আপনা-আপনি */

  /* ---------- থিম ও ফন্ট ---------- */
  function isDark() {
    var a = document.documentElement.getAttribute('data-theme');
    if (a) return a === 'dark';
    return !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  }
  function applyTheme(t) {
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
    else document.documentElement.removeAttribute('data-theme');
  }
  function setTheme(t) { ls.set('theme', t); applyTheme(t); render(true); }
  function applyFont(px) { document.documentElement.style.setProperty('--fs', px + 'px'); }

  /* ---------- নেভিগেশন ---------- */
  /* ফোনের ব্যাক বোতাম: ব্রাউজারের history আর S.stack একসাথে চলে। H = আমাদের যোগ করা history এন্ট্রি */
  var H = 0, ignorePop = 0;
  function hPush() { if (ignorePop > 0) return; try { history.pushState({ wss: 1, n: H + 1 }, ''); H++; } catch (e) { /* ignore */ } }
  function hClear() {
    if (H > 0) { var n = H; H = 0; ignorePop++; try { history.go(-n); } catch (e) { ignorePop--; } }
  }
  function go(v, p, o) {
    o = o || {};
    if (o.top) {
      S.stack = []; hClear();
      /* হোম ছাড়া অন্য ট্যাব থেকে ব্যাক চাপলে আগে হোমে যাবে, তারপর অ্যাপ বন্ধ */
      if (v !== 'home') setTimeout(function () { if (S.view !== 'home' && H === 0 && ignorePop === 0 && S.stack.length === 0) hPush(); }, 150);
    }
    else if (!o.replace) { S.stack.push({ view: S.view, p: S.p }); hPush(); }
    S.view = v; S.p = p || {};
    if (v === 'ask') AK.lib = null;
    if (v === 'chapter') { touch(S.p.id); markToday(); }
    render();
  }
  function back() {
    if (H > 0 && S.stack.length) { try { history.back(); return; } catch (e) { /* ignore */ } }
    backNow();
  }
  function backNow() {
    var x = S.stack.pop();
    if (x) { S.view = x.view; S.p = x.p; } else { S.view = 'home'; S.p = {}; }
    render();
  }
  var NAV = [['home', 'হোম', 'home'], ['classes', 'ক্লাস', 'grid'], ['bookmarks', 'বুকমার্ক', 'star'], ['progress', 'অগ্রগতি', 'chart']];
  var MENU = [
    ['home', 'হোম', 'home'], ['classes', 'ক্লাস', 'grid'], ['subjects', 'বিষয়', 'book'], ['hub:notes', 'নোট', 'note'],
    ['hub:mcq', 'MCQ অনুশীলন', 'check'], ['hub:saq', 'SAQ', 'pen'], ['hub:activity', 'Activity', 'flask'], ['pdfs', 'PDF লাইব্রেরি', 'pdf'],
    ['bookmarks', 'বুকমার্ক', 'star'], ['progress', 'পড়ার অগ্রগতি', 'chart'], ['admin', 'অ্যাডমিন প্যানেল', 'shield'], ['settings', 'সেটিংস', 'gear']
  ];
  function navKey() {
    var v = S.view;
    if (v === 'home') return 'home';
    if (['classes', 'class', 'subjects', 'chapters', 'chapter', 'practice', 'result'].indexOf(v) >= 0) return 'classes';
    if (v === 'bookmarks') return 'bookmarks';
    if (v === 'progress') return 'progress';
    return 'more';
  }
  function renderNav() {
    var k = navKey();
    var h = NAV.map(function (n) {
      return '<button data-a="go" data-v="' + n[0] + '" data-top="1"' + (k === n[0] ? ' aria-current="page"' : '') + '><span class="ni">' + ic(n[2]) + '</span>' + n[1] + '</button>';
    }).join('');
    h += '<button data-a="sheet"' + (k === 'more' ? ' aria-current="page"' : '') + '><span class="ni">' + ic('menu') + '</span>আরও</button>';
    $('nav').innerHTML = h;
  }
  function openSheet() {
    var sh = $('sheet');
    sh.innerHTML = '<button class="sheet-bg" data-a="sheetClose" aria-label="বন্ধ করো"></button><div class="sheet" role="dialog" aria-label="সব বিভাগ"><h2>সব বিভাগ</h2><div class="sheet-grid">' +
      MENU.map(function (m) {
        var hub = m[0].indexOf('hub:') === 0;
        return '<button data-a="go" data-top="1" data-v="' + (hub ? 'hub' : m[0]) + '"' + (hub ? ' data-type="' + m[0].slice(4) + '"' : '') + '>' + ic(m[2]) + m[1] + '</button>';
      }).join('') + '</div></div>';
    sh.hidden = false;
  }
  function closeSheet() { $('sheet').hidden = true; }

  /* ---------- হেডার ---------- */
  function topbar(r) {
    var left = r.back
      ? '<button class="ib" data-a="back" aria-label="পেছনে যাও">' + ic('back') + '</button>'
      : '<div class="brand-mini">' + logo(38) + '</div>';
    var mid = '<div class="tt"><div class="t1">' + esc(r.title) + '</div>' + (r.sub ? '<div class="t2">' + esc(r.sub) + '</div>' : '') + '</div>';
    var right = (r.right || '') + '<button class="ib" data-a="theme" aria-label="লাইট/ডার্ক থিম বদলাও">' + ic(isDark() ? 'sun' : 'moon') + '</button>';
    $('top').innerHTML = '<div class="top-in">' + left + mid + '<div class="tr">' + right + '</div></div>';
  }

  /* ---------- ছোট UI অংশ ---------- */
  function empty(icon, title, text) {
    return '<div class="card empty">' + ic(icon) + '<b>' + esc(title) + '</b><span>' + esc(text) + '</span></div>';
  }
  function badge(label, n) { return n ? '<span class="badge">' + label + ' ' + bn(n) + '</span>' : ''; }
  function offlineTag() {
    return W.db.mode === 'indexeddb' ? '<span class="tag tag-ok">অফলাইনে আছে</span>' : '<span class="tag tag-sample">সাময়িক সংরক্ষণ</span>';
  }
  function chCard(ch) { return chCardX(ch, false); }
  function chCardX(ch, inList) {
    var s = subj(ch.subjectId) || {}, c = cls(ch.classId) || {};
    var n = [cnt(D.notes, ch.id), cnt(D.mcqs, ch.id), cnt(D.saqs, ch.id), cnt(D.activities, ch.id)];
    var b = badge('নোট', n[0]) + badge('MCQ', n[1]) + badge('SAQ', n[2]) + badge('Activity', n[3]);
    if (!b) b = '<span class="badge off">কনটেন্ট এখনো যোগ হয়নি</span>';
    return '<button class="card ch" data-a="go" data-v="chapter" data-id="' + esc(ch.id) + '">' +
      '<div class="ch-top"><div class="ch-meta">' + (inList ? esc(ch.label && ch.label !== ch.title ? ch.label : (s.name || '')) : esc(c.name || '') + ' · ' + esc(s.name || '')) + '</div><span class="badges" style="flex:none">' + statusTag(ch.id) + (ch.sample ? '<span class="tag tag-sample">নমুনা</span>' : '') + '</span></div>' +
      '<div class="ch-title">' + esc(ch.title) + '</div><div class="badges">' + b + '</div>' +
      '<div class="bar" aria-label="অগ্রগতি ' + bn(pct(ch.id)) + '%"><i style="width:' + pct(ch.id) + '%"></i></div></button>';
  }
  function star(kind, id) {
    var on = isBm(bmId(kind, id));
    return '<button class="star" data-a="bm" data-k="' + kind + '" data-id="' + esc(id) + '" aria-pressed="' + on + '" aria-label="প্রশ্ন বুকমার্ক">' + ic('star') + '</button>';
  }

  /* ---------- স্ক্রিন ---------- */
  var V = {};

  /* ---------- হোম স্ক্রিনের অংশ (অ্যাডমিন চালু/বন্ধ করতে পারে) ---------- */
  var HOME_DEF = { hero: true, search: true, cont: true, classes: true, quick: true, recent: true, favs: true, progress: true, notice: true };
  var HOME_LBL = {
    hero: 'ওয়েলকাম ব্যানার', search: 'সার্চ বার', cont: 'পড়া চালিয়ে যাও', classes: 'ক্লাস কার্ড', quick: 'দ্রুত অ্যাক্সেস',
    recent: 'সম্প্রতি খোলা', favs: 'প্রিয় অধ্যায়', progress: 'আমার অগ্রগতি', notice: 'নমুনা কনটেন্টের নোটিস'
  };
  function homeCfg() {
    var c = ls.get('home', {}) || {}, o = {};
    Object.keys(HOME_DEF).forEach(function (k) { o[k] = c[k] === undefined ? HOME_DEF[k] : !!c[k]; });
    return o;
  }
  function greeting() {
    var h = new Date().getHours();
    return h < 5 ? 'শুভ রাত্রি' : h < 12 ? 'শুভ সকাল' : h < 16 ? 'শুভ দুপুর' : h < 18 ? 'শুভ বিকেল' : 'শুভ সন্ধ্যা';
  }
  function ring(p, sz) {
    var c = 2 * Math.PI * 38, off = c * (1 - p / 100);
    return '<svg class="ring" viewBox="0 0 100 100" width="' + sz + '" height="' + sz + '" role="img" aria-label="অগ্রগতি ' + bn(p) + ' শতাংশ">' +
      '<circle cx="50" cy="50" r="38" fill="none" stroke="var(--surface-2)" stroke-width="11"/>' +
      '<circle cx="50" cy="50" r="38" fill="none" stroke="var(--primary)" stroke-width="11" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 50 50)"/>' +
      '<text x="50" y="58" text-anchor="middle" font-size="24" font-weight="700" fill="currentColor" style="font-family:var(--font-display)">' + bn(p) + '%</text></svg>';
  }
  function heroArt() {
    return '<svg class="hero-art" viewBox="0 0 150 130" aria-hidden="true">' +
      '<circle cx="112" cy="26" r="15" fill="#FDE68A"/>' +
      '<path d="M22 20l2.2 5.2L29.5 27.4l-5.3 2.2L22 35l-2.2-5.4L14.5 27.4l5.3-2.2z" fill="#fff" opacity=".85"/>' +
      '<path d="M70 12l1.6 3.8 3.9 1.6-3.9 1.6L70 22.8l-1.6-3.8-3.9-1.6 3.9-1.6z" fill="#fff" opacity=".7"/>' +
      '<rect x="14" y="100" width="92" height="16" rx="4" fill="#F59E0B"/><rect x="22" y="104" width="76" height="3" rx="1.5" fill="#fff" opacity=".45"/>' +
      '<rect x="22" y="84" width="80" height="16" rx="4" fill="#FB7185"/><rect x="30" y="88" width="64" height="3" rx="1.5" fill="#fff" opacity=".45"/>' +
      '<rect x="12" y="68" width="88" height="16" rx="4" fill="#5EEAD4"/><rect x="20" y="72" width="70" height="3" rx="1.5" fill="#fff" opacity=".55"/>' +
      '<g transform="rotate(32 124 78)"><rect x="118" y="38" width="12" height="52" rx="2" fill="#FDE68A"/><rect x="118" y="38" width="12" height="9" rx="2" fill="#FB7185"/><path d="M118 90h12l-6 14z" fill="#FCD9B6"/><path d="M121.5 98h5l-2.5 6z" fill="#334155"/></g>' +
      '</svg>';
  }

  V.home = function () {
    var cfg = homeCfg();
    var recent = progL().filter(function (p) { return p.lastOpened; }).sort(function (a, b) { return b.lastOpened - a.lastOpened; })
      .slice(0, 3).map(function (p) { return chapL(p.chapterId); }).filter(Boolean);
    var favs = D.bookmarks.filter(function (b) { return b.kind === 'chapter'; }).map(function (b) { return chapL(b.refId); }).filter(Boolean).slice(0, 3);
    var opened = progL().filter(function (p) { return p.lastOpened; }).length;
    var read = progL().filter(function (p) { return p.notesRead; }).length;
    var tried = progL().filter(function (p) { return p.mcqAttempts; });
    var avg = tried.length ? Math.round(tried.reduce(function (a, p) { return a + p.mcqBest / p.mcqTotal; }, 0) / tried.length * 100) : 0;
    var withContent = D.chapters.filter(function (c) { return live(c.classId) && cnt(D.notes, c.id) || cnt(D.mcqs, c.id); });
    var overall = withContent.length ? Math.round(withContent.reduce(function (a, c) { return a + pct(c.id); }, 0) / withContent.length) : 0;
    var h = '';

    if (cfg.hero) {
      var bc = brandCfg();
      h += '<section class="hero' + (imgUrl('banner') ? ' has-banner' : '') + '">' + heroBg() + '<div class="hero-row">' + logo(58) + '<div><div class="greet">' + greeting() + '</div><h1>' + esc(bc.name) + '</h1></div></div>' +
        (bc.tagline ? '<p class="tag-line">' + esc(bc.tagline) + '</p>' : '') +
        '<div class="owner">মালিক: Prithwish Bhusan Mahato (96)</div>' + (imgUrl('banner') ? '' : heroArt()) + '</section>';
    }
    if (cfg.search) {
      h += '<form class="search card-search" data-f="search" role="search"><span class="muted">' + ic('search') + '</span><input id="q" name="q" type="search" placeholder="অধ্যায়, নোট বা প্রশ্ন খোঁজো…" aria-label="সার্চ"><button type="submit">খোঁজো</button></form>';
    }
    if (cfg.cont) {
      var last = recent[0];
      h += last
        ? '<button class="card cont" data-a="go" data-v="chapter" data-id="' + last.id + '">' + ring(pct(last.id), 62) + '<span class="grow"><span class="muted small">পড়া চালিয়ে যাও</span><br><b>' + esc(last.title) + '</b><br><span class="muted small">' + esc((cls(last.classId) || {}).name || '') + ' · ' + esc((subj(last.subjectId) || {}).name || '') + '</span></span>' + ic('next') + '</button>'
        : '<button class="card cont" data-a="go" data-v="classes" data-top="1"><span class="si g6">' + ic('book') + '</span><span class="grow"><b>কোথা থেকে শুরু করবে?</b><br><span class="muted small">একটি ক্লাস বেছে নিয়ে প্রথম অধ্যায় খোলো</span></span>' + ic('next') + '</button>';
    }
    h += '<button class="card cont" data-a="go" data-v="ask" data-top="1"><span class="si g7">' + ic('search') + '</span><span class="grow"><b>বইকে জিজ্ঞাসা করো (AI)</b><br><span class="muted small">পাঠ্যবইয়ের পাতার সূত্রসহ উত্তর পাও</span></span>' + ic('next') + '</button>';
    if (cfg.classes) {
      h += '<section><div class="sec-h"><h2>ক্লাস নির্বাচন করো</h2><button class="link" data-a="go" data-v="classes" data-top="1">সব দেখো</button></div><div class="grid g-class' + classLayoutCls() + '" style="margin-top:12px">' +
        liveClasses().sort(byOrder).map(function (c) {
          var subs = subjOf(c.id), chs = D.chapters.filter(function (x) { return x.classId === c.id; });
          return '<button class="cls ' + clsClass(c) + clsImgCls(c) + '"' + clsImgStyle(c) + ' data-a="go" data-v="class" data-id="' + c.id + '"><span class="wm">' + ic('book') + '</span><span class="lbl">ক্লাস</span><span class="big">' + bn(c.number) + '</span>' +
            '<span class="sub">' + (subs.length ? bn(subs.length) + 'টি বিষয় · ' + bn(chs.length) + 'টি অধ্যায়' : 'কনটেন্ট এখনো নেই') + '</span></button>';
        }).join('') + '</div></section>';
    }
    if (cfg.quick) {
      var quick = [['hub:notes', 'নোট', 'note', 'g6'], ['hub:mcq', 'MCQ', 'check', 'g7'], ['hub:saq', 'SAQ', 'pen', 'g8'], ['hub:activity', 'Activity', 'flask', 'g9'], ['pdfs', 'PDF', 'pdf', 'g5'], ['bookmarks', 'বুকমার্ক', 'star', 'g10']];
      h += '<section><div class="sec-h"><h2>দ্রুত অ্যাক্সেস</h2></div><div class="grid g-quick" style="margin-top:12px">' + quick.map(function (q) {
        var hub = q[0].indexOf('hub:') === 0;
        return '<button class="card quick" data-a="go" data-top="1" data-v="' + (hub ? 'hub' : q[0]) + '"' + (hub ? ' data-type="' + q[0].slice(4) + '"' : '') + '><span class="qi ' + q[3] + '">' + ic(q[2]) + '</span>' + q[1] + '</button>';
      }).join('') + '</div></section>';
    }
    if (cfg.recent) {
      h += '<section><div class="sec-h"><h2>সম্প্রতি খোলা</h2></div><div class="grid g-list" style="margin-top:12px">' +
        (recent.length ? recent.map(chCard).join('') : '<div style="grid-column:1/-1">' + empty('book', 'এখনো কোনো অধ্যায় খোলোনি', 'একটি ক্লাস বেছে অধ্যায় খুললে এখানে দেখা যাবে।') + '</div>') + '</div></section>';
    }
    if (cfg.favs) {
      h += '<section><div class="sec-h"><h2>প্রিয় অধ্যায়</h2></div><div class="grid g-list" style="margin-top:12px">' +
        (favs.length ? favs.map(chCard).join('') : '<div style="grid-column:1/-1">' + empty('star', 'প্রিয় অধ্যায় নেই', 'অধ্যায়ের ভেতরে তারা-চিহ্ন চাপলে এখানে জমা হবে।') + '</div>') + '</div></section>';
    }
    if (cfg.progress) {
      h += '<section class="card prog-card"><div class="sec-h"><h2>আমার অগ্রগতি</h2><button class="link" data-a="go" data-v="progress" data-top="1">বিস্তারিত</button></div>' +
        '<div class="prog-row">' + ring(overall, 92) + '<div class="prog-stats"><div class="stat"><b>' + bn(opened) + '</b><span>অধ্যায় খোলা</span></div><div class="stat"><b>' + bn(read) + '</b><span>নোট পড়া শেষ</span></div><div class="stat"><b>' + bn(avg) + '%</b><span>MCQ গড় স্কোর</span></div></div></div>' + streakLine() + '</section>';
    }
    if (cfg.notice) {
      h += '<div class="notice">এই অ্যাপের বর্তমান কনটেন্ট শুধু <b>নমুনা</b> — অফিসিয়াল WBBSE সিলেবাস নয়। আসল কনটেন্ট অ্যাডমিন প্যানেল থেকে যোগ হবে।</div>';
    }
    h += '<footer class="foot"><div class="foot-owner">' + logo(34) + '<div><b>' + esc(brandCfg().name) + '</b><br><span class="muted small">মালিক ও অ্যাডমিন: Prithwish Bhusan Mahato (96)</span></div></div>' +
      '<button class="btn ghost block" data-a="go" data-v="admin" data-top="1">' + ic('shield') + ' অ্যাডমিন লগইন</button></footer>';
    return { title: brandCfg().name, sub: 'Prithwish Bhusan Mahato (96)', html: h };
  };

  V.welcome = function () {
    var feats = [['note', 'g6', 'বিস্তারিত নোট', 'অধ্যায় ধরে সহজ বাংলায় পড়ো'], ['check', 'g7', 'MCQ অনুশীলন', 'স্কোর ও ব্যাখ্যাসহ নিজেকে যাচাই করো'], ['star', 'g8', 'বুকমার্ক ও অগ্রগতি', 'দরকারি প্রশ্ন রেখে দাও, হিসাব দেখো'], ['pdf', 'g5', 'অফলাইনে পড়ো', 'একবার সংরক্ষণ হলে ইন্টারনেট ছাড়াই খোলে']];
    return {
      bare: true, title: 'স্বাগতম', html:
        '<section class="welcome"><div class="w-logo">' + logo(104) + '</div><h1>' + esc(brandCfg().name) + '-তে স্বাগতম</h1>' +
        '<p class="muted">ক্লাস ৫ থেকে ১০-এর পড়াশোনা এক অ্যাপে</p>' +
        '<div class="w-list">' + feats.map(function (f) { return '<div class="card row"><span class="si ' + f[1] + '">' + ic(f[0]) + '</span><span class="grow"><b>' + f[2] + '</b><br><span class="muted small">' + f[3] + '</span></span></div>'; }).join('') + '</div>' +
        '<div class="owner owner-dark">মালিক ও অ্যাডমিন: Prithwish Bhusan Mahato (96)</div>' +
        '<button class="btn block big" data-a="welcomeDone">শুরু করো</button></section>'
    };
  };

  V.classes = function () {
    var html = '<div class="grid g-class' + classLayoutCls() + '">' + liveClasses().sort(byOrder).map(function (c) {
      var subs = subjOf(c.id);
      return '<button class="cls ' + clsClass(c) + clsImgCls(c) + '"' + clsImgStyle(c) + ' data-a="go" data-v="class" data-id="' + c.id + '"><span class="wm">' + ic('book') + '</span><span class="lbl">ক্লাস</span><span class="big">' + bn(c.number) + '</span><span class="sub">' + (subs.length ? bn(subs.length) + 'টি বিষয়' : 'কনটেন্ট এখনো নেই') + '</span></button>';
    }).join('') + '</div>';
    return { title: 'ক্লাস', sub: 'ক্লাস নির্বাচন করো', html: html };
  };

  var SG = ['g6', 'g7', 'g8', 'g9', 'g5', 'g10'];
  function subjCard(s) {
    var c = cls(s.classId) || {}, chs = chapOf(s.id), n = chs.length;
    var done = chs.filter(function (x) { return chStatus(x.id) === 'done'; }).length;
    return '<button class="card subj" data-a="go" data-v="chapters" data-id="' + s.id + '"><span class="row">' + (imgUrl('sub:' + s.id) ? '<span class="si si-img"><img src="' + esc(imgUrl('sub:' + s.id)) + '" alt=""></span>' : '<span class="si ' + SG[(s.order || 0) % SG.length] + '">' + ic('book') + '</span>') +
      '<span class="grow"><b>' + esc(s.name) + '</b><br><span class="muted small">' + esc(c.name || '') + ' · ' + (n ? bn(n) + 'টি অধ্যায়' : 'অধ্যায় নেই') + '</span></span>' +
      (s.sample ? '<span class="tag tag-sample">নমুনা</span>' : '') + '<span class="muted">' + ic('next') + '</span></span>' +
      (n ? '<span class="bar" aria-hidden="true"><i style="width:' + subjPct(s.id) + '%"></i></span><span class="muted small">' + bn(done) + ' / ' + bn(n) + ' অধ্যায় শেষ</span>' : '') + '</button>';
  }

  V.class = function () {
    var c = cls(S.p.id);
    if (!c) return { title: 'ক্লাস', back: true, html: empty('grid', 'ক্লাস পাওয়া যায়নি', '') };
    if (c.active === false) return { title: c.name, back: true, html: empty('grid', 'এই ক্লাস এখন বন্ধ আছে', 'অ্যাডমিন চালু করলে এখানে দেখা যাবে।') };
    var subs = subjOf(c.id), chs = D.chapters.filter(function (x) { return x.classId === c.id; });
    var done = chs.filter(function (x) { return chStatus(x.id) === 'done'; }).length;
    var withC = chs.filter(function (x) { return cnt(D.notes, x.id) || cnt(D.mcqs, x.id); });
    var overall = withC.length ? Math.round(withC.reduce(function (a, x) { return a + pct(x.id); }, 0) / withC.length) : 0;
    var html = subs.length
      ? '<div class="card sum row">' + ring(overall, 64) + '<div class="grow"><b>' + esc(c.name) + '-এর অগ্রগতি</b><div class="muted small">' + bn(subs.length) + 'টি বিষয় · ' + bn(chs.length) + 'টি অধ্যায় · ' + bn(done) + 'টি শেষ</div></div></div>' +
        '<div class="grid g-list">' + subs.map(subjCard).join('') + '</div>'
      : empty('book', 'এই ক্লাসে এখনো বিষয় যোগ হয়নি', 'অ্যাডমিন প্যানেল (Phase 6) বা JSON ইমপোর্ট (Phase 8) দিয়ে বিষয় ও অধ্যায় যোগ করা যাবে।');
    return { title: c.name, sub: 'বিষয় নির্বাচন করো', back: true, html: html };
  };

  V.subjects = function () {
    var html = liveClasses().sort(byOrder).map(function (c) {
      var subs = subjOf(c.id);
      return subs.length ? '<section><div class="sec-h"><h2>' + esc(c.name) + '</h2></div><div class="grid g-list" style="margin-top:10px">' + subs.map(subjCard).join('') + '</div></section>' : '';
    }).join('');
    return { title: 'বিষয়', sub: 'সব ক্লাসের বিষয়', html: html || empty('book', 'কোনো বিষয় যোগ হয়নি', 'অ্যাডমিন প্যানেল থেকে বিষয় যোগ করা যাবে।') };
  };

  V.chapters = function () {
    var s = subj(S.p.id);
    if (!s) return { title: 'বিষয়', back: true, html: empty('book', 'বিষয় পাওয়া যায়নি', '') };
    if (!live(s.classId)) return { title: s.name, back: true, html: empty('grid', 'এই ক্লাস এখন বন্ধ আছে', 'অ্যাডমিন চালু করলে এখানে দেখা যাবে।') };
    var chs = chapOf(s.id), c = cls(s.classId) || {}, f = S.p.filter || 'all';
    if (!chs.length) return { title: s.name, sub: c.name, back: true, html: empty('note', 'এই বিষয়ে এখনো অধ্যায় নেই', 'অধ্যায় যোগ হলে এখানে দেখা যাবে।') };
    var n = { all: chs.length, new: 0, going: 0, done: 0 };
    chs.forEach(function (x) { n[chStatus(x.id)]++; });
    var shown = f === 'all' ? chs : chs.filter(function (x) { return chStatus(x.id) === f; });
    var FL = [['all', 'সব'], ['new', 'নতুন'], ['going', 'চলছে'], ['done', 'শেষ']];
    var chips = '<div class="tabs" role="tablist" aria-label="অধ্যায় ফিল্টার">' + FL.map(function (x) {
      return '<button class="tab" role="tab" data-a="filter" data-f="' + x[0] + '" aria-selected="' + (f === x[0]) + '">' + x[1] + '<small>' + bn(n[x[0]]) + '</small></button>';
    }).join('') + '</div>';
    var html = '<div class="card sum row">' + ring(subjPct(s.id), 64) + '<div class="grow"><b>' + esc(s.name) + '</b><div class="muted small">' + esc(c.name || '') + ' · ' + bn(n.done) + ' / ' + bn(n.all) + ' অধ্যায় শেষ</div></div></div>' + chips +
      (shown.length ? '<div class="grid g-list">' + shown.map(function (x) { return chCardX(x, true); }).join('') + '</div>' : empty('chart', 'এই ফিল্টারে কোনো অধ্যায় নেই', 'অন্য ফিল্টার বেছে নাও।'));
    return { title: s.name, sub: c.name, back: true, html: html };
  };

  function mcqCfg() {
    var c = ls.get('mcqCfg', {}) || {};
    return { mode: c.mode === 'exam' ? 'exam' : 'instant', shuffle: !!c.shuffle };
  }
  function mcqPanel(id, mc, bmN) {
    var seg = function (v, l) { return '<button data-a="mcqCfg" data-k="mode" data-v="' + v + '" aria-pressed="' + (mc.mode === v) + '">' + l + '</button>'; };
    return '<div class="seg seg2" role="group" aria-label="অনুশীলনের ধরন">' + seg('instant', 'তাৎক্ষণিক উত্তর') + seg('exam', 'পরীক্ষা মোড') + '</div>' +
      '<div class="muted small">' + (mc.mode === 'exam' ? 'সব প্রশ্নের উত্তর দেওয়ার পর একসঙ্গে ফলাফল ও ব্যাখ্যা দেখাবে।' : 'প্রতিটি উত্তর দেওয়ার সঙ্গে সঙ্গে সঠিক উত্তর ও ব্যাখ্যা দেখাবে।') + '</div>' +
      '<button class="sw" role="switch" aria-checked="' + mc.shuffle + '" data-a="mcqCfg" data-k="shuffle" data-v="toggle"><span>প্রশ্ন ও অপশন এলোমেলো করো</span><i></i></button>' +
      '<button class="btn block" data-a="start" data-id="' + id + '">অনুশীলন শুরু করো</button>' +
      (bmN ? '<button class="btn ghost block" data-a="startBm" data-id="' + id + '">বুকমার্ক করা ' + bn(bmN) + 'টি প্রশ্ন অনুশীলন</button>' : '');
  }

  V.chapter = function () {
    var ch = chap(S.p.id);
    if (!ch) return { title: 'অধ্যায়', back: true, html: empty('note', 'অধ্যায় পাওয়া যায়নি', '') };
    if (!live(ch.classId)) return { title: 'অধ্যায়', back: true, html: empty('grid', 'এই ক্লাস এখন বন্ধ আছে', 'অ্যাডমিন চালু করলে এখানে দেখা যাবে।') };
    var tab = S.p.tab || 'notes', id = ch.id, s = subj(ch.subjectId) || {}, c = cls(ch.classId) || {};
    var nN = cnt(D.notes, id), nM = cnt(D.mcqs, id), nS = cnt(D.saqs, id), nA = cnt(D.activities, id);
    var pdfs = items(D.pdfs, id);
    var tabs = [['notes', 'নোট', nN], ['mcq', 'MCQ', nM], ['saq', 'SAQ', nS], ['act', 'Activity', nA], ['pdf', 'PDF', pdfs.length]];
    var tabHtml = '<div class="tabs" role="tablist">' + tabs.map(function (t) {
      return '<button class="tab" role="tab" data-a="tab" data-tab="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + (t[2] ? '<small>' + bn(t[2]) + '</small>' : '') + '</button>';
    }).join('') + '</div>';

    var body = '';
    if (tab === 'notes') {
      var ns = items(D.notes, id);
      body = ns.length
        ? '<div class="muted small">' + bn(ns.length) + 'টি অংশ · পড়তে আনুমানিক ' + bn(Math.max(1, Math.round(ns.reduce(function (a, n) { return a + String(n.heading + ' ' + n.content).split(/\s+/).filter(Boolean).length; }, 0) / 100))) + ' মিনিট</div>' +
          (ns.length >= 3 ? '<div class="tabs" aria-label="নোটের সূচি">' + ns.map(function (n, i) { return '<button class="tab" data-a="jump" data-i="' + i + '">' + esc(n.heading) + '</button>'; }).join('') + '</div>' : '') +
          ns.map(function (n, i) { return '<article class="card note" id="note-' + i + '"><h3>' + esc(n.heading) + '</h3>' + noteHtml(n.content) + '</article>'; }).join('') +
          '<button class="btn block' + (prog(id).notesRead ? ' ghost' : '') + '" data-a="notesDone" data-id="' + id + '">' + ic('check') + (prog(id).notesRead ? ' পড়া শেষ হিসেবে চিহ্নিত' : ' পড়া শেষ করেছি') + '</button>'
        : empty('note', 'এই অধ্যায়ে এখনো নোট নেই', 'নোট যোগ হলে এখানে দেখা যাবে।');
    } else if (tab === 'mcq') {
      var ms = items(D.mcqs, id), p = prog(id), mc = mcqCfg(), bmN = ms.filter(function (q) { return isBm(bmId('mcq', q.id)); }).length;
      body = ms.length
        ? '<div class="card" style="display:grid;gap:10px"><div class="row"><div class="grow"><b>' + bn(ms.length) + 'টি প্রশ্ন</b><div class="muted small">' + (p.mcqAttempts ? 'সেরা স্কোর: ' + bn(p.mcqBest) + '/' + bn(p.mcqTotal) + ' · চেষ্টা: ' + bn(p.mcqAttempts) + ' বার' : 'এখনো অনুশীলন করোনি') + '</div></div></div>' + mcqPanel(id, mc, bmN) + '</div>' +
          '<div class="sec-h"><h2>সব প্রশ্ন একনজরে</h2></div>' + ms.map(function (q, i) {
            return '<div class="qa"><details><summary>' + bn(i + 1) + '. ' + esc(q.question) + '</summary><div class="ans"><div class="opts">' +
              q.options.map(function (o) { return '<div class="opt ' + (o === q.answer ? 'right' : 'dim') + '" style="padding:8px 12px"><span>' + esc(o) + '</span></div>'; }).join('') +
              '</div>' + (q.explanation ? '<p class="expl" style="margin-top:10px"><b>ব্যাখ্যা:</b> ' + esc(q.explanation) + '</p>' : '') + '</div></details>' + star('mcq', q.id) + '</div>';
          }).join('')
        : empty('check', 'এই অধ্যায়ে এখনো MCQ নেই', 'MCQ যোগ হলে এখানে অনুশীলন করা যাবে।');
    } else if (tab === 'saq' || tab === 'act') {
      var arr = items(tab === 'saq' ? D.saqs : D.activities, id), kind = tab === 'saq' ? 'saq' : 'activity';
      body = arr.length
        ? '<div class="row" style="flex-wrap:wrap"><span class="grow muted small">' + bn(arr.length) + 'টি প্রশ্ন · উত্তর দেখতে প্রশ্নে চাপ দাও</span><button class="tab" data-a="expand" data-open="1">সব খোলো</button><button class="tab" data-a="expand" data-open="0">সব বন্ধ করো</button></div>' + arr.map(function (q, i) { return '<div class="qa"><details><summary>' + bn(i + 1) + '. ' + esc(q.question) + '</summary><div class="ans">' + paras(q.answer) + '</div></details>' + star(kind, q.id) + '</div>'; }).join('')
        : empty(tab === 'saq' ? 'pen' : 'flask', tab === 'saq' ? 'এই অধ্যায়ে এখনো SAQ নেই' : 'এই অধ্যায়ে এখনো Activity নেই', 'যোগ হলে এখানে দেখা যাবে।');
    } else {
      body = pdfs.length
        ? pdfs.map(pdfCard).join('')
        : empty('pdf', 'এই অধ্যায়ের কোনো PDF নেই', 'অ্যাডমিন PDF যোগ করলে এখানে দেখা যাবে।');
    }

    var crumbs = '<div class="crumbs"><button class="link" data-a="go" data-v="class" data-id="' + esc(c.id) + '">' + esc(c.name || '') + '</button><span class="muted">›</span><button class="link" data-a="go" data-v="chapters" data-id="' + esc(s.id) + '">' + esc(s.name || '') + '</button></div>';
    var sib = chapOf(ch.subjectId), pos = sib.findIndex(function (x) { return x.id === id; });
    var pnBtn = function (x, dir) {
      return '<button class="card pn-b" data-a="go" data-replace="1" data-v="chapter" data-id="' + esc(x.id) + '" data-tab="' + tab + '"><span class="muted small">' + (dir < 0 ? '‹ আগের অধ্যায়' : 'পরের অধ্যায় ›') + '</span><b>' + esc(x.title) + '</b></button>';
    };
    var pn = sib.length > 1 ? '<div class="muted small" style="text-align:center">অধ্যায় ' + bn(pos + 1) + ' / ' + bn(sib.length) + '</div><div class="pn">' + (pos > 0 ? pnBtn(sib[pos - 1], -1) : '<span></span>') + (pos < sib.length - 1 ? pnBtn(sib[pos + 1], 1) : '<span></span>') + '</div>' : '';
    var html =
      '<div class="row" style="align-items:flex-start"><div class="grow">' + crumbs + '<h1 style="font-size:1.4rem;margin-top:2px">' + esc(ch.title) + '</h1><div class="badges" style="margin-top:8px">' + (ch.sample ? '<span class="tag tag-sample">নমুনা কনটেন্ট</span>' : '') + offlineTag() + '</div></div>' +
      '<button class="star" style="width:46px;height:46px;background:var(--surface);border:1px solid var(--border)" data-a="fav" data-id="' + id + '" aria-pressed="' + isBm('ch:' + id) + '" aria-label="প্রিয় অধ্যায়">' + ic('star') + '</button></div>' +
      (ch.sample ? '<div class="notice">এটি পরীক্ষার জন্য বানানো নমুনা কনটেন্ট। এটি অফিসিয়াল পাঠ্যবইয়ের অংশ নয়।</div>' : '') +
      tabHtml + '<div class="grid" style="gap:12px">' + body + '</div>' + pn;
    return { title: ch.title, sub: (c.name || '') + ' · ' + (s.name || ''), back: true, html: html,
      right: '<button class="ib sm" data-a="fs" data-d="-1" aria-label="লেখা ছোট করো">A−</button><button class="ib sm" data-a="fs" data-d="1" aria-label="লেখা বড় করো">A+</button>' };
  };

  V.practice = function () {
    var pr = S.pr;
    if (!pr) return { title: 'MCQ অনুশীলন', back: true, html: empty('check', 'কোনো অনুশীলন চলছে না', '') };
    var q = pr.qs[pr.i], exam = pr.mode === 'exam', picked = pr.picked !== null, reveal = picked && !exam;
    var L = ['ক', 'খ', 'গ', 'ঘ'], last = pr.i + 1 >= pr.qs.length;
    var opts = q.options.map(function (o, i) {
      var cl = '';
      if (reveal) cl = o === q.answer ? ' right' : (i === pr.picked ? ' wrong' : ' dim');
      else if (exam && i === pr.picked) cl = ' sel';
      return '<button class="opt' + cl + '" data-a="pick" data-i="' + i + '"' + (reveal ? ' disabled' : '') + '><span class="k">' + L[i] + '</span><span>' + esc(o) + '</span></button>';
    }).join('');
    var ok = reveal && q.options[pr.picked] === q.answer;
    var done = exam ? pr.i : pr.i + (picked ? 1 : 0);
    var html =
      '<div class="row"><div class="grow"><div class="muted small">প্রশ্ন ' + bn(pr.i + 1) + ' / ' + bn(pr.qs.length) + (pr.partial ? ' · আংশিক অনুশীলন' : '') + '</div><div class="bar" style="margin-top:6px"><i style="width:' + Math.round(done / pr.qs.length * 100) + '%"></i></div></div>' +
      (exam ? '<span class="tag tag-soon">পরীক্ষা মোড</span>' : '<span class="tag tag-ok">স্কোর ' + bn(pr.score) + '</span>') + '</div>' +
      '<div class="card"><div class="row" style="align-items:flex-start"><h2 class="grow" style="font-size:1.2rem">' + esc(q.question) + '</h2>' + star('mcq', q.id) + '</div></div>' +
      '<div class="opts">' + opts + '</div>' +
      (reveal ? '<div class="expl"><b>' + (ok ? '✔ সঠিক!' : '✘ ভুল। সঠিক উত্তর: ' + esc(q.answer)) + '</b>' + (q.explanation ? '<p style="margin:6px 0 0">' + esc(q.explanation) + '</p>' : '') + '</div>' +
        '<button class="btn block" data-a="next">' + (last ? 'ফলাফল দেখো' : 'পরের প্রশ্ন') + '</button>'
        : exam ? '<button class="btn block" data-a="next"' + (picked ? '' : ' disabled') + '>' + (last ? 'জমা দাও ও ফলাফল দেখো' : 'পরের প্রশ্ন') + '</button>' : '');
    return { title: exam ? 'MCQ পরীক্ষা' : 'MCQ অনুশীলন', sub: (chap(pr.chid) || {}).title, back: true, html: html };
  };

  V.result = function () {
    var pr = S.pr;
    if (!pr) return V.practice();
    var total = pr.qs.length, pc = Math.round(pr.score / total * 100), wrong = total - pr.score;
    var msg = pc >= 80 ? 'চমৎকার! তুমি খুব ভালো করেছ।' : pc >= 50 ? 'ভালো চেষ্টা! আরেকবার অনুশীলন করলে আরও ভালো হবে।' : 'আরেকবার নোট পড়ে আবার চেষ্টা করো।';
    var rv = pr.answers.map(function (a, i) {
      var q = pr.qs[i];
      return '<div class="card rv"><div class="row" style="align-items:flex-start"><b class="grow">' + bn(i + 1) + '. ' + esc(q.question) + '</b>' + star('mcq', q.id) + '</div>' +
        '<span class="tag ' + (a.correct ? 'tag-ok' : 'tag-bad') + '">' + (a.correct ? 'সঠিক' : 'ভুল') + '</span>' +
        (a.correct ? '' : '<div class="small">তোমার উত্তর: ' + esc(a.picked) + '</div>') + '<div class="small">সঠিক উত্তর: <b>' + esc(q.answer) + '</b></div>' +
        (q.explanation ? '<div class="small muted">' + esc(q.explanation) + '</div>' : '') + '</div>';
    }).join('');
    var html =
      '<div class="card score"><span class="muted">তোমার স্কোর</span><div class="num">' + bn(pr.score) + ' / ' + bn(total) + '</div><div><b>' + bn(pc) + '%</b></div><p style="margin:6px 0 0">' + msg + '</p></div>' +
      (pr.partial ? '<div class="expl">এটি আংশিক অনুশীলন, তাই অধ্যায়ের সেরা স্কোরে যোগ হয়নি।</div>' : '') +
      '<div class="grid" style="gap:10px"><button class="btn block" data-a="retry">' + (pr.partial ? 'এই প্রশ্নগুলো আবার করো' : 'আবার অনুশীলন') + '</button>' +
      (wrong > 0 ? '<button class="btn ghost block" data-a="startWrong">শুধু ভুলগুলো আবার করো (' + bn(wrong) + ')</button>' : '') +
      '<button class="btn ghost block" data-a="backToChapter">অধ্যায়ে ফিরো</button></div>' +
      '<div class="sec-h"><h2>উত্তর পর্যালোচনা</h2></div>' + rv;
    return { title: 'ফলাফল', sub: (chap(pr.chid) || {}).title, back: true, html: html };
  };

  var HUB = {
    notes: { arr: 'notes', title: 'নোট', tab: 'notes', icon: 'note' },
    mcq: { arr: 'mcqs', title: 'MCQ অনুশীলন', tab: 'mcq', icon: 'check' },
    saq: { arr: 'saqs', title: 'SAQ', tab: 'saq', icon: 'pen' },
    activity: { arr: 'activities', title: 'Activity', tab: 'act', icon: 'flask' }
  };
  V.hub = function () {
    var h = HUB[S.p.type] || HUB.notes;
    var html = liveClasses().sort(byOrder).map(function (c) {
      var chs = D.chapters.filter(function (x) { return x.classId === c.id && cnt(D[h.arr], x.id); });
      if (!chs.length) return '';
      return '<section><div class="sec-h"><h2>' + esc(c.name) + '</h2></div><div class="grid g-list" style="margin-top:10px">' + chs.map(function (x) {
        var s = subj(x.subjectId) || {};
        return '<button class="card row" data-a="go" data-v="chapter" data-id="' + x.id + '" data-tab="' + h.tab + '"><span class="si ' + clsClass(c) + '">' + ic(h.icon) + '</span><span class="grow"><b>' + esc(x.title) + '</b><br><span class="muted small">' + esc(s.name || '') + ' · ' + bn(cnt(D[h.arr], x.id)) + 'টি</span></span>' + (x.sample ? '<span class="tag tag-sample">নমুনা</span>' : '') + '</button>';
      }).join('') + '</div></section>';
    }).join('');
    return { title: h.title, sub: 'অধ্যায় বেছে নাও', html: html || empty(h.icon, 'এখনো কিছু যোগ হয়নি', h.title + ' যোগ হলে এখানে অধ্যায় অনুযায়ী দেখা যাবে।') };
  };

  V.bookmarks = function () {
    var chs = D.bookmarks.filter(function (b) { return b.kind === 'chapter'; }).map(function (b) { return chapL(b.refId); }).filter(Boolean);
    var qs = D.bookmarks.filter(function (b) { return b.kind !== 'chapter'; }).sort(function (a, b) { return b.at - a.at; }).map(function (b) {
      var src = b.kind === 'mcq' ? D.mcqs : b.kind === 'saq' ? D.saqs : D.activities;
      var q = src.find(function (x) { return x.id === b.refId; });
      return q && liveCh(q.chapterId) ? { b: b, q: q } : null;
    }).filter(Boolean);
    var tabOf = { mcq: 'mcq', saq: 'saq', activity: 'act' }, kl = { mcq: 'MCQ', saq: 'SAQ', activity: 'Activity' };
    var html =
      '<section><div class="sec-h"><h2>প্রিয় অধ্যায়</h2></div><div class="grid g-list" style="margin-top:10px">' + (chs.length ? chs.map(chCard).join('') : '<div style="grid-column:1/-1">' + empty('star', 'কোনো প্রিয় অধ্যায় নেই', 'অধ্যায়ের ভেতরে ⭐ চাপো।') + '</div>') + '</div></section>' +
      '<section><div class="sec-h"><h2>বুকমার্ক করা প্রশ্ন</h2></div><div class="grid g-list" style="margin-top:10px">' + (qs.length ? qs.map(function (x) {
        var ans = x.b.kind === 'mcq' ? x.q.answer : x.q.answer;
        return '<div class="card rv"><div class="row" style="align-items:flex-start"><span class="tag tag-soon">' + kl[x.b.kind] + '</span><span class="grow"></span>' + star(x.b.kind, x.q.id) + '</div><b>' + esc(x.q.question) + '</b><div class="small muted">উত্তর: ' + esc(ans) + '</div>' +
          '<button class="tab" style="width:fit-content" data-a="go" data-v="chapter" data-id="' + x.q.chapterId + '" data-tab="' + tabOf[x.b.kind] + '">অধ্যায়ে যাও</button></div>';
      }).join('') : '<div style="grid-column:1/-1">' + empty('bookmark', 'কোনো প্রশ্ন বুকমার্ক করা নেই', 'প্রশ্নের পাশে ⭐ চাপলে এখানে জমা হবে।') + '</div>') + '</div></section>';
    return { title: 'বুকমার্ক', sub: 'প্রিয় অধ্যায় ও প্রশ্ন', html: html };
  };

  V.progress = function () {
    var st = streakInfo();
    var opened = progL().filter(function (p) { return p.lastOpened || p.mcqAttempts || p.notesRead; })
      .sort(function (a, b) { return b.lastOpened - a.lastOpened; }).map(function (p) { return chapL(p.chapterId); }).filter(Boolean);
    var tried = progL().filter(function (p) { return p.mcqAttempts && p.mcqTotal; });
    var attempts = progL().reduce(function (a, p) { return a + (p.mcqAttempts || 0); }, 0);
    var avg = tried.length ? Math.round(tried.reduce(function (a, p) { return a + p.mcqBest / p.mcqTotal; }, 0) / tried.length * 100) : 0;
    var readN = progL().filter(function (p) { return p.notesRead; }).length;
    var hasC = function (x) { return cnt(D.notes, x.id) || cnt(D.mcqs, x.id); };

    var week = '<div class="week" role="img" aria-label="গত ৭ দিনের পড়ার হিসাব">' + st.week.map(function (d) {
      return '<span class="wd' + (d.on ? ' on' : '') + (d.today ? ' today' : '') + '"><i></i>' + d.label + '</span>';
    }).join('') + '</div>';
    var streakCard = '<section class="card" style="display:grid;gap:12px"><div class="row"><div class="grow"><div class="muted small">পড়ার ধারাবাহিকতা</div><b style="font-family:var(--font-display);font-size:1.5rem">' + (st.streak ? 'টানা ' + bn(st.streak) + ' দিন' : 'এখনো শুরু হয়নি') + '</b></div><div class="muted small" style="text-align:right">মোট ' + bn(st.total) + ' দিন পড়েছ</div></div>' + week + '</section>';

    var classRows = liveClasses().sort(byOrder).map(function (c) {
      var chs = D.chapters.filter(function (x) { return x.classId === c.id; });
      if (!chs.length) return '';
      var withC = chs.filter(hasC), done = chs.filter(function (x) { return chStatus(x.id) === 'done'; }).length;
      var p = withC.length ? Math.round(withC.reduce(function (a, x) { return a + pct(x.id); }, 0) / withC.length) : 0;
      return '<div class="cp"><div class="row"><b class="grow">' + esc(c.name) + '</b><span class="muted small">' + bn(done) + ' / ' + bn(chs.length) + ' অধ্যায় শেষ · ' + bn(p) + '%</span></div><div class="bar" aria-hidden="true"><i style="width:' + p + '%"></i></div></div>';
    }).join('');

    var weak = tried.filter(function (p) { return p.mcqBest / p.mcqTotal < 0.6 && chapL(p.chapterId); });
    var weakRows = weak.map(function (p) {
      var ch = chapL(p.chapterId);
      return '<button class="list-i" data-a="go" data-v="chapter" data-id="' + ch.id + '" data-tab="mcq"><span class="hit-k">সেরা স্কোর ' + bn(p.mcqBest) + ' / ' + bn(p.mcqTotal) + '</span><span>' + esc(ch.title) + '</span></button>';
    }).join('');

    var hist = [];
    progL().forEach(function (p) { (p.history || []).forEach(function (h) { hist.push({ chid: p.chapterId, h: h }); }); });
    hist.sort(function (a, b) { return b.h.at - a.h.at; });
    var histRows = hist.slice(0, 8).map(function (x) {
      var ch = chap(x.chid); if (!ch) return '';
      var pc = x.h.total ? Math.round(x.h.score / x.h.total * 100) : 0;
      return '<button class="list-i" data-a="go" data-v="chapter" data-id="' + ch.id + '" data-tab="mcq"><span class="hit-k">' + fmtDay(x.h.at) + ' · ' + (x.h.mode === 'exam' ? 'পরীক্ষা' : 'অনুশীলন') + (x.h.partial ? ' (আংশিক)' : '') + '</span><span>' + esc(ch.title) + ' — ' + bn(x.h.score) + ' / ' + bn(x.h.total) + ' (' + bn(pc) + '%)</span></button>';
    }).join('');

    var reset = S.p.confirmReset
      ? '<div class="card" style="display:grid;gap:10px"><b>সব অগ্রগতি মুছে ফেলবে?</b><span class="muted small">পড়া-শেষের চিহ্ন, MCQ স্কোর, ইতিহাস ও ধারাবাহিকতা মুছে যাবে। বুকমার্ক ও কনটেন্ট থাকবে। এটি ফেরানো যাবে না।</span><div class="row"><button class="btn warn grow" data-a="resetYes">হ্যাঁ, মুছে ফেলো</button><button class="btn ghost grow" data-a="resetNo">না, থাক</button></div></div>'
      : '<button class="btn ghost block" data-a="resetAsk">অগ্রগতি মুছে নতুন করে শুরু করো</button>';

    var html =
      '<div class="grid g-stats"><div class="card stat"><b>' + bn(opened.length) + '</b><span>অধ্যায়ে হাত দিয়েছ</span></div><div class="card stat"><b>' + bn(readN) + '</b><span>নোট পড়া শেষ</span></div><div class="card stat"><b>' + bn(attempts) + '</b><span>MCQ অনুশীলনের সংখ্যা</span></div><div class="card stat"><b>' + bn(avg) + '%</b><span>সেরা স্কোরের গড়</span></div></div>' +
      streakCard +
      '<section><div class="sec-h"><h2>ক্লাস অনুযায়ী অগ্রগতি</h2></div><div class="card cps" style="margin-top:10px">' + (classRows || '<span class="muted">কোনো ক্লাসে এখনো অধ্যায় যোগ হয়নি।</span>') + '</div></section>' +
      (weakRows ? '<section><div class="sec-h"><h2>আরও অনুশীলন দরকার</h2><small>সেরা স্কোর ৬০%-এর নিচে</small></div><div class="card pad0" style="margin-top:10px">' + weakRows + '</div></section>' : '') +
      '<section><div class="sec-h"><h2>সাম্প্রতিক MCQ ফলাফল</h2></div>' + (histRows ? '<div class="card pad0" style="margin-top:10px">' + histRows + '</div>' : '<div style="margin-top:10px">' + empty('check', 'এখনো কোনো MCQ ফলাফল নেই', 'MCQ অনুশীলন শেষ করলে এখানে দেখা যাবে।') + '</div>') + '</section>' +
      '<section><div class="sec-h"><h2>চলমান অধ্যায়</h2></div><div class="grid g-list" style="margin-top:10px">' + (opened.length ? opened.map(chCard).join('') : '<div style="grid-column:1/-1">' + empty('chart', 'এখনো কোনো অগ্রগতি নেই', 'অধ্যায় খুলে পড়া শুরু করলে এখানে হিসাব দেখা যাবে।') + '</div>') + '</div></section>' +
      '<div class="muted small">অগ্রগতি = নোট পড়া শেষ (থাকলে) ও MCQ-এর সেরা স্কোরের গড়। এই হিসাব শুধু এই ডিভাইসে জমা থাকে।</div>' + reset;
    return { title: 'পড়ার অগ্রগতি', sub: 'তোমার পড়াশোনার হিসাব', html: html };
  };

  V.search = function () {
    var q = String(S.p.q || '').trim(), ql = q.toLowerCase();
    var has = function () { for (var i = 0; i < arguments.length; i++) if (String(arguments[i] || '').toLowerCase().indexOf(ql) >= 0) return true; return false; };
    var sec = function (title, rows) { return rows.length ? '<section><div class="sec-h"><h2>' + title + '</h2><small>' + bn(rows.length) + 'টি</small></div><div class="card pad0" style="margin-top:10px">' + rows.join('') + '</div></section>' : ''; };
    var row = function (kind, text, chid, tab) {
      var t = String(text); if (t.length > 90) t = t.slice(0, 90) + '…';
      return '<button class="list-i" data-a="go" data-v="chapter" data-id="' + chid + '" data-tab="' + tab + '"><span class="hit-k">' + kind + '</span><span>' + esc(t) + '</span></button>';
    };
    if (!q) return { title: 'সার্চ', back: true, html: empty('search', 'কিছু লিখে খোঁজো', 'অধ্যায়ের নাম, নোটের শব্দ বা প্রশ্ন লিখে সার্চ করো।') };
    var rc = D.chapters.filter(function (c) { return live(c.classId) && has(c.title, c.label) || has((subj(c.subjectId) || {}).name); }).map(function (c) { return row('অধ্যায়', c.title, c.id, 'notes'); });
    var rn = D.notes.filter(function (n) { return liveCh(n.chapterId) && has(n.heading, n.content); }).map(function (n) { return row('নোট', n.heading + ' — ' + n.content, n.chapterId, 'notes'); });
    var rm = D.mcqs.filter(function (m) { return liveCh(m.chapterId) && has(m.question, m.explanation); }).map(function (m) { return row('MCQ', m.question, m.chapterId, 'mcq'); });
    var rs = D.saqs.filter(function (m) { return liveCh(m.chapterId) && has(m.question, m.answer); }).map(function (m) { return row('SAQ', m.question, m.chapterId, 'saq'); });
    var ra = D.activities.filter(function (m) { return liveCh(m.chapterId) && has(m.question, m.answer); }).map(function (m) { return row('Activity', m.question, m.chapterId, 'act'); });
    var rp = pdfsL().filter(function (f) { return has(f.name); }).map(function (f) { return '<button class="list-i" data-a="pdfOpen" data-id="' + esc(f.id) + '"><span class="hit-k">PDF · ' + esc(pdfLabel(f)) + '</span><span>' + esc(f.name) + '</span></button>'; });
    var html = sec('অধ্যায়', rc) + sec('নোট', rn) + sec('MCQ', rm) + sec('SAQ', rs) + sec('Activity', ra) + sec('PDF', rp);
    return { title: 'সার্চ ফলাফল', sub: '“' + q + '”', back: true, html: html || empty('search', 'কিছু পাওয়া যায়নি', '“' + q + '” নিয়ে কোনো ফলাফল নেই। অন্য শব্দ দিয়ে চেষ্টা করো।') };
  };

  V.settings = function () {
    var t = ls.get('theme', 'auto'), fs = ls.get('fs', 16);
    var segBtn = function (v, l) { return '<button data-a="setTheme" data-t="' + v + '" aria-pressed="' + (t === v) + '">' + l + '</button>'; };
    var html =
      '<section class="card" style="display:grid;gap:12px"><h2 style="font-size:1.1rem">থিম</h2><div class="seg">' + segBtn('auto', 'অটো') + segBtn('light', 'লাইট') + segBtn('dark', 'ডার্ক') + '</div></section>' +
      '<section class="card" style="display:grid;gap:10px"><h2 style="font-size:1.1rem">লেখার আকার</h2><input id="fs" type="range" min="14" max="22" step="1" value="' + fs + '" data-f="font" aria-label="লেখার আকার"><div class="muted small">এখন: ' + bn(fs) + ' px — নোট পড়তে সুবিধামতো বদলে নাও।</div></section>' +
      '<section class="card" style="display:grid;gap:8px"><h2 style="font-size:1.1rem">সংরক্ষণ</h2><div>' + offlineTag() + '</div><div class="muted small">' + (W.db.mode === 'indexeddb' ? 'কনটেন্ট এই ডিভাইসের IndexedDB-তে রাখা হচ্ছে।' : 'এই ব্রাউজারে স্থায়ী সংরক্ষণ চালু নেই, তাই ডেটা সাময়িক। অ্যাপটি নিজের ব্রাউজারে (Chrome) খুললে স্থায়ী হবে।') + '</div></section>' +
      packCard() +
      pwaCard() +
      '<section class="card" style="display:grid;gap:8px"><h2 style="font-size:1.1rem">অ্যাপ সম্পর্কে</h2><div class="row">' + logo(52) + '<div><b>' + esc(brandCfg().name) + '</b><br><span class="muted small">সংস্করণ ০.২৪ (পরীক্ষামূলক)</span></div></div><div>মালিক ও অ্যাডমিন: <b>Prithwish Bhusan Mahato (96)</b></div><div class="notice">বর্তমান কনটেন্ট শুধু নমুনা। এটি অফিসিয়াল WBBSE সিলেবাস বা পাঠ্যবইয়ের প্রতিনিধিত্ব করে না।</div><button class="btn ghost block" data-a="welcomeAgain">স্বাগত পর্দা আবার দেখো</button></section>';
    return { title: 'সেটিংস', sub: 'থিম, লেখার আকার, তথ্য', html: html };
  };

  function pwField(id, name, label, ac, extra) {
    return '<div class="field"><label for="' + id + '">' + label + '</label><div class="pwbox"><input id="' + id + '" name="' + name + '" type="password" autocomplete="' + ac + '" autocapitalize="none" autocorrect="off" spellcheck="false" required' + (extra || '') + '>' +
      '<button type="button" class="ib pwt" data-a="pwToggle" data-t="' + id + '" aria-label="পাসওয়ার্ড দেখাও বা লুকাও" aria-pressed="false">' + ic('eye') + '</button></div></div>';
  }

  function chpwForm() {
    return '<form class="card form" data-f="chpw"><h2 style="font-size:1.1rem">পাসওয়ার্ড বদলাও</h2>' +
      pwField('op', 'op', 'বর্তমান পাসওয়ার্ড', 'current-password') +
      pwField('np', 'np', 'নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)', 'new-password') +
      pwField('np2', 'np2', 'নতুন পাসওয়ার্ড আবার', 'new-password') +
      '<div class="err" id="pw-err" role="alert"></div><button class="btn block" type="submit">পাসওয়ার্ড বদলাও</button></form>';
  }
  V.admin = function () {
    if (!S.admin) {
      return {
        title: 'অ্যাডমিন লগইন', sub: 'শুধু মালিকের জন্য', html:
          '<form class="card form" data-f="login"><div class="row">' + '<span class="si g6">' + ic('lock') + '</span><div class="grow"><b>অ্যাডমিন প্যানেল</b><div class="muted small">Prithwish Bhusan Mahato (96)</div></div></div>' +
          '<div class="field"><label for="un">ইউজারনেম</label><input id="un" name="un" type="text" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required></div>' +
          pwField('pw', 'pw', 'পাসওয়ার্ড', 'current-password') +
          '<div class="err" id="login-err" role="alert">' + (W.auth.lockLeft() ? 'অনেকবার ভুল হয়েছে। ' + bn(W.auth.lockLeft()) + ' সেকেন্ড পরে আবার চেষ্টা করো।' : '') + '</div><button class="btn block" type="submit">লগইন</button></form>' +
          '<div class="small" style="padding:0 4px">পাসওয়ার্ড ছোট হাতের অক্ষর ও সংখ্যা, হাইফেনসহ হুবহু লেখো (👁 চেপে মিলিয়ে নাও)। <button class="mini" data-a="pwRecoverToggle">পাসওয়ার্ড ভুলে গেছি</button></div>' +
          (S.p.recover ? '<form class="card form" data-f="recover"><b>রিকভারি কোড দিয়ে নতুন পাসওয়ার্ড</b><div class="muted small">মালিকের কাছে সংরক্ষিত রিকভারি কোড লাগবে। তোমার কনটেন্ট মুছবে না।</div>' +
            pwField('rc', 'rc', 'রিকভারি কোড', 'off') + pwField('rn', 'rn', 'নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)', 'new-password') +
            '<div class="err" id="rc-err" role="alert"></div><button class="btn block" type="submit">নতুন পাসওয়ার্ড বসাও</button></form>' : '') +
          '<div class="notice">এই লগইন শুধু ডিভাইসের ভেতরে কাজ করে। এটি সার্ভার-স্তরের নিরাপত্তা নয়।</div>'
      };
    }
    var st = S.stats || {};
    var n = function (k) { return bn(st[k] || 0); };
    var cell = function (label, v) { return '<div class="card stat"><b>' + v + '</b><span>' + label + '</span></div>'; };
    var html =
      '<div class="hero" style="gap:6px"><div class="hero-row">' + logo(48) + '<div><h1 style="font-size:1.3rem">স্বাগতম, অ্যাডমিন</h1><p>মালিক: Prithwish Bhusan Mahato (96)</p></div></div></div>' +
      (W.auth.isInitial() ? '<div class="notice warn-t"><b>প্রথমে নিজের পাসওয়ার্ড বানাও।</b> তুমি এখনো অস্থায়ী পাসওয়ার্ড ব্যবহার করছ। নিচের ফর্মে অস্থায়ী পাসওয়ার্ডটি “বর্তমান” ঘরে দিয়ে নতুন পাসওয়ার্ড বসাও। (পরে করলেও চলবে, তবে এখনই করা ভালো।)</div>' + chpwForm() : '') +
      '<section><div class="sec-h"><h2>ড্যাশবোর্ড</h2></div><div class="grid g-stats" style="margin-top:10px">' +
      cell('ক্লাস', n('classes')) + cell('বিষয়', n('subjects')) + cell('অধ্যায়', n('chapters')) + cell('নোট', n('notes')) + cell('MCQ', n('mcqs')) + cell('SAQ', n('saqs')) + cell('Activity', n('activities')) + cell('PDF', n('pdfs')) + cell('আপলোড করা ছবি', n('images')) +
      '</div><div class="card" style="margin-top:12px"><b>স্টোরেজ ব্যবহার:</b> ' + fmtBytes(st.usage) + ' · PDF ফাইল: ' + fmtBytes(st.pdfBytes || 0) + (st.quota ? ' <span class="muted small">(সর্বোচ্চ প্রায় ' + fmtBytes(st.quota) + ')</span>' : '') + '</div></section>' +
      '<button class="card row" data-a="go" data-v="adminContent"><span class="si g6">' + ic('pen') + '</span><span class="grow"><b>বিষয়বস্তু ব্যবস্থাপনা</b><br><span class="muted small">ক্লাস, বিষয়, অধ্যায়, নোট, MCQ, SAQ ও Activity যোগ, সম্পাদনা ও মোছা</span></span>' + ic('next') + '</button>' +
      '<button class="card row" data-a="go" data-v="adminTheme"><span class="si g9">' + ic('flask') + '</span><span class="grow"><b>থিম ও ছবি কাস্টমাইজ</b><br><span class="muted small">অ্যাপের নাম, রং, লোগো, ব্যানার, ক্লাস-বিষয়ের ছবি, কার্ড ডিজাইন</span></span>' + ic('next') + '</button>' +
      '<button class="card row" data-a="go" data-v="adminImport"><span class="si g8">' + ic('pen') + '</span><span class="grow"><b>JSON ইমপোর্ট / এক্সপোর্ট</b><br><span class="muted small">JSON ফাইল থেকে নোট-MCQ-SAQ যোগ (প্রিভিউ ও রিপোর্টসহ), অধ্যায় এক্সপোর্ট</span></span>' + ic('next') + '</button>' +
      '<button class="card row" data-a="go" data-v="adminPaste"><span class="si g7">' + ic('pen') + '</span><span class="grow"><b>JSON পেস্ট এডিটর</b><br><span class="muted small">ChatGPT বা নোট থেকে কপি করা JSON সরাসরি পেস্ট করে যাচাই ও ইমপোর্ট</span></span>' + ic('next') + '</button>' +
      '<button class="card row" data-a="go" data-v="adminBackup"><span class="si g6">' + ic('pen') + '</span><span class="grow"><b>ব্যাকআপ ও রিস্টোর</b><br><span class="muted small">' + (ls.get('lastBackup', '') ? 'শেষ ব্যাকআপ: ' + fmtDate(ls.get('lastBackup', '')) : 'এখনো ব্যাকআপ নেওয়া হয়নি — নিয়ে রাখো') + '</span></span>' + ic('next') + '</button>' +
      '<button class="card row" data-a="go" data-v="adminBooks"><span class="si g7">' + ic('book') + '</span><span class="grow"><b>AI বই ম্যানেজার (Ask Your Book)</b><br><span class="muted small">পাঠ্যবইয়ের PDF থেকে লেখা বের করে ইনডেক্স, AI-র জন্য বই চালু/বন্ধ, ত্রুটির রিপোর্ট</span></span>' + ic('next') + '</button>' +
      '<button class="card row" data-a="go" data-v="adminPdfs"><span class="si g5">' + ic('pdf') + '</span><span class="grow"><b>PDF ম্যানেজার</b><br><span class="muted small">PDF আপলোড, ক্লাস-বিষয়-অধ্যায়ে বরাদ্দ, নাম বদল, ফাইল বদল ও মোছা</span></span>' + ic('next') + '</button>' +
      '<section><div class="sec-h"><h2>কাঠামো (ক্লাস → বিষয় → অধ্যায়)</h2></div><div class="card pad0" style="margin-top:10px">' + D.classes.slice().sort(byOrder).map(function (c) {
        var subs = subjOf(c.id), nc = D.chapters.filter(function (x) { return x.classId === c.id; }).length;
        return '<div class="list-i"><b>' + esc(c.name) + '</b><span class="muted small">' + (subs.length ? subs.map(function (x) { return esc(x.name) + ' (' + bn(chapOf(x.id).length) + ')'; }).join(', ') : 'এখনো কোনো বিষয় নেই') + ' · মোট ' + bn(nc) + 'টি অধ্যায়</span></div>';
      }).join('') + '</div></section>' +
      '<section><div class="sec-h"><h2>হোম স্ক্রিন সাজাও</h2></div><div class="card pad0" style="margin-top:10px">' + (function () {
        var hc = homeCfg();
        return Object.keys(HOME_DEF).map(function (k) {
          return '<button class="sw" role="switch" aria-checked="' + hc[k] + '" data-a="homeToggle" data-k="' + k + '"><span>' + HOME_LBL[k] + '</span><i></i></button>';
        }).join('');
      })() + '</div><div class="muted small" style="margin-top:8px">রং, নাম, লোগো, ব্যানার ও ছবি বদলাতে উপরের “থিম ও ছবি কাস্টমাইজ” কার্ডে যাও।</div></section>' +
      '<section id="adm-settings" class="card" style="display:grid;gap:6px"><h2 style="font-size:1.1rem">অ্যাডমিন সেটিংস</h2><div class="row">' + '<span class="si g6">' + ic('shield') + '</span><div class="grow"><b>' + esc(W.auth.info.name) + '</b><br><span class="muted small">ইউজারনেম: ' + esc(W.auth.info.user) + ' · ভূমিকা: ' + esc(W.auth.info.role) + '</span></div></div>' +
      '<div class="muted small">পাসওয়ার্ড কোথাও সরাসরি লেখা থাকে না; শুধু এক-মুখী হ্যাশ সংরক্ষিত থাকে।</div></section>' +
      (W.auth.isInitial() ? '' : chpwForm()) +
      '<div class="notice">নিরাপত্তার সীমা: এটি ক্লায়েন্ট-সাইড লগইন, সার্ভারের মতো নিরাপদ নয়। অ্যাপের কোড ও ডেটা ডিভাইসেই থাকে, তাই দক্ষ কেউ ব্রাউজারের টুল দিয়ে এটি এড়াতে পারে। পাসওয়ার্ড বদলালে নতুন পাসওয়ার্ড শুধু এই ডিভাইসের এই ব্রাউজারে কাজ করে — অন্য ফোনে বা অন্য ব্রাউজারে আবার প্রথম পাসওয়ার্ড লাগবে। পাসওয়ার্ড ভুলে গেলে ব্রাউজারের সাইট-ডেটা মুছলে প্রথম পাসওয়ার্ডে ফিরে যায় (কনটেন্টও মুছে যায়, তাই ব্যাকআপ রাখো)।</div>' +
      '<button class="btn ghost block" data-a="logout">লগআউট</button>';
    return { title: 'অ্যাডমিন প্যানেল', sub: 'Prithwish Bhusan Mahato (96)', html: html };
  };

  /* ================= PHASE 6: অ্যাডমিন — কাঠামো ও কনটেন্ট ব্যবস্থাপনা =================
     সব অ্যাডমিন স্ক্রিন S.admin না থাকলে লগইন পাতা দেখায়। (এটি ক্লায়েন্ট-সাইড সুরক্ষা, সার্ভার-স্তরের নয়।) */
  var ADM_TABS = [['notes', 'নোট', 'notes'], ['mcq', 'MCQ', 'mcqs'], ['saq', 'SAQ', 'saqs'], ['act', 'Activity', 'activities']];
  var STORE_LBL = { notes: 'নোট', mcqs: 'MCQ', saqs: 'SAQ', activities: 'Activity' };

  function toAscii(x) { return String(x == null ? '' : x).replace(/[০-৯]/g, function (c) { return '০১২৩৪৫৬৭৮৯'.indexOf(c); }).trim(); }
  function snippet(t, n) { t = String(t || '').replace(/\s+/g, ' ').trim(); n = n || 70; return t.length > n ? t.slice(0, n) + '…' : t; }
  function mini(label, attrs, cl) { return '<button class="mini' + (cl ? ' ' + cl : '') + '" ' + attrs + '>' + label + '</button>'; }
  function impactText(imp) {
    var parts = [];
    [['subjects', 'বিষয়'], ['chapters', 'অধ্যায়'], ['notes', 'নোট'], ['mcqs', 'MCQ'], ['saqs', 'SAQ'], ['activities', 'Activity'], ['pdfs', 'PDF']].forEach(function (x) {
      if (imp && imp[x[0]]) parts.push(bn(imp[x[0]]) + 'টি ' + x[1]);
    });
    return parts.length ? parts.join(', ') : 'আর কোনো কনটেন্ট নেই';
  }
  function delBox(label, text) {
    return '<div class="delbox" role="alertdialog" aria-label="মোছার নিশ্চিতকরণ"><b>“' + esc(label) + '” মুছবে?</b><span class="small">' + text + ' এটি ফেরানো যাবে না।</span><div class="row"><button class="btn warn grow" data-a="admDelYes">হ্যাঁ, মুছে ফেলো</button><button class="btn ghost grow" data-a="admDelNo">না, থাক</button></div></div>';
  }
  /* ক্লাস মোছা: আগে ব্যাকআপ নামানো বাধ্যতামূলক (বা ঝুঁকি বুঝে ঘরে টিক) */
  function clsDelBox(c) {
    var d = S.p.del || {}, ok = !!d.bk || !!d.skip;
    return '<div class="delbox" role="alertdialog" aria-label="ক্লাস মোছার নিশ্চিতকরণ"><b>“' + esc(c.name) + '” পুরোপুরি মুছবে?</b>' +
      '<span class="small">এর সঙ্গে মুছবে: ' + impactText(d.imp) + '। এটি ফেরানো যাবে না। <b>বিকল্প:</b> মোছার বদলে “বন্ধ করো” দিলে কিছুই হারায় না।</span>' +
      '<span class="small">' + (d.bk ? '✔ ব্যাকআপ ডাউনলোড শুরু হয়েছে — ফাইলটি ফোনে সংরক্ষিত হয়েছে কিনা দেখে নাও।' : 'ধাপ ১: আগে এই ক্লাসের ব্যাকআপ (PDF-সহ) নামাও।') + '</span>' +
      '<button class="btn grow" data-a="admDelBk"' + (S.p.busy ? ' disabled' : '') + '>' + (d.bk ? 'আবার ব্যাকআপ নামাও' : 'ব্যাকআপ নামাও') + '</button>' +
      '<label class="row chk" style="gap:10px"><input type="checkbox" data-a="admDelSkip"' + (d.skip ? ' checked' : '') + '> <span class="small">ব্যাকআপ ছাড়াই মুছব — ঝুঁকি বুঝেছি</span></label>' +
      '<div class="row"><button class="btn warn grow" data-a="admDelYes"' + (ok ? '' : ' disabled') + '>ধাপ ২: হ্যাঁ, মুছে ফেলো</button><button class="btn ghost grow" data-a="admDelNo">না, থাক</button></div></div>';
  }
  function renameForm(kind, id, val, label) {
    return '<form class="rename" data-f="rename' + kind + '" data-id="' + esc(id) + '"><input name="name" type="text" value="' + esc(val) + '" aria-label="' + label + '" required>' +
      '<button class="mini pri" type="submit">সংরক্ষণ</button>' + mini('বাতিল', 'type="button" data-a="admEditNo"') + '</form>';
  }
  function addRow(kind, id, ph) {
    return '<form class="addrow" data-f="add' + kind + '" data-id="' + esc(id) + '"><input name="name" type="text" placeholder="' + ph + '" aria-label="' + ph + '" required><button class="mini pri" type="submit">যোগ করো</button></form>';
  }
  var isEd = function (k, id) { return S.p.edit && S.p.edit.k === k && S.p.edit.id === id; };
  var isDel = function (k, id) { return S.p.del && S.p.del.k === k && S.p.del.id === id; };

  function admSubject(sb) {
    var chs = chapOf(sb.id);
    var head = isEd('Subject', sb.id)
      ? renameForm('Subject', sb.id, sb.name, 'বিষয়ের নতুন নাম')
      : '<b class="grow">' + esc(sb.name) + '</b>' + mini('↑', 'data-a="admMove" data-k="subjects" data-id="' + esc(sb.id) + '" data-d="-1" aria-label="উপরে নাও"') + mini('↓', 'data-a="admMove" data-k="subjects" data-id="' + esc(sb.id) + '" data-d="1" aria-label="নিচে নাও"') +
        mini('নাম বদলাও', 'data-a="admEdit" data-k="Subject" data-id="' + esc(sb.id) + '"') + mini('মুছো', 'data-a="admDel" data-k="subject" data-id="' + esc(sb.id) + '"', 'dng');
    var rows = chs.map(function (ch) {
      if (isEd('Chapter', ch.id)) return '<div class="adm-row">' + renameForm('Chapter', ch.id, ch.title, 'অধ্যায়ের নতুন নাম') + '</div>';
      return '<div class="adm-row"><button class="adm-t" data-a="go" data-v="adminChapter" data-id="' + esc(ch.id) + '"><b>' + esc(ch.title) + '</b><span class="muted small">' +
        bn(cnt(D.notes, ch.id)) + ' নোট · ' + bn(cnt(D.mcqs, ch.id)) + ' MCQ · ' + bn(cnt(D.saqs, ch.id)) + ' SAQ · ' + bn(cnt(D.activities, ch.id)) + ' Activity</span></button>' +
        mini('↑', 'data-a="admMove" data-k="chapters" data-id="' + esc(ch.id) + '" data-d="-1" aria-label="উপরে নাও"') + mini('↓', 'data-a="admMove" data-k="chapters" data-id="' + esc(ch.id) + '" data-d="1" aria-label="নিচে নাও"') +
        mini('নাম', 'data-a="admEdit" data-k="Chapter" data-id="' + esc(ch.id) + '"') + mini('মুছো', 'data-a="admDel" data-k="chapter" data-id="' + esc(ch.id) + '"', 'dng') + '</div>' +
        (isDel('chapter', ch.id) ? delBox(ch.title, 'এর সঙ্গে মুছবে: ' + impactText(S.p.del.imp) + '।') : '');
    }).join('');
    return '<div class="card adm-sub"><div class="row" style="flex-wrap:wrap">' + head + '</div>' +
      (isDel('subject', sb.id) ? delBox(sb.name, 'এর সঙ্গে মুছবে: ' + impactText(S.p.del.imp) + '।') : '') +
      '<div class="adm-list">' + (rows || '<span class="muted small">এই বিষয়ে এখনো অধ্যায় নেই।</span>') + '</div>' + addRow('Chapter', sb.id, 'নতুন অধ্যায়ের নাম') + '</div>';
  }

  V.adminContent = function () {
    if (!S.admin) return V.admin();
    var cl = D.classes.slice().sort(byOrder);
    var c = cls(S.p.cls) || cl[0];
    var chips = '<div class="tabs" role="tablist" aria-label="ক্লাস">' + cl.map(function (x) {
      return '<button class="tab" role="tab" data-a="admCls" data-id="' + x.id + '" aria-selected="' + (c && c.id === x.id) + '">' + esc(x.name) + (x.active === false ? ' <small>(বন্ধ)</small>' : '') + '</button>';
    }).join('') + '</div>';
    var have = {}; D.classes.forEach(function (x) { have[x.number] = 1; });
    var quickAdd = [11, 12].filter(function (n) { return !have[n]; }).map(function (n) { return mini('+ ক্লাস ' + bn(n) + ' যোগ করো', 'data-a="admClsQuick" data-n="' + n + '"', 'pri'); }).join(' ');
    var addClass = '<form class="card form" data-f="addClass"><h2 style="font-size:1.05rem">নতুন ক্লাস যোগ করো</h2>' +
      (quickAdd ? '<div class="row" style="flex-wrap:wrap;gap:6px">' + quickAdd + '</div>' : '') +
      '<div class="adm-two"><div class="field"><label for="acn">ক্লাস নম্বর (১–৯৯; ১১, ১২, ১৩… যেকোনো)</label><input id="acn" name="num" type="text" inputmode="numeric" maxlength="2" required></div>' +
      '<div class="field"><label for="acname">নাম (ঐচ্ছিক)</label><input id="acname" name="name" type="text" maxlength="60" placeholder="যেমন: ক্লাস ১১ (বিজ্ঞান)"></div></div>' +
      '<label class="row chk" style="gap:10px"><input type="checkbox" name="act" checked> <span class="small">ছাত্রদের জন্য এখনই চালু</span></label>' +
      '<button class="btn block" type="submit">ক্লাস যোগ করো</button></form>';
    var clsTable = '<section class="card" style="display:grid;gap:8px"><h2 style="font-size:1.05rem">ক্লাস তালিকা ও অবস্থা</h2><div class="muted small">“বন্ধ” ক্লাস ছাত্ররা দেখে না (কনটেন্ট মোছে না)। এখানে সব ক্লাস চালু/বন্ধ করা যায়।</div>' +
      cl.map(function (x) {
        var nS = subjOf(x.id).length, nC = D.chapters.filter(function (y) { return y.classId === x.id; }).length;
        return '<div class="row" style="gap:8px;flex-wrap:wrap"><span class="grow"><b>' + esc(x.name) + '</b> <span class="muted small">· ' + bn(nS) + ' বিষয় · ' + bn(nC) + ' অধ্যায়</span></span>' +
          '<span class="tag' + (x.active === false ? '' : ' tag-sample') + '">' + (x.active === false ? 'বন্ধ' : 'চালু') + '</span>' +
          mini(x.active === false ? 'চালু করো' : 'বন্ধ করো', 'data-a="admClsToggle" data-id="' + x.id + '"') + '</div>';
      }).join('') + '</section>';
    var panel = '';
    if (c) {
      var subs = subjOf(c.id);
      var head = isEd('Class', c.id)
        ? renameForm('Class', c.id, c.name, 'ক্লাসের নতুন নাম')
        : '<h2 class="grow" style="font-size:1.2rem">' + esc(c.name) + '</h2>' + mini('নাম বদলাও', 'data-a="admEdit" data-k="Class" data-id="' + c.id + '"') + mini(c.active === false ? 'চালু করো' : 'বন্ধ করো', 'data-a="admClsToggle" data-id="' + c.id + '"') + mini('ক্লাস মুছো', 'data-a="admDel" data-k="class" data-id="' + c.id + '"', 'dng');
      panel = '<section class="card" style="display:grid;gap:12px"><div class="row" style="flex-wrap:wrap">' + head + '</div>' +
        (isDel('class', c.id) ? clsDelBox(c) : '') +
        addRow('Subject', c.id, 'নতুন বিষয়ের নাম') + '</section>' +
        (subs.length ? subs.map(admSubject).join('') : empty('book', 'এই ক্লাসে এখনো বিষয় নেই', 'উপরের ঘরে বিষয়ের নাম লিখে যোগ করো।'));
    }
    var html = '<div class="notice" id="adm-msg" hidden></div>' + chips + (panel || empty('grid', 'কোনো ক্লাস নেই', 'নিচের ফর্ম দিয়ে ক্লাস যোগ করো।')) + clsTable + addClass +
      '<div class="muted small">অধ্যায়ের নামে চাপলে সেই অধ্যায়ের নোট, MCQ, SAQ ও Activity সম্পাদনা করা যায়। কিছু মুছলে সংশ্লিষ্ট সব কনটেন্ট, অগ্রগতি ও বুকমার্কও মুছে যায়।</div>';
    return { title: 'বিষয়বস্তু ব্যবস্থাপনা', sub: 'ক্লাস → বিষয় → অধ্যায়', back: true, html: html };
  };

  function admRow(store, r, i, n) {
    var title = store === 'notes' ? r.heading : r.question;
    var sub = store === 'notes' ? snippet(r.content) : store === 'mcqs' ? 'সঠিক উত্তর: ' + snippet(r.answer, 50) : snippet(r.answer);
    return '<div class="adm-row"><div class="adm-t"><b>' + bn(i + 1) + '. ' + esc(snippet(title, 80)) + '</b><span class="muted small">' + esc(sub) + '</span></div>' +
      mini('↑', 'data-a="admMove" data-k="' + store + '" data-id="' + esc(r.id) + '" data-d="-1" aria-label="উপরে নাও"') + mini('↓', 'data-a="admMove" data-k="' + store + '" data-id="' + esc(r.id) + '" data-d="1" aria-label="নিচে নাও"') +
      mini('সম্পাদনা', 'data-a="admItem" data-store="' + store + '" data-chid="' + esc(r.chapterId) + '" data-id="' + esc(r.id) + '"') + mini('মুছো', 'data-a="admDel" data-k="' + store + '" data-id="' + esc(r.id) + '"', 'dng') + '</div>' +
      (isDel(store, r.id) ? delBox(title, '') : '');
  }

  V.adminChapter = function () {
    if (!S.admin) return V.admin();
    var ch = chap(S.p.id);
    if (!ch) return { title: 'অধ্যায়', back: true, html: empty('note', 'অধ্যায় পাওয়া যায়নি', '') };
    var tab = S.p.tab || 'notes', def = ADM_TABS.filter(function (t) { return t[0] === tab; })[0] || ADM_TABS[0], store = def[2];
    var rows = items(D[store], ch.id), s = subj(ch.subjectId) || {}, c = cls(ch.classId) || {};
    var tabs = '<div class="tabs" role="tablist">' + ADM_TABS.map(function (t) {
      var n = cnt(D[t[2]], ch.id);
      return '<button class="tab" role="tab" data-a="tab" data-tab="' + t[0] + '" aria-selected="' + (def[0] === t[0]) + '">' + t[1] + (n ? '<small>' + bn(n) + '</small>' : '') + '</button>';
    }).join('') + '</div>';
    var html = '<div class="notice" id="adm-msg" hidden></div><div><div class="muted small">' + esc(c.name || '') + ' · ' + esc(s.name || '') + '</div><h1 style="font-size:1.35rem">' + esc(ch.title) + '</h1></div>' + tabs +
      '<button class="btn block" data-a="admNew" data-store="' + store + '" data-chid="' + esc(ch.id) + '">+ নতুন ' + STORE_LBL[store] + ' যোগ করো</button>' +
      (rows.length ? '<div class="adm-list card pad0">' + rows.map(function (r, i) { return admRow(store, r, i, rows.length); }).join('') + '</div>' : empty('note', 'এখনো কোনো ' + STORE_LBL[store] + ' নেই', 'উপরের বাটনে চেপে প্রথমটি যোগ করো।')) +
      '<button class="btn ghost block" data-a="go" data-v="chapter" data-id="' + esc(ch.id) + '">শিক্ষার্থী যেভাবে দেখে সেভাবে দেখো</button>';
    return { title: 'কনটেন্ট সম্পাদনা', sub: ch.title, back: true, html: html };
  };

  V.adminEdit = function () {
    if (!S.admin) return V.admin();
    var st = S.p.store, ch = chap(S.p.chid);
    if (!ch || !STORE_LBL[st]) return { title: 'সম্পাদনা', back: true, html: empty('note', 'অধ্যায় পাওয়া যায়নি', '') };
    var rec = S.p.id ? (D[st].filter(function (x) { return x.id === S.p.id; })[0] || null) : null;
    var v = function (k) { return rec && rec[k] != null ? rec[k] : ''; };
    var fields = '';
    if (st === 'notes') {
      fields = '<div class="field"><label for="f-heading">শিরোনাম</label><input id="f-heading" name="heading" type="text" value="' + esc(v('heading')) + '" required></div>' +
        '<div class="field"><label for="f-content">বিস্তারিত লেখা</label><textarea id="f-content" name="content" rows="10" required>' + esc(v('content')) + '</textarea></div>' +
        '<div class="muted small">টিপ: নতুন লাইনে <b>- </b> দিয়ে শুরু করলে তালিকা হয়। <b>সংজ্ঞা:</b>, <b>উদাহরণ:</b>, <b>সূত্র:</b>, <b>গুরুত্বপূর্ণ:</b> বা <b>মনে রাখো:</b> দিয়ে শুরু করলে রঙিন বক্স হয়।</div>';
    } else if (st === 'mcqs') {
      var opts = rec && rec.options ? rec.options : ['', '', '', ''], correct = rec ? Math.max(0, opts.indexOf(rec.answer)) : 0;
      fields = '<div class="field"><label for="f-question">প্রশ্ন</label><textarea id="f-question" name="question" rows="3" required>' + esc(v('question')) + '</textarea></div>' +
        '<fieldset class="opt-set"><legend>চারটি অপশন (সঠিকটিতে টিক দাও)</legend>' + ['ক', 'খ', 'গ', 'ঘ'].map(function (l, i) {
          return '<div class="opt-in"><label class="rad"><input type="radio" name="ans" value="' + i + '"' + (i === correct ? ' checked' : '') + ' aria-label="অপশন ' + l + ' সঠিক"><span>' + l + '</span></label><input id="f-o' + i + '" name="o' + i + '" type="text" value="' + esc(opts[i]) + '" aria-label="অপশন ' + l + '" required></div>';
        }).join('') + '</fieldset>' +
        '<div class="field"><label for="f-explanation">উত্তরের ব্যাখ্যা (ঐচ্ছিক)</label><textarea id="f-explanation" name="explanation" rows="3">' + esc(v('explanation')) + '</textarea></div>';
    } else {
      fields = '<div class="field"><label for="f-question">প্রশ্ন</label><textarea id="f-question" name="question" rows="3" required>' + esc(v('question')) + '</textarea></div>' +
        '<div class="field"><label for="f-answer">উত্তর</label><textarea id="f-answer" name="answer" rows="6" required>' + esc(v('answer')) + '</textarea></div>';
    }
    var html = '<div class="muted small">' + esc(ch.title) + '</div>' +
      '<form class="card form" data-f="saveItem" data-store="' + st + '" data-chid="' + esc(ch.id) + '"' + (rec ? ' data-id="' + esc(rec.id) + '"' : '') + '>' + fields +
      '<div class="err" id="item-err" role="alert"></div><div class="row"><button class="btn grow" type="submit">সংরক্ষণ করো</button><button class="btn ghost grow" type="button" data-a="back">বাতিল</button></div></form>';
    return { title: (rec ? 'সম্পাদনা: ' : 'নতুন ') + STORE_LBL[st], sub: ch.title, back: true, html: html };
  };

  /* ---------- অ্যাডমিনের ক্রিয়া ---------- */
  function admMsg(text) {
    toast(text);
    var e = $('adm-msg');
    if (e) { e.textContent = text; e.hidden = false; }
  }
  async function admDo(promise, okMsg) {
    var r = await promise;
    if (!r.ok) { admMsg(r.error || 'কাজটি করা যায়নি।'); return r; }
    await refresh();
    if (okMsg) toast(okMsg);
    return r;
  }
  var KIND_LBL = { class: 'ক্লাস', subject: 'বিষয়', chapter: 'অধ্যায়' };
  async function adminAction(a, d) {
    if (!S.admin) return;
    if (a.indexOf('admImp') === 0 || a.indexOf('admExp') === 0) { await impAction(a, d); return; }
    if (a.indexOf('admPaste') === 0) { await pasteAction(a); return; }
    if (a.indexOf('admBrand') === 0) { await brandAction(a, d); return; }
    if (a.indexOf('admBk') === 0) { await bkAction(a, d); return; }
    if (a.indexOf('admBook') === 0) { await bookAction(a, d); return; }
    if (a.indexOf('admPack') === 0) { await packAction(a, d); return; }
    if (a.indexOf('admAi') === 0) { await aiAction(a); return; }
    var st = W.db.struct, ct = W.db.content;
    if (a === 'admCls') { S.p.cls = d.id; S.p.edit = null; S.p.del = null; render(true); }
    else if (a === 'admEdit') { S.p.edit = { k: d.k, id: d.id }; S.p.del = null; render(true); }
    else if (a === 'admEditNo') { S.p.edit = null; render(true); }
    else if (a === 'admPdfEdit') {
      var pr = D.pdfs.filter(function (x) { return x.id === d.id; })[0];
      if (pr) { S.p.edit = { k: 'Pdf', id: d.id }; S.p.del = null; S.sel.edit = { c: pr.classId || '', s: pr.subjectId || '', ch: pr.chapterId || '' }; render(true); }
    }
    else if (a === 'admDelNo') { S.p.del = null; render(true); }
    else if (a === 'admClsToggle') {
      var tc = cls(d.id); if (!tc) return;
      var tr = await st.setClassActive(d.id, tc.active === false);
      if (!tr.ok) { admMsg(tr.error); return; }
      await refresh(); toast(tr.active ? tc.name + ' এখন চালু' : tc.name + ' এখন বন্ধ (ছাত্ররা দেখবে না)'); render(true);
    }
    else if (a === 'admClsQuick') {
      var qr = await admDo(st.addClass(d.n, ''), 'ক্লাস ' + bn(d.n) + ' যোগ হয়েছে');
      if (qr.ok) { S.p.cls = qr.id; render(true); }
    }
    else if (a === 'admDelSkip') { if (S.p.del) { S.p.del.skip = !S.p.del.skip; render(true); } }
    else if (a === 'admDelBk') {
      if (!S.p.del || S.p.del.k !== 'class') return;
      S.p.busy = true; render(true);
      var br;
      try { br = await W.db.exportBackup({ scope: { type: 'class', id: S.p.del.id }, pdfs: true, images: false, progress: false, settings: false }); }
      catch (e) { br = { ok: false, error: 'ব্যাকআপ তৈরি করা যায়নি (মেমরি কম?)।' }; }
      S.p.busy = false;
      if (!br.ok) { render(true); admMsg(br.error || 'ব্যাকআপ তৈরি করা যায়নি।'); return; }
      var dn = new Date(), pd = function (n) { return n < 10 ? '0' + n : '' + n; };
      saveText(JSON.stringify(br.backup), 'wbbse-backup-' + dn.getFullYear() + '-' + pd(dn.getMonth() + 1) + '-' + pd(dn.getDate()) + '-class-' + S.p.del.id + '.json');
      ls.set('lastBackup', br.backup.created); S.p.del.bk = true; render(true); toast('ব্যাকআপ ডাউনলোড শুরু হয়েছে');
    }
    else if (a === 'admDel') {
      S.p.edit = null;
      S.p.del = { k: d.k, id: d.id, imp: KIND_LBL[d.k] ? await st.impact(d.k, d.id) : null };
      render(true);
    } else if (a === 'admDelYes') {
      var x = S.p.del; if (!x) return;
      if (x.k === 'class' && !x.bk && !x.skip) { admMsg('আগে ব্যাকআপ নামাও, বা “ঝুঁকি বুঝেছি” টিক দাও।'); return; }
      var r = x.k === 'pdf' ? await W.db.pdfs.remove(x.id) : x.k === 'class' ? await st.deleteClass(x.id) : x.k === 'subject' ? await st.deleteSubject(x.id) : x.k === 'chapter' ? await st.deleteChapter(x.id) : await ct.remove(x.k, x.id);
      if (!r.ok) { admMsg(r.error); return; }
      await refresh();
      if (x.k === 'class') S.p.cls = null;
      S.p.del = null;
      toast('মুছে ফেলা হয়েছে');
      render(true);
    } else if (a === 'admMove') {
      var mv = (d.k === 'subjects' || d.k === 'chapters') ? await st.move(d.k, d.id, +d.d) : await ct.move(d.k, d.id, +d.d);
      if (!mv.ok) { admMsg(mv.error); return; }
      await refresh(); render(true);
    } else if (a === 'admNew') go('adminEdit', { store: d.store, chid: d.chid });
    else if (a === 'admItem') go('adminEdit', { store: d.store, chid: d.chid, id: d.id });
  }

  async function adminSubmit(f, kind) {
    var el = f.elements, st = W.db.struct, ct = W.db.content, id = f.dataset.id, r;
    if (kind === 'addClass') {
      r = await admDo(st.addClass(toAscii(el.num.value), el.name.value, { active: el.act ? !!el.act.checked : true }), 'ক্লাস যোগ হয়েছে');
      if (r.ok) { S.p.cls = r.id; render(true); }
    } else if (kind === 'renameClass' || kind === 'renameSubject' || kind === 'renameChapter') {
      r = await admDo(kind === 'renameClass' ? st.renameClass(id, el.name.value) : kind === 'renameSubject' ? st.renameSubject(id, el.name.value) : st.updateChapter(id, { title: el.name.value }), 'নাম বদলানো হয়েছে');
      if (r.ok) { S.p.edit = null; render(true); }
    } else if (kind === 'addSubject') {
      r = await admDo(st.addSubject(id, el.name.value), 'বিষয় যোগ হয়েছে');
      if (r.ok) render(true);
    } else if (kind === 'addChapter') {
      r = await admDo(st.addChapter(id, el.name.value), 'অধ্যায় যোগ হয়েছে');
      if (r.ok) render(true);
    } else if (kind === 'savePdf') {
      var asg = selAssign('edit');
      r = await admDo(W.db.pdfs.update(id, { name: el.name.value, classId: asg.classId, subjectId: asg.subjectId, chapterId: asg.chapterId }), 'সংরক্ষিত হয়েছে');
      if (r.ok) { S.p.edit = null; render(true); }
    } else if (kind === 'saveItem') {
      var store = f.dataset.store, fields;
      if (store === 'notes') fields = { heading: el.heading.value, content: el.content.value };
      else if (store === 'mcqs') {
        var o = [el.o0.value, el.o1.value, el.o2.value, el.o3.value];
        fields = { question: el.question.value, options: o, answer: o[+el.ans.value], explanation: el.explanation.value };
      } else fields = { question: el.question.value, answer: el.answer.value };
      var res = id ? await ct.update(store, id, fields) : await ct.add(store, f.dataset.chid, fields);
      if (!res.ok) { var ie = $('item-err'); if (ie) ie.textContent = res.error; toast(res.error); return; }
      await refresh();
      toast(id ? 'সংরক্ষিত হয়েছে' : STORE_LBL[store] + ' যোগ হয়েছে');
      back();
    }
  }

  /* ================= PHASE 7: PDF লাইব্রেরি, রিডার ও অ্যাডমিন ম্যানেজার ================= */
  var PDFJS = {
    lib: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
    worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
    p: null
  };
  S.sel = { up: { c: '', s: '', ch: '' }, edit: { c: '', s: '', ch: '' } };
  S.pdf = { id: null, page: 1, pages: 0, zoom: 1 };
  S.pdfTok = 0; S.pdfDoc = null; S.pdfTask = null;

  function nrm(x) { return String(x == null ? '' : x).trim().replace(/\s+/g, ' ').toLowerCase(); }
  function pdfLabel(f) {
    var parts = [], c = cls(f.classId), s = subj(f.subjectId), ch = chap(f.chapterId);
    if (c) parts.push(c.name);
    if (s) parts.push(s.name);
    if (ch) parts.push(ch.title);
    return parts.length ? parts.join(' › ') : 'কোথাও বরাদ্দ করা নেই';
  }
  function pdfSorted(list) { return list.slice().sort(function (a, b) { return (b.added || 0) - (a.added || 0); }); }
  function fileNameOf(name) { name = String(name || 'document').replace(/[\\/:*?"<>|]+/g, '_'); return /\.pdf$/i.test(name) ? name : name + '.pdf'; }

  /* ---------- PDF কার্ড ও তালিকা (শিক্ষার্থীর দিকে) ---------- */
  function pdfCard(f) {
    return '<div class="card pdf-card"><div class="row"><span class="si g5">' + ic('pdf') + '</span><span class="grow"><b>' + esc(f.name) + '</b><br><span class="muted small">' + esc(pdfLabel(f)) + '</span><br><span class="muted small">' + fmtBytes(f.size) + ' · ' + fmtDay(f.added) + '</span></span></div>' +
      '<div class="row" style="flex-wrap:wrap">' + offlineTag() + '<span class="grow"></span>' + mini('ডাউনলোড', 'data-a="pdfDl" data-id="' + esc(f.id) + '"') + mini('পড়ো', 'data-a="pdfOpen" data-id="' + esc(f.id) + '"', 'pri') + '</div></div>';
  }
  function pdfRowsHtml(list) {
    return list.length ? '<div class="grid g-list">' + list.map(pdfCard).join('') + '</div>'
      : empty('pdf', 'কোনো PDF পাওয়া যায়নি', D.pdfs.length ? 'অন্য শব্দ বা অন্য ক্লাস দিয়ে চেষ্টা করো।' : 'অ্যাডমিন PDF যোগ করলে এখানে দেখা যাবে।');
  }
  function libList() {
    var q = nrm(S.p.q), c = S.p.cls;
    return pdfSorted(pdfsL().filter(function (f) { return (!c || c === 'all' || f.classId === c) && (!q || nrm(f.name).indexOf(q) >= 0); }));
  }

  V.pdfs = function () {
    var withPdf = liveClasses().sort(byOrder).filter(function (c) { return pdfsL().some(function (f) { return f.classId === c.id; }); });
    var cur = S.p.cls || 'all';
    var chips = '<div class="tabs" role="tablist" aria-label="ক্লাস অনুযায়ী ফিল্টার"><button class="tab" role="tab" data-a="pdfCls" data-id="all" aria-selected="' + (cur === 'all') + '">সব<small>' + bn(D.pdfs.length) + '</small></button>' +
      withPdf.map(function (c) { return '<button class="tab" role="tab" data-a="pdfCls" data-id="' + c.id + '" aria-selected="' + (cur === c.id) + '">' + esc(c.name) + '</button>'; }).join('') + '</div>';
    var html = '<div class="search card-search" role="search"><span class="muted">' + ic('search') + '</span><input id="pdf-q" type="search" data-live="pdfQ" placeholder="PDF-এর নাম খোঁজো…" aria-label="PDF সার্চ" value="' + esc(S.p.q || '') + '"></div>' +
      (pdfsL().length ? chips : '') + '<div id="pdf-list">' + pdfRowsHtml(libList()) + '</div>' +
      '<div class="muted small">PDF একবার সংরক্ষিত হলে ইন্টারনেট ছাড়াই পড়া যায়। রিডার প্রথমবার খুলতে ইন্টারনেট লাগতে পারে (নিচের নোট দেখো)।</div>';
    return { title: 'PDF লাইব্রেরি', sub: bn(pdfsL().length) + 'টি PDF', html: html };
  };

  /* ---------- রিডার (pdf.js) ---------- */
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var el = document.createElement('script');
      el.src = src;
      el.onload = res;
      el.onerror = function () { rej(new Error('load failed: ' + src)); };
      document.head.appendChild(el);
    });
  }
  /* pdf.js ও তার worker দুটিই script হিসেবে লোড হয় (CDN থেকে, Service Worker ক্যাশ করে রাখে)।
     worker আগে লোড হলে pdf.js নিজে থেকে মূল থ্রেডে চালায়, তাই আলাদা Worker-এর অনুমতি লাগে না। */
  function loadPdfJs() {
    if (window.pdfjsLib && window.pdfjsLib.getDocument) return Promise.resolve(window.pdfjsLib);
    if (!PDFJS.p) {
      PDFJS.p = loadScript(PDFJS.lib).then(function () { return loadScript(PDFJS.worker); }).then(function () {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS.worker;
        return window.pdfjsLib;
      }).catch(function (e) { PDFJS.p = null; throw e; });
    }
    return PDFJS.p;
  }
  function stage(html) { var st = $('pdf-stage'); if (st) st.innerHTML = html; }
  function pdfCur() { return D.pdfs.filter(function (x) { return x.id === S.pdf.id; })[0]; }

  V.pdfView = function () {
    var f = S.p.pack ? { id: 'pack:' + S.p.pack, name: S.p.name || 'বই', size: 0, pack: true } : D.pdfs.filter(function (x) { return x.id === S.p.id; })[0];
    if (!f) return { title: 'PDF', back: true, html: empty('pdf', 'PDF পাওয়া যায়নি', 'এটি মুছে ফেলা হয়ে থাকতে পারে।') };
    var html = '<div class="card pdf-bar"><div class="row"><button class="mini" id="pdf-prev" data-a="pdfPrev" aria-label="আগের পাতা" disabled>‹ আগের</button><span class="grow" id="pdf-pos" style="text-align:center;font-weight:600">লোড হচ্ছে…</span><button class="mini" id="pdf-next" data-a="pdfNext" aria-label="পরের পাতা" disabled>পরের ›</button></div>' +
      '<div class="row" style="flex-wrap:wrap"><button class="mini" data-a="pdfZoom" data-d="-1" aria-label="ছোট করো">− ছোট</button><span id="pdf-zoom" class="muted small" style="min-width:3.2em;text-align:center">১০০%</span><button class="mini" data-a="pdfZoom" data-d="1" aria-label="বড় করো">+ বড়</button><span class="grow"></span>' + (f.pack ? '' : '<button class="mini pri" data-a="pdfDl" data-id="' + esc(f.id) + '">ডাউনলোড</button>') + '</div></div>' +
      '<div class="pdf-stage" id="pdf-stage" aria-live="polite"><div class="empty"><span>PDF খোলা হচ্ছে…</span></div></div>' +
      '<div class="muted small">' + (f.pack ? 'অ্যাপের সঙ্গে হোস্ট করা বই' : esc(pdfLabel(f)) + ' · ' + fmtBytes(f.size)) + '</div>';
    return { title: f.name, sub: f.pack ? 'বইয়ের পাতা' : pdfLabel(f), back: true, html: html };
  };

  async function startPdfView() {
    var f = S.p.pack ? { id: 'pack:' + S.p.pack, pack: true } : D.pdfs.filter(function (x) { return x.id === S.p.id; })[0];
    if (!f) return;
    var tok = ++S.pdfTok;
    var saved = parseInt(S.p.page, 10) || (ls.get('pdfpos', {}) || {})[f.id] || 1;
    S.pdf = { id: f.id, page: saved, pages: 0, zoom: 1 };
    try {
      var lib = await loadPdfJs();
      var data;
      if (f.pack) {
        var resp = await fetch(S.p.url);
        if (!resp.ok) throw new Error('packfail');
        data = await resp.arrayBuffer();
      } else data = await W.db.pdfs.getData(f.id);
      if (!data) throw new Error('ফাইলের তথ্য পাওয়া যায়নি');
      var doc = await lib.getDocument({ data: new Uint8Array(data.slice(0)) }).promise;
      if (tok !== S.pdfTok) { try { doc.destroy(); } catch (e) { /* ignore */ } return; }
      S.pdfDoc = doc;
      S.pdf.pages = doc.numPages;
      S.pdf.page = Math.max(1, Math.min(saved, doc.numPages));
      await drawPdfPage(tok);
    } catch (err) {
      if (tok !== S.pdfTok) return;
      var offline = /load failed/.test(String(err && err.message)), pk = /packfail|Failed to fetch|NetworkError/.test(String(err && err.message));
      stage('<div class="empty"><b>PDF খোলা যায়নি</b><span>' + (pk ? 'বইটির PDF নামানো যায়নি। ইন্টারনেট চালু আছে কিনা দেখো; একবার নামলে পরে অফলাইনেও খুলতে পারে। এখন বইয়ের ছাপা পাতা ' + bn(S.pdf.page) + ' দেখে মিলিয়ে নাও।' : offline ? 'পাঠক (reader) লাইব্রেরি লোড হয়নি। একবার ইন্টারনেট চালু করে এই পাতা খুললে পরের বার অফলাইনেও খুলবে। এখনকার জন্য ডাউনলোড করে অন্য অ্যাপে খুলতে পারো।' : 'ফাইলটি নষ্ট হতে পারে। ডাউনলোড করে অন্য অ্যাপে খুলে দেখো।') + '</span></div>');
      var pos = $('pdf-pos'); if (pos) pos.textContent = 'খোলা যায়নি';
    }
  }

  async function drawPdfPage(tok) {
    var doc = S.pdfDoc;
    if (!doc || (tok && tok !== S.pdfTok)) return;
    if (S.pdfTask) { try { S.pdfTask.cancel(); } catch (e) { /* ignore */ } S.pdfTask = null; }
    var pageNo = S.pdf.page, page = await doc.getPage(pageNo);
    if (tok && tok !== S.pdfTok) return;
    var host = $('pdf-stage'), base = page.getViewport({ scale: 1 });
    var avail = Math.max(240, (host && host.clientWidth ? host.clientWidth : 360) - 16);
    var scale = avail / base.width * S.pdf.zoom, dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    var vp = page.getViewport({ scale: scale }), rvp = page.getViewport({ scale: scale * dpr });
    var canvas = document.createElement('canvas');
    canvas.width = Math.floor(rvp.width); canvas.height = Math.floor(rvp.height);
    canvas.style.width = Math.floor(vp.width) + 'px'; canvas.style.height = Math.floor(vp.height) + 'px';
    canvas.setAttribute('aria-label', 'PDF-এর পাতা ' + bn(pageNo));
    var task = page.render({ canvasContext: canvas.getContext('2d'), canvas: canvas, viewport: rvp });
    S.pdfTask = task;
    try { await task.promise; } catch (e) { if (e && e.name === 'RenderingCancelledException') return; throw e; }
    if (tok && tok !== S.pdfTok) return;
    if (host) { host.innerHTML = ''; host.appendChild(canvas); host.scrollTop = 0; }
    var pos = $('pdf-pos'), pv = $('pdf-prev'), nx = $('pdf-next'), zm = $('pdf-zoom');
    if (pos) pos.textContent = 'পাতা ' + bn(pageNo) + ' / ' + bn(S.pdf.pages);
    if (pv) pv.disabled = pageNo <= 1;
    if (nx) nx.disabled = pageNo >= S.pdf.pages;
    if (zm) zm.textContent = bn(Math.round(S.pdf.zoom * 100)) + '%';
    var all = ls.get('pdfpos', {}) || {};
    all[S.pdf.id] = pageNo;
    ls.set('pdfpos', all);
  }

  async function downloadPdf(id) {
    var f = D.pdfs.filter(function (x) { return x.id === id; })[0];
    if (!f) return;
    var data = await W.db.pdfs.getData(id);
    if (!data) { toast('ফাইলটি পাওয়া যায়নি'); return; }
    var url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
    var a = document.createElement('a');
    a.href = url; a.download = fileNameOf(f.name);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
    toast('ডাউনলোড শুরু হয়েছে। (প্রিভিউ পেজে ব্রাউজার ডাউনলোড আটকে দিতে পারে; ইনস্টল করা অ্যাপে কাজ করবে।)');
  }

  function pdfAction(a, d) {
    if (a === 'pdfOpen') go('pdfView', { id: d.id });
    else if (a === 'pdfDl') downloadPdf(d.id);
    else if (a === 'pdfCls') { S.p.cls = d.id; render(true); }
    else if (a === 'pdfPrev' && S.pdf.page > 1) { S.pdf.page--; drawPdfPage(S.pdfTok); }
    else if (a === 'pdfNext' && S.pdf.page < S.pdf.pages) { S.pdf.page++; drawPdfPage(S.pdfTok); }
    else if (a === 'pdfZoom') {
      var z = Math.round((S.pdf.zoom + (d.d === '1' ? 0.25 : -0.25)) * 100) / 100;
      S.pdf.zoom = Math.max(0.5, Math.min(3, z));
      drawPdfPage(S.pdfTok);
    }
  }

  /* ---------- অ্যাডমিন: PDF ম্যানেজার ---------- */
  function selOpts(list, cur, label) {
    return '<option value="">' + label + '</option>' + list.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === cur ? ' selected' : '') + '>' + esc(x.name || x.title) + '</option>'; }).join('');
  }
  function selectsInner(px) {
    var st = S.sel[px] || {}, subs = st.c ? subjOf(st.c) : [], chs = st.s ? chapOf(st.s) : [];
    return '<div class="field"><label for="' + px + '-c">ক্লাস</label><select id="' + px + '-c" data-sel="c" data-px="' + px + '">' + selOpts(D.classes.slice().sort(byOrder), st.c, '— বরাদ্দ নেই —') + '</select></div>' +
      '<div class="field"><label for="' + px + '-s">বিষয়</label><select id="' + px + '-s" data-sel="s" data-px="' + px + '"' + (st.c ? '' : ' disabled') + '>' + selOpts(subs, st.s, '— সব বিষয় —') + '</select></div>' +
      '<div class="field"><label for="' + px + '-ch">অধ্যায়</label><select id="' + px + '-ch" data-sel="ch" data-px="' + px + '"' + (st.s ? '' : ' disabled') + '>' + selOpts(chs, st.ch, '— সব অধ্যায় —') + '</select></div>';
  }
  function selBlock(px) { return '<div class="sel-grid" id="sel-' + px + '">' + selectsInner(px) + '</div>'; }
  function selAssign(px) { var st = S.sel[px] || {}; return { classId: st.c || '', subjectId: st.s || '', chapterId: st.ch || '' }; }

  function admPdfRows() {
    var q = nrm(S.p.q), list = pdfSorted(D.pdfs.filter(function (f) { return !q || nrm(f.name).indexOf(q) >= 0; }));
    if (!list.length) return empty('pdf', D.pdfs.length ? 'এই নামে কোনো PDF নেই' : 'এখনো কোনো PDF আপলোড করা হয়নি', D.pdfs.length ? 'অন্য শব্দ দিয়ে খোঁজো।' : 'উপরের বাটনে চেপে PDF বেছে নাও।');
    return '<div class="card pad0 adm-list">' + list.map(function (f) {
      if (isEd('Pdf', f.id)) {
        return '<div class="adm-row" style="display:block"><form class="form" data-f="savePdf" data-id="' + esc(f.id) + '"><div class="field"><label for="pdf-name">ফাইলের নাম</label><input id="pdf-name" name="name" type="text" value="' + esc(f.name) + '" required></div>' +
          '<div class="muted small">কোথায় রাখবে</div>' + selBlock('edit') + '<div class="row"><button class="btn grow" type="submit">সংরক্ষণ করো</button><button class="btn ghost grow" type="button" data-a="admEditNo">বাতিল</button></div></form></div>';
      }
      return '<div class="adm-row"><span class="si g5">' + ic('pdf') + '</span><div class="adm-t"><b>' + esc(f.name) + '</b><span class="muted small">' + esc(pdfLabel(f)) + '</span><span class="muted small">' + fmtBytes(f.size) + ' · ' + fmtDay(f.added) + '</span></div>' +
        mini('পড়ো', 'data-a="pdfOpen" data-id="' + esc(f.id) + '"') + mini('ডাউনলোড', 'data-a="pdfDl" data-id="' + esc(f.id) + '"') + mini('নাম/বরাদ্দ', 'data-a="admPdfEdit" data-id="' + esc(f.id) + '"') +
        '<label class="mini">ফাইল বদলাও<input class="vh" type="file" accept="application/pdf,.pdf" data-ch="pdfReplace" data-id="' + esc(f.id) + '"></label>' + mini('মুছো', 'data-a="admDel" data-k="pdf" data-id="' + esc(f.id) + '"', 'dng') + '</div>' +
        (isDel('pdf', f.id) ? delBox(f.name, 'ফাইলটি এই ডিভাইস থেকে মুছে যাবে।') : '');
    }).join('') + '</div>';
  }

  V.adminPdfs = function () {
    if (!S.admin) return V.admin();
    var rep = (S.p.report || []).map(function (r) {
      return '<div class="rep-row"><span class="tag ' + (r.ok ? 'tag-ok' : 'tag-bad') + '">' + (r.ok ? 'যোগ হয়েছে' : 'নেওয়া হয়নি') + '</span><span class="grow">' + esc(r.name) + (r.ok ? '' : '<br><span class="small">' + esc(r.error) + '</span>') + '</span></div>';
    }).join('');
    var html = '<div class="notice" id="adm-msg" hidden></div>' +
      '<section class="card form"><h2 style="font-size:1.1rem">PDF আপলোড</h2><div class="muted small">আগে বেছে নাও PDF কোথায় থাকবে (না বাছলে “বরাদ্দ নেই” থাকবে, পরে ঠিক করা যাবে)। একসঙ্গে একাধিক PDF নেওয়া যায়, প্রতিটি সর্বোচ্চ ৬০ MB। একই ফাইল দ্বিতীয়বার নেওয়া হয় না।</div>' + selBlock('up') +
      '<label class="btn block' + (S.p.busy ? ' busy' : '') + '" for="pdf-files">' + (S.p.busy ? 'আপলোড হচ্ছে… একটু অপেক্ষা করো' : '+ PDF বেছে নাও (একাধিক হলে ঠিক আছে)') + '</label><input class="vh" id="pdf-files" type="file" accept="application/pdf,.pdf" multiple data-ch="pdfFiles"' + (S.p.busy ? ' disabled' : '') + '>' +
      (rep ? '<div class="rep" role="status">' + rep + '</div>' : '') + '</section>' +
      '<section><div class="sec-h"><h2>সব PDF</h2><small>' + bn(D.pdfs.length) + 'টি</small></div><div class="search card-search" style="margin-top:10px" role="search"><span class="muted">' + ic('search') + '</span><input id="adm-pdf-q" type="search" data-live="admPdfQ" placeholder="PDF-এর নাম খোঁজো…" aria-label="PDF সার্চ" value="' + esc(S.p.q || '') + '"></div>' +
      '<div id="adm-pdf-list" style="margin-top:10px">' + admPdfRows() + '</div></section>';
    return { title: 'PDF ম্যানেজার', sub: bn(D.pdfs.length) + 'টি PDF', back: true, html: html };
  };

  function readBuffer(file) {
    if (file.arrayBuffer) return file.arrayBuffer();
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(fr.result); };
      fr.onerror = function () { rej(fr.error); };
      fr.readAsArrayBuffer(file);
    });
  }
  async function adminPdfUpload(files) {
    if (!S.admin || !files.length || S.p.busy) return;
    var asg = selAssign('up'), report = [];
    S.p.busy = true; S.p.report = null; render(true);
    for (var i = 0; i < files.length; i++) {
      var f = files[i], r;
      try { r = await W.db.pdfs.add({ name: f.name, buffer: await readBuffer(f) }, asg); }
      catch (err) { r = { ok: false, error: 'ফাইলটি পড়া যায়নি বা সংরক্ষণ করা যায়নি।' }; }
      report.push({ name: f.name, ok: r.ok, error: r.error });
    }
    await refresh();
    S.p.busy = false; S.p.report = report;
    var okN = report.filter(function (x) { return x.ok; }).length;
    toast(bn(okN) + 'টি PDF যোগ হয়েছে' + (okN < report.length ? ', ' + bn(report.length - okN) + 'টি নেওয়া হয়নি' : ''));
    render(true);
  }
  async function adminPdfReplace(id, file) {
    if (!S.admin || !file) return;
    var r;
    try { r = await W.db.pdfs.replace(id, await readBuffer(file)); } catch (err) { r = { ok: false, error: 'ফাইলটি পড়া যায়নি।' }; }
    if (!r.ok) { admMsg(r.error); return; }
    await refresh(); toast('ফাইল বদলানো হয়েছে'); render(true);
  }

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.dataset) return;
    if (t.dataset.ch === 'askSel') { akChange(t); return; }
    if (t.dataset.sel) {
      var px = t.dataset.px, k = t.dataset.sel, st = S.sel[px] || (S.sel[px] = { c: '', s: '', ch: '' });
      st[k] = t.value;
      if (k === 'c') { st.s = ''; st.ch = ''; } else if (k === 's') st.ch = '';
      var box = $('sel-' + px);
      if (box) box.innerHTML = selectsInner(px);
    } else if (t.dataset.ch === 'pdfFiles') {
      var list = Array.prototype.slice.call(t.files || []);
      try { t.value = ''; } catch (err) { /* ignore */ }
      adminPdfUpload(list);
    } else if (t.dataset.ch === 'bkFile') {
      var bkf = (t.files || [])[0];
      try { t.value = ''; } catch (err) { /* ignore */ }
      bkLoadFile(bkf);
    } else if (t.dataset.ch === 'brandImg') {
      var bf = (t.files || [])[0], bk = t.dataset.k;
      try { t.value = ''; } catch (err) { /* ignore */ }
      if (S.admin && bf) saveBrandImage(bk, bf);
    } else if (t.dataset.ch === 'jsonFiles') {
      var jl = Array.prototype.slice.call(t.files || []);
      try { t.value = ''; } catch (err) { /* ignore */ }
      adminJsonFiles(jl);
    } else if (t.dataset.ch === 'packFiles') {
      var pl = Array.prototype.slice.call(t.files || []);
      try { t.value = ''; } catch (err) { /* ignore */ }
      if (S.admin) packFiles(pl);
    } else if (t.dataset.ch === 'pdfReplace') {
      var one = (t.files || [])[0], rid = t.dataset.id;
      try { t.value = ''; } catch (err) { /* ignore */ }
      adminPdfReplace(rid, one);
    }
  });

  /* ---------- অ্যাডমিন: JSON ইমপোর্ট ও এক্সপোর্ট (ধাপ ৮) ---------- */
  var SAMPLE_JSON = '{\n  "class": 8,\n  "subject": "বিজ্ঞান",\n  "chapter": "অধ্যায়ের নাম",\n  "title": "অধ্যায়ের শিরোনাম (ঐচ্ছিক)",\n  "notes": [ { "heading": "শিরোনাম", "content": "নোটের লেখা" } ],\n  "mcq": [ { "question": "প্রশ্ন?", "options": ["ক", "খ", "গ", "ঘ"], "answer": "খ", "explanation": "ব্যাখ্যা (ঐচ্ছিক)" } ],\n  "saq": [ { "question": "প্রশ্ন", "answer": "উত্তর" } ],\n  "activities": [ { "question": "প্রশ্ন", "answer": "উত্তর" } ]\n}';
  var COUNT_LBL = [['notes', 'নোট'], ['mcqs', 'MCQ'], ['saqs', 'SAQ'], ['activities', 'Activity']];
  function pvLabel(pv) { return 'ক্লাস ' + bn(pv.classNum) + ' › ' + pv.subject + ' › ' + pv.chapter; }

  function impItemHtml(it, fi, ii) {
    var pv = it.pv;
    if (!pv.ok) {
      var shown = pv.errors.slice(0, 6).map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('');
      return '<div class="imp-it bad"><div class="row"><span class="tag tag-bad">ভুল আছে</span><b class="grow">অধ্যায় ' + bn(ii + 1) + '</b></div><ul class="imp-err">' + shown + '</ul>' +
        (pv.errors.length > 6 ? '<div class="muted small">আরও ' + bn(pv.errors.length - 6) + 'টি ভুল আছে।</div>' : '') + '<div class="muted small">এটি ইমপোর্ট হবে না।</div></div>';
    }
    var tags = (pv.newSubject ? '<span class="tag tag-sample">নতুন বিষয়</span>' : '') + (pv.newChapter ? '<span class="tag tag-sample">নতুন অধ্যায়</span>' : '<span class="tag tag-soon">আগের অধ্যায়ে যোগ হবে</span>');
    var cnt = COUNT_LBL.map(function (c) {
      var x = pv.counts[c[0]]; if (!x.total) return '';
      return '<div class="small">' + c[1] + ': <b>' + bn(x.add) + '</b> নতুন' + (x.dup ? ', <span class="muted">' + bn(x.dup) + 'টি আগে থেকে আছে (বাদ যাবে)</span>' : '') + '</div>';
    }).join('');
    var warn = pv.warnings.map(function (w) { return '<div class="small warn-t">⚠ ' + esc(w) + '</div>'; }).join('');
    return '<div class="imp-it' + (it.on ? '' : ' off') + '"><div class="row"><button class="mini' + (it.on ? ' pri' : '') + '" data-a="admImpTog" data-f="' + fi + '" data-i="' + ii + '" aria-pressed="' + (it.on ? 'true' : 'false') + '">' + (it.on ? '✓ নেওয়া হবে' : 'বাদ') + '</button><b class="grow">' + esc(pvLabel(pv)) + '</b></div><div class="row" style="flex-wrap:wrap;gap:6px">' + tags + '</div>' + cnt + warn + '</div>';
  }
  function impPreviewHtml() {
    var im = S.p.imp; if (!im) return '';
    var total = 0, valid = 0, on = 0;
    var cards = im.files.map(function (f, fi) {
      if (f.error) return '<div class="card imp-file"><div class="row"><span class="tag tag-bad">পড়া যায়নি</span><b class="grow">' + esc(f.name) + '</b></div><div class="small">' + esc(f.error) + '</div></div>';
      f.items.forEach(function (it) { total++; if (it.pv.ok) valid++; if (it.on) on++; });
      return '<div class="card imp-file"><div class="row"><span class="si g5">' + ic('pen') + '</span><span class="grow"><b>' + esc(f.name) + '</b><br><span class="muted small">' + fmtBytes(f.size) + ' · ' + bn(f.items.length) + 'টি অধ্যায়</span></span></div>' + f.items.map(function (it, ii) { return impItemHtml(it, fi, ii); }).join('') + '</div>';
    }).join('');
    return '<section><div class="sec-h"><h2>প্রিভিউ</h2><small>' + bn(valid) + '/' + bn(total) + 'টি ঠিক আছে</small></div><div class="muted small" style="margin:6px 0">এখনো কিছুই সংরক্ষণ হয়নি। দেখে নিয়ে নিচের বাটনে চাপো।</div>' + cards +
      '<div class="row" style="gap:10px;margin-top:10px"><button class="btn grow' + (S.p.busy ? ' busy' : '') + '" data-a="admImpGo"' + (on && !S.p.busy ? '' : ' disabled') + '>' + (S.p.busy ? 'ইমপোর্ট হচ্ছে…' : 'ইমপোর্ট করো (' + bn(on) + 'টি অধ্যায়)') + '</button><button class="mini" data-a="admImpNo">বাতিল</button></div></section>';
  }
  function impReportHtml() {
    var r = S.p.impReport; if (!r) return '';
    var okN = r.filter(function (x) { return x.ok; }).length, add = 0, skip = 0;
    r.forEach(function (x) { if (x.ok) COUNT_LBL.forEach(function (c) { add += x.counts[c[0]].added; skip += x.counts[c[0]].skipped; }); });
    return '<section class="card form" role="status"><h2 style="font-size:1.05rem">ইমপোর্ট রিপোর্ট</h2><div class="small"><b>' + bn(okN) + '</b>টি অধ্যায় সফল, <b>' + bn(r.length - okN) + '</b>টি ব্যর্থ। মোট নতুন যোগ: <b>' + bn(add) + '</b>, আগে থেকে ছিল বলে বাদ: <b>' + bn(skip) + '</b>।</div><div class="rep">' +
      r.map(function (x) {
        return '<div class="rep-row"><span class="tag ' + (x.ok ? 'tag-ok' : 'tag-bad') + '">' + (x.ok ? 'সফল' : 'ব্যর্থ') + '</span><span class="grow">' + esc(x.label) + '<br><span class="small muted">' + (x.ok ? COUNT_LBL.map(function (c) { var n = x.counts[c[0]]; return n.added || n.skipped ? c[1] + ' +' + bn(n.added) + (n.skipped ? ' (বাদ ' + bn(n.skipped) + ')' : '') : ''; }).filter(Boolean).join(' · ') : esc(x.error)) + '</span></span></div>';
      }).join('') + '</div></section>';
  }

  V.adminImport = function () {
    if (!S.admin) return V.admin();
    var html = '<div class="notice" id="adm-msg" hidden></div>' +
      '<section class="card form"><h2 style="font-size:1.1rem">JSON ফাইল ইমপোর্ট</h2><div class="muted small">একসঙ্গে একাধিক .json ফাইল নেওয়া যায়। ক্লাস, বিষয় ও অধ্যায় ফাইলের ভেতর থেকেই চেনা হয়; না থাকলে নতুন তৈরি হয়। আগে থেকে থাকা একই নোট/প্রশ্ন দ্বিতীয়বার যোগ হয় না। ইমপোর্টের আগে প্রিভিউ দেখানো হয়।</div>' +
      '<label class="btn block' + (S.p.busy ? ' busy' : '') + '" for="json-files">+ JSON ফাইল বেছে নাও (একাধিক হলে ঠিক আছে)</label><input class="vh" id="json-files" type="file" accept=".json,application/json,text/plain" multiple data-ch="jsonFiles"' + (S.p.busy ? ' disabled' : '') + '>' +
      '<details class="qa"><summary>JSON ফরম্যাট কেমন হবে? (নমুনা)</summary><pre class="code">' + esc(SAMPLE_JSON) + '</pre><div class="muted small">MCQ-তে ঠিক ৪টি option লাগে এবং "answer" হুবহু একটি option-এর সমান হতে হবে। এক ফাইলে অনেক অধ্যায় দিতে চাইলে অবজেক্টের তালিকা [ { … }, { … } ] ব্যবহার করো।</div></details></section>' +
      impReportHtml() + impPreviewHtml() +
      '<section class="card form"><h2 style="font-size:1.1rem">অধ্যায় এক্সপোর্ট (JSON)</h2><div class="muted small">একটি অধ্যায়ের নোট, MCQ, SAQ ও Activity একই ফরম্যাটে বের করে নাও — পরে অন্য ডিভাইসে ইমপোর্ট করা যাবে।</div>' + selBlock('ex') +
      '<div class="row" style="gap:10px;flex-wrap:wrap"><button class="mini pri" data-a="admExpDl">ডাউনলোড</button><button class="mini" data-a="admExpShow">JSON দেখাও / কপি</button></div>' +
      (S.p.expText ? '<textarea id="exp-text" class="code-ta" readonly rows="10" aria-label="এক্সপোর্ট করা JSON">' + esc(S.p.expText) + '</textarea><button class="mini" data-a="admExpCopy">কপি করো</button>' : '') + '</section>';
    return { title: 'JSON ইমপোর্ট', sub: 'ফাইল থেকে কনটেন্ট যোগ', back: true, html: html };
  };

  async function readText(file) {
    var buf = await readBuffer(file);
    return new TextDecoder('utf-8').decode(buf);
  }
  async function adminJsonFiles(files) {
    if (!S.admin || !files.length || S.p.busy) return;
    S.p.busy = true; S.p.imp = null; S.p.impReport = null; render(true);
    var out = [];
    for (var i = 0; i < files.length; i++) {
      var f = files[i], rec = { name: f.name || ('ফাইল ' + (i + 1)), size: f.size || 0, items: [] };
      try {
        if (f.size > 5 * 1024 * 1024) throw new Error('big');
        var pr = W.db.parseJson(await readText(f));
        if (!pr.ok) rec.error = pr.error;
        else {
          for (var k = 0; k < pr.items.length; k++) {
            var pv = await W.db.preview(pr.items[k]);
            rec.items.push({ j: pr.items[k], pv: pv, on: !!(pv.ok && pv.adds > 0) });
          }
        }
      } catch (err) { rec.error = err && err.message === 'big' ? 'ফাইল খুব বড় (সর্বোচ্চ ৫ MB)।' : 'ফাইলটি পড়া যায়নি।'; }
      out.push(rec);
    }
    S.p.busy = false; S.p.imp = { files: out }; render(true);
  }
  async function runImport() {
    var im = S.p.imp; if (!im || S.p.busy) return;
    var jobs = [];
    im.files.forEach(function (f) { (f.items || []).forEach(function (it) { if (it.on && it.pv.ok) jobs.push({ file: f.name, it: it }); }); });
    if (!jobs.length) { admMsg('ইমপোর্ট করার মতো কিছু বাছা নেই।'); return; }
    S.p.busy = true; render(true);
    var report = [];
    for (var i = 0; i < jobs.length; i++) {
      var pv = jobs[i].it.pv, label = pvLabel(pv) + ' (' + jobs[i].file + ')';
      try {
        var r = await W.db.importContent(jobs[i].it.j);
        report.push(r.ok ? { ok: true, label: label, counts: r.counts } : { ok: false, label: label, error: (r.errors || ['অজানা ভুল']).join(' ') });
      } catch (err) { report.push({ ok: false, label: label, error: 'সংরক্ষণ করা যায়নি। ডিভাইসে জায়গা কম থাকতে পারে।' }); }
    }
    await refresh();
    S.p.busy = false; S.p.imp = null; S.p.impReport = report;
    if (S.view === 'adminPaste' && report.some(function (x) { return x.ok; })) { S.p.pasteText = ''; ls.set('pasteDraft', ''); }
    render(true); toast('ইমপোর্ট শেষ');
  }
  function saveText(text, name) {
    var url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }
  async function exportSel() {
    var st = S.sel.ex || {};
    if (!st.ch) { admMsg('আগে ক্লাস, বিষয় ও অধ্যায় বেছে নাও।'); return null; }
    var j = await W.db.exportChapter(st.ch);
    if (!j) { admMsg('অধ্যায়টি পাওয়া যায়নি।'); return null; }
    return j;
  }
  async function impAction(a, d) {
    if (a === 'admImpTog') {
      var f = S.p.imp && S.p.imp.files[+d.f], it = f && f.items[+d.i];
      if (it && it.pv.ok) { it.on = !it.on; render(true); }
    } else if (a === 'admImpGo') await runImport();
    else if (a === 'admImpNo') { S.p.imp = null; render(true); }
    else if (a === 'admExpShow') {
      var j = await exportSel(); if (!j) return;
      S.p.expText = JSON.stringify(j, null, 2); render(true);
    } else if (a === 'admExpDl') {
      var j2 = await exportSel(); if (!j2) return;
      saveText(JSON.stringify(j2, null, 2), String(j2.chapter).replace(/[\\/:*?"<>|\s]+/g, '_') + '.json');
      toast('ডাউনলোড শুরু হয়েছে। (প্রিভিউ পেজে আটকে গেলে “JSON দেখাও / কপি” ব্যবহার করো।)');
    } else if (a === 'admExpCopy') {
      var ta = $('exp-text');
      try { await navigator.clipboard.writeText(S.p.expText || ''); toast('কপি হয়েছে'); }
      catch (err) { if (ta && ta.select) ta.select(); toast('কপি করা গেল না — লেখাটি বেছে হাতে কপি করো'); }
    }
  }


  /* ---------- অ্যাডমিন: JSON পেস্ট এডিটর (ধাপ ৯) ---------- */
  V.adminPaste = function () {
    if (!S.admin) return V.admin();
    if (S.p.pasteText === undefined) S.p.pasteText = String(ls.get('pasteDraft', '') || '');
    var len = S.p.pasteText.length;
    var html = '<div class="notice" id="adm-msg" hidden></div>' +
      '<section class="card form"><h2 style="font-size:1.1rem">JSON পেস্ট করো</h2><div class="muted small">নিচের বাক্সে JSON লেখা বা পেস্ট করো (ফাইল লাগবে না)। “যাচাই ও প্রিভিউ” চাপলে আগে দেখানো হবে কী কী যোগ হবে — তারপর তুমি ইমপোর্ট করবে। যা লিখছ সেটা ড্রাফট হিসেবে এই ডিভাইসে সংরক্ষিত থাকে।</div>' +
      '<textarea id="paste-ta" class="code-ta" rows="14" spellcheck="false" autocapitalize="off" autocomplete="off" data-live="paste" aria-label="JSON লেখার জায়গা" placeholder=\'{ "class": 8, "subject": "…", "chapter": "…", "notes": [ … ] }\'>' + esc(S.p.pasteText) + '</textarea>' +
      '<div class="muted small" id="paste-len">' + bn(len) + ' অক্ষর' + (len > 4 * 1024 * 1024 ? ' — বড় হয়ে যাচ্ছে (সর্বোচ্চ ৫ MB)' : '') + '</div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn grow' + (S.p.busy ? ' busy' : '') + '" data-a="admPasteCheck"' + (S.p.busy ? ' disabled' : '') + '>যাচাই ও প্রিভিউ</button></div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="mini" data-a="admPasteFmt">সুন্দর করে সাজাও</button><button class="mini" data-a="admPasteSample">নমুনা বসাও</button><button class="mini dng" data-a="admPasteClear">সব মুছে দাও</button></div></section>' +
      impReportHtml() + impPreviewHtml();
    return { title: 'JSON পেস্ট এডিটর', sub: 'সরাসরি পেস্ট করে ইমপোর্ট', back: true, html: html };
  };
  function pasteText() {
    var ta = $('paste-ta');
    if (ta && typeof ta.value === 'string' && ta.value.length) S.p.pasteText = ta.value;
    return S.p.pasteText || '';
  }
  async function pasteAction(a) {
    if (a === 'admPasteSample') { S.p.pasteText = SAMPLE_JSON; ls.set('pasteDraft', SAMPLE_JSON); S.p.imp = null; render(true); }
    else if (a === 'admPasteClear') { S.p.pasteText = ''; ls.set('pasteDraft', ''); S.p.imp = null; S.p.impReport = null; render(true); }
    else if (a === 'admPasteFmt') {
      var t = pasteText(), pr = W.db.parseJson(t);
      if (!pr.ok) { admMsg(pr.error); return; }
      var obj; try { obj = JSON.parse(t.replace(/^﻿/, '')); } catch (err) { admMsg('JSON পড়া যায়নি।'); return; }
      S.p.pasteText = JSON.stringify(obj, null, 2); ls.set('pasteDraft', S.p.pasteText); render(true); toast('সাজানো হয়েছে');
    } else if (a === 'admPasteCheck') {
      if (S.p.busy) return;
      var txt = pasteText(), rec = { name: 'পেস্ট করা JSON', size: txt.length, items: [] };
      S.p.impReport = null;
      var pr2 = W.db.parseJson(txt);
      if (!pr2.ok) rec.error = pr2.error;
      else for (var k = 0; k < pr2.items.length; k++) {
        var pv = await W.db.preview(pr2.items[k]);
        rec.items.push({ j: pr2.items[k], pv: pv, on: !!(pv.ok && pv.adds > 0) });
      }
      S.p.imp = { files: [rec] }; render(true);
    }
  }
  /* ---------- ব্র্যান্ডিং ও কাস্টমাইজ (ধাপ ১০) ----------
     ছোট সেটিংস (নাম, রং, কার্ড ডিজাইন) LocalStorage 'brand'-এ; ছবি IndexedDB 'images'-এ (ছোট করে সংরক্ষিত)। */
  var BRAND_DEF = { name: 'WBBSE Smart Study', tagline: 'ক্লাস ৫ থেকে ১০ — নোট, MCQ, SAQ ও PDF এক জায়গায়', primary: '', card: 'round', layout: 'grid', shadow: true };
  var PRESETS = [
    ['teal', 'সবুজ-নীল (ডিফল্ট)', ''], ['blue', 'নীল', '#1D4ED8'], ['purple', 'বেগুনি', '#7E22CE'], ['green', 'সবুজ', '#15803D'],
    ['orange', 'কমলা', '#C2410C'], ['rose', 'গোলাপি', '#BE123C'], ['slate', 'ধূসর-নীল', '#334155']
  ];
  var RADII = { round: '20px', soft: '28px', sharp: '8px' };
  function isHex(x) { return typeof x === 'string' && /^#[0-9a-fA-F]{6}$/.test(x); }
  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function rgbHex(a) { return '#' + a.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join('').toUpperCase(); }
  function mix(h, o, t) { var a = hexRgb(h), b = hexRgb(o); return rgbHex(a.map(function (v, i) { return v + (b[i] - v) * t; })); }
  function lum(h) {
    var c = hexRgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function ink(h) { return lum(h) > 0.4 ? '#04201D' : '#FFFFFF'; }
  function brandCfg() {
    var c = ls.get('brand', {}) || {}, o = {};
    Object.keys(BRAND_DEF).forEach(function (k) { o[k] = BRAND_DEF[k]; });
    if (typeof c.name === 'string' && c.name.trim()) o.name = c.name.trim().slice(0, 40);
    if (typeof c.tagline === 'string') o.tagline = c.tagline.trim().slice(0, 90);
    if (isHex(c.primary)) o.primary = c.primary.toUpperCase();
    if (RADII[c.card]) o.card = c.card;
    if (c.layout === 'list') o.layout = 'list';
    if (c.shadow === false) o.shadow = false;
    return o;
  }
  function brandCss(b) {
    var css = '';
    if (b.primary) {
      var p = b.primary, dk = mix(p, '#FFFFFF', 0.45);
      css += ':root{--primary:' + p + ';--primary-ink:' + ink(p) + ';--hero-a:' + p + ';--hero-b:' + mix(p, '#000000', 0.5) + '}';
      var dark = '--primary:' + dk + ';--primary-ink:' + ink(dk) + ';--hero-a:' + mix(p, '#000000', 0.15) + ';--hero-b:' + mix(p, '#000000', 0.6);
      css += '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){' + dark + '}}:root[data-theme="dark"]{' + dark + '}';
    }
    if (b.card !== 'round') css += ':root{--radius:' + RADII[b.card] + '}';
    if (!b.shadow) css += ':root{--shadow:none}';
    return css;
  }
  function imgUrl(id) { var r = D.images.filter(function (x) { return x.id === id; })[0]; return r && r.data ? r.data : ''; }
  function applyBrand() {
    var b = brandCfg(), st = $('brand-css');
    if (st) st.textContent = brandCss(b);
    var nm = $('splash-name'); if (nm) nm.textContent = b.name;
    var sl = $('splash-logo'); if (sl) sl.innerHTML = logo(96);
    try { document.title = b.name; } catch (e) { /* ignore */ }
  }
  /* ছবি ছোট করে (ক্যানভাস) ডেটা-URL বানানো — SVG সরাসরি, অন্যগুলো পুনরায় আঁকা */
  var IMG_LIMITS = { logo: [256, 'image/png'], banner: [1000, 'image/jpeg'], cls: [640, 'image/jpeg'], sub: [320, 'image/jpeg'] };
  function readDataUrl(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(fr.result); };
      fr.onerror = function () { rej(fr.error); };
      fr.readAsDataURL(file);
    });
  }
  function loadImage(url) {
    return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('img')); }; im.src = url; });
  }
  async function fitImage(file, kind) {
    var lim = IMG_LIMITS[kind.split(':')[0]] || IMG_LIMITS.sub;
    if (!file || !/^image\/(png|jpe?g|webp|gif|svg\+xml)$/i.test(file.type || '')) return { ok: false, error: 'এটি ছবির ফাইল নয়। PNG, JPG বা WEBP ছবি দাও।' };
    if (file.size > 12 * 1024 * 1024) return { ok: false, error: 'ছবি খুব বড় (সর্বোচ্চ ১২ MB)।' };
    var url;
    try { url = await readDataUrl(file); } catch (e) { return { ok: false, error: 'ছবিটি পড়া যায়নি।' }; }
    if (/svg/i.test(file.type)) return file.size > 300 * 1024 ? { ok: false, error: 'SVG ছবি বড় (সর্বোচ্চ ৩০০ KB)।' } : { ok: true, data: url, w: 0, h: 0 };
    try {
      var im = await loadImage(url), sc = Math.min(1, lim[0] / Math.max(im.naturalWidth || im.width, 1));
      var w = Math.max(1, Math.round((im.naturalWidth || im.width) * sc)), h = Math.max(1, Math.round((im.naturalHeight || im.height) * sc));
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var cx = cv.getContext('2d');
      if (lim[1] === 'image/jpeg') { cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); }
      cx.drawImage(im, 0, 0, w, h);
      return { ok: true, data: cv.toDataURL(lim[1], 0.82), w: w, h: h };
    } catch (e) { return { ok: false, error: 'ছবিটি খোলা যায়নি। অন্য ছবি চেষ্টা করো।' }; }
  }
  async function saveBrandImage(kind, file) {
    var r = await fitImage(file, kind);
    if (!r.ok) { admMsg(r.error); return; }
    try { await W.db.put('images', { id: kind, kind: kind.split(':')[0], data: r.data, w: r.w, h: r.h, size: r.data.length, updated: Date.now() }); }
    catch (e) { admMsg('সংরক্ষণ করা যায়নি। ডিভাইসে জায়গা কম থাকতে পারে।'); return; }
    await refresh(); applyBrand(); toast('ছবি সংরক্ষিত হয়েছে'); render(true);
  }
  function imgRow(kind, title, hint) {
    var u = imgUrl(kind);
    return '<div class="adm-row"><span class="thumb">' + (u ? '<img src="' + esc(u) + '" alt="">' : '<span class="muted small">নেই</span>') + '</span><div class="adm-t"><b>' + esc(title) + '</b><span class="muted small">' + esc(hint || '') + '</span></div>' +
      '<label class="mini">' + (u ? 'বদলাও' : 'ছবি দাও') + '<input class="vh" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" data-ch="brandImg" data-k="' + esc(kind) + '"></label>' +
      (u ? mini('সরাও', 'data-a="admBrandImgDel" data-k="' + esc(kind) + '"', 'dng') : '') + '</div>';
  }

  V.adminTheme = function () {
    if (!S.admin) return V.admin();
    var b = brandCfg(), cur = b.primary;
    var sw = PRESETS.map(function (p) {
      var c = p[2] || '#0F766E';
      return '<button class="swatch" data-a="admBrandColor" data-c="' + p[2] + '" aria-pressed="' + (cur === p[2].toUpperCase()) + '" aria-label="' + esc(p[1]) + '"><i style="background:' + c + '"></i><span>' + esc(p[1]) + '</span></button>';
    }).join('');
    var seg = function (act, key, val, label) { return '<button data-a="' + act + '" data-v="' + val + '" aria-pressed="' + (b[key] === val) + '">' + label + '</button>'; };
    var cid = S.p.imgCls || (D.classes.slice().sort(byOrder)[0] || {}).id;
    var chips = D.classes.slice().sort(byOrder).map(function (c) { return '<button class="chip' + (c.id === cid ? ' on' : '') + '" data-a="admBrandCls" data-id="' + c.id + '" aria-pressed="' + (c.id === cid) + '">' + esc(c.name) + '</button>'; }).join('');
    var subs = cid ? subjOf(cid) : [];
    var html = '<div class="notice" id="adm-msg" hidden></div>' +
      '<section class="hero" style="gap:6px"' + (imgUrl('banner') ? ' data-banner="1"' : '') + '>' + heroBg() + '<div class="hero-row">' + logo(48) + '<div><h1 style="font-size:1.2rem">' + esc(b.name) + '</h1><p>এটি হোম স্ক্রিনের নমুনা — বদলালে সঙ্গে সঙ্গে দেখা যাবে।</p></div></div></section>' +
      '<form class="card form" data-f="brandText"><h2 style="font-size:1.1rem">অ্যাপের নাম ও লেখা</h2>' +
      '<div class="field"><label for="bn-name">অ্যাপের নাম (সর্বোচ্চ ৪০ অক্ষর)</label><input id="bn-name" name="name" type="text" maxlength="40" value="' + esc(b.name) + '" required></div>' +
      '<div class="field"><label for="bn-tag">হোম স্ক্রিনের ছোট লেখা (সর্বোচ্চ ৯০ অক্ষর)</label><input id="bn-tag" name="tagline" type="text" maxlength="90" value="' + esc(b.tagline) + '"></div>' +
      '<div class="muted small">“মালিক: Prithwish Bhusan Mahato (96)” লেখাটি সবসময় থাকে।</div><button class="btn block" type="submit">সংরক্ষণ করো</button></form>' +
      '<section class="card form"><h2 style="font-size:1.1rem">অ্যাপের রং</h2><div class="swatches">' + sw + '</div>' +
      '<div class="field"><label for="bn-col">নিজের পছন্দের রং</label><div class="row" style="gap:10px"><input id="bn-col" type="color" value="' + (cur || '#0F766E') + '" aria-label="রং বাছো"><button class="mini pri" data-a="admBrandCustom">এই রং ব্যবহার করো</button></div><div class="muted small">খুব হালকা রং নেওয়া হয় না, কারণ লেখা পড়া কঠিন হয়ে যায়। ডার্ক থিমের জন্য রং আপনা-আপনি মানিয়ে নেওয়া হয়।</div></div></section>' +
      '<section class="card form"><h2 style="font-size:1.1rem">কার্ড ও লেআউট</h2>' +
      '<div class="field"><label>কার্ডের কোণ</label><div class="seg">' + seg('admBrandCard', 'card', 'round', 'গোল') + seg('admBrandCard', 'card', 'soft', 'বেশি গোল') + seg('admBrandCard', 'card', 'sharp', 'চৌকো') + '</div></div>' +
      '<div class="field"><label>ক্লাস কার্ডের সাজ</label><div class="seg">' + seg('admBrandLayout', 'layout', 'grid', 'গ্রিড') + seg('admBrandLayout', 'layout', 'list', 'তালিকা') + '</div></div>' +
      '<button class="sw" role="switch" aria-checked="' + b.shadow + '" data-a="admBrandShadow"><span>কার্ডের ছায়া</span><i></i></button></section>' +
      '<section class="card form"><h2 style="font-size:1.1rem">লোগো ও ব্যানার</h2><div class="muted small">ছবি এই ডিভাইসেই সংরক্ষিত হয়, আপনা-আপনি ছোট করে নেওয়া হয়। ব্যানার দিলে হোম স্ক্রিনের উপরে পটভূমি হিসেবে বসে। নিজের তৈরি বা ব্যবহারের অনুমতি আছে এমন ছবিই দাও।</div>' +
      imgRow('logo', 'লোগো', 'চৌকো ছবি ভালো (PNG/SVG)') + imgRow('banner', 'হোম ব্যানার', 'চওড়া ছবি ভালো (JPG/PNG)') + '</section>' +
      '<section class="card form"><h2 style="font-size:1.1rem">ক্লাস ও বিষয়ের ছবি</h2><div class="muted small">ছবি না দিলে আগের রঙিন কার্ডই থাকবে।</div>' +
      D.classes.slice().sort(byOrder).map(function (c) { return imgRow('cls:' + c.id, c.name, 'ক্লাস কার্ডের পটভূমি'); }).join('') +
      '<div class="muted small" style="margin-top:6px">বিষয়ের ছবি — ক্লাস বাছো:</div><div class="chips">' + chips + '</div>' +
      (subs.length ? subs.map(function (s) { return imgRow('sub:' + s.id, s.name, 'বিষয় কার্ডের ছোট ছবি'); }).join('') : '<div class="muted small">এই ক্লাসে এখনো বিষয় নেই।</div>') + '</section>' +
      '<section class="card form"><h2 style="font-size:1.1rem">সব ডিফল্টে ফেরাও</h2><div class="muted small">নাম, রং, কার্ড ডিজাইন এবং সব ছবি মুছে প্রথম অবস্থায় ফিরবে। পড়ার কনটেন্টে হাত পড়বে না।</div>' +
      (S.p.rst ? '<div class="delbox" role="alertdialog"><b>নিশ্চিত?</b><div class="small">সব কাস্টমাইজেশন ও ছবি মুছে যাবে।</div><div class="row" style="gap:8px"><button class="mini dng" data-a="admBrandResetYes">হ্যাঁ, ফেরাও</button><button class="mini" data-a="admBrandResetNo">না</button></div></div>' : '<button class="mini dng" data-a="admBrandReset">ডিফল্টে ফেরাও</button>') + '</section>';
    return { title: 'থিম ও ছবি', sub: 'রং, লোগো, ব্যানার', back: true, html: html };
  };
  function heroBg() { var u = imgUrl('banner'); return u ? '<span class="hero-bg" style="background-image:url(\'' + esc(u) + '\')"></span>' : ''; }

  function clsImgCls(c) { return imgUrl('cls:' + c.id) ? ' has-img' : ''; }
  function clsImgStyle(c) { var u = imgUrl('cls:' + c.id); return u ? ' style="background-image:linear-gradient(135deg,rgba(0,0,0,.18),rgba(0,0,0,.62)),url(\'' + esc(u) + '\')"' : ''; }
  function classLayoutCls() { return brandCfg().layout === 'list' ? ' as-list' : ''; }
  function setBrand(patch) { var c = brandCfg(); Object.keys(patch).forEach(function (k) { c[k] = patch[k]; }); ls.set('brand', c); applyBrand(); render(true); }
  async function brandAction(a, d) {
    if (a === 'admBrandColor') { setBrand({ primary: d.c || '' }); toast('রং বদলেছে'); }
    else if (a === 'admBrandCustom') {
      var el = $('bn-col'), v = el && el.value;
      if (!isHex(v)) { admMsg('রংটি বোঝা যায়নি। আবার বাছো।'); return; }
      if (lum(v) > 0.55) { admMsg('রংটি খুব হালকা — সাদা পটভূমিতে লেখা পড়া কঠিন হবে। একটু গাঢ় রং বাছো।'); return; }
      setBrand({ primary: v.toUpperCase() }); toast('রং বদলেছে');
    }
    else if (a === 'admBrandCard') setBrand({ card: d.v });
    else if (a === 'admBrandLayout') setBrand({ layout: d.v });
    else if (a === 'admBrandShadow') setBrand({ shadow: !brandCfg().shadow });
    else if (a === 'admBrandCls') { S.p.imgCls = d.id; render(true); }
    else if (a === 'admBrandImgDel') {
      try { await W.db.del('images', d.k); } catch (e) { admMsg('ছবি সরানো যায়নি।'); return; }
      await refresh(); applyBrand(); toast('ছবি সরানো হয়েছে'); render(true);
    }
    else if (a === 'admBrandReset') { S.p.rst = true; render(true); }
    else if (a === 'admBrandResetNo') { S.p.rst = false; render(true); }
    else if (a === 'admBrandResetYes') {
      ls.set('brand', {});
      try { await W.db.clear('images'); } catch (e) { /* ignore */ }
      S.p.rst = false; await refresh(); applyBrand(); toast('ডিফল্টে ফেরানো হয়েছে'); render(true);
    }
  }
  function brandSubmit(f) {
    var nm = String(f.elements.name.value || '').trim(), tg = String(f.elements.tagline.value || '').trim();
    if (!nm) { admMsg('অ্যাপের নাম খালি রাখা যাবে না।'); return; }
    setBrand({ name: nm.slice(0, 40), tagline: tg.slice(0, 90) }); toast('সংরক্ষিত হয়েছে');
  }

  /* ---------- অফলাইন ও PWA (ধাপ ১১) ---------- */
  var SHELL = ['./', './index.html', './offline.html', './manifest.webmanifest', './css/styles.css', './js/db.js', './js/indexer.js', './js/search.js', './js/packs.js', './js/ai.js', './js/sample-data.js', './js/app.js', './assets/icons/icon.svg', './assets/icons/icon-192.png', './assets/icons/icon-512.png'];
  var CDN_PDF = ['https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'];
  var PW = { online: true, sw: 'unknown', ctl: false, shell: 0, reader: false, persisted: null, installEvt: null, standalone: false, busy: false, checked: false };
  function netNow() { return typeof navigator === 'undefined' || navigator.onLine !== false; }
  function netUi() {
    var el = $('net'); if (!el) return;
    var on = netNow();
    el.hidden = on;
    el.textContent = on ? '' : 'অফলাইনে আছ — ফোনে সংরক্ষিত নোট, MCQ ও PDF পড়া যাবে।';
  }
  async function pwaCheck() {
    PW.online = netNow();
    try { PW.standalone = !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || (typeof navigator !== 'undefined' && navigator.standalone === true); } catch (e) { PW.standalone = false; }
    if (window.__PREVIEW__) PW.sw = 'preview';
    else if (typeof navigator === 'undefined' || !navigator.serviceWorker) PW.sw = 'unsupported';
    else if (!/^https?:$/.test(location.protocol)) PW.sw = 'insecure';
    else {
      try { var r = await navigator.serviceWorker.getRegistration(); PW.sw = r && r.active ? 'ready' : 'none'; PW.ctl = !!navigator.serviceWorker.controller; } catch (e) { PW.sw = 'none'; }
    }
    PW.shell = 0; PW.reader = false;
    if (PW.sw !== 'preview' && typeof caches !== 'undefined') {
      try {
        var hits = await Promise.all(SHELL.map(function (u) { return caches.match(u).then(function (x) { return !!x; }, function () { return false; }); }));
        PW.shell = hits.filter(Boolean).length;
        var rd = await Promise.all(CDN_PDF.map(function (u) { return caches.match(u).then(function (x) { return !!x; }, function () { return false; }); }));
        PW.reader = rd.every(Boolean);
      } catch (e) { /* ignore */ }
    }
    try { PW.persisted = (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persisted) ? await navigator.storage.persisted() : null; } catch (e) { PW.persisted = null; }
    PW.checked = true;
  }
  function pwRow(kind, label, title, detail) {
    return '<div class="pw-row"><span class="tag tag-' + kind + '">' + label + '</span><div class="grow"><b>' + title + '</b><br><span class="muted small">' + detail + '</span></div></div>';
  }
  function pwaCard() {
    var rows = '';
    rows += PW.online ? pwRow('ok', 'অনলাইন', 'ইন্টারনেট', 'এখন ইন্টারনেট আছে।') : pwRow('sample', 'অফলাইন', 'ইন্টারনেট', 'এখন ইন্টারনেট নেই — নিচের যা “ফোনে আছে” সেগুলো কাজ করবে।');
    if (!PW.checked) rows += pwRow('soon', 'যাচাই হচ্ছে', 'অফলাইন প্রস্তুতি', 'একটু অপেক্ষা করো…');
    else {
      var total = SHELL.length;
      if (PW.sw === 'preview') rows += pwRow('soon', 'প্রিভিউ', 'অ্যাপ ফাইল', 'এই প্রিভিউ পেজে অফলাইন ফাইল সংরক্ষণ হয় না। আসল হোস্টিং (https) থেকে খুললে হবে।');
      else if (PW.sw === 'unsupported' || PW.sw === 'insecure') rows += pwRow('bad', 'চলবে না', 'অ্যাপ ফাইল', 'এই ব্রাউজারে বা এই ঠিকানায় অফলাইন সুবিধা চালু হয় না। https ঠিকানা ও আধুনিক Chrome দরকার।');
      else if (PW.sw === 'ready' && PW.shell >= total) rows += pwRow('ok', 'ফোনে আছে', 'অ্যাপ ফাইল', 'অ্যাপের সব ' + bn(total) + 'টি ফাইল ফোনে সংরক্ষিত — ইন্টারনেট ছাড়াই অ্যাপ খুলবে।');
      else rows += pwRow('sample', 'এখনো নয়', 'অ্যাপ ফাইল', 'ফোনে ' + bn(PW.shell) + '/' + bn(total) + 'টি ফাইল আছে। ইন্টারনেট চালু রেখে অ্যাপ একবার খোলা রাখলে বাকিগুলো জমা হবে।');
      rows += W.db.mode === 'indexeddb'
        ? pwRow('ok', 'ফোনে আছে', 'পড়ার কনটেন্ট ও PDF', bn(D.chapters.length) + 'টি অধ্যায় ও ' + bn(D.pdfs.length) + 'টি PDF এই ডিভাইসের ভেতরেই আছে — অফলাইনেও পড়া যাবে।')
        : pwRow('bad', 'সাময়িক', 'পড়ার কনটেন্ট ও PDF', 'ব্রাউজার ডেটাবেস চালু হয়নি; ব্রাউজার বন্ধ করলে কনটেন্ট হারাবে।');
      if (PW.sw !== 'preview') rows += PW.reader ? pwRow('ok', 'ফোনে আছে', 'PDF রিডার', 'PDF পড়ার লাইব্রেরি ফোনে সংরক্ষিত।') : pwRow('sample', 'এখনো নয়', 'PDF রিডার', 'প্রথমবার ইন্টারনেটে কোনো PDF খুললে রিডার ফোনে জমা হবে। তার আগে অফলাইনে PDF পড়া যাবে না (ডাউনলোড করা যাবে)।');
      rows += PW.persisted === true ? pwRow('ok', 'স্থায়ী', 'স্টোরেজ সুরক্ষা', 'ফোন জায়গা কম পড়লেও এই ডেটা নিজে থেকে মুছবে না।')
        : PW.persisted === false ? pwRow('sample', 'অস্থায়ী', 'স্টোরেজ সুরক্ষা', 'জায়গা খুব কম পড়লে ব্রাউজার পুরনো ডেটা মুছে দিতে পারে। নিচের বাটনে স্থায়ী করার অনুরোধ করো।')
        : pwRow('soon', 'অজানা', 'স্টোরেজ সুরক্ষা', 'এই ব্রাউজার থেকে অবস্থা জানা যায়নি।');
    }
    rows += PW.standalone ? pwRow('ok', 'ইনস্টল করা', 'হোম স্ক্রিনের অ্যাপ', 'অ্যাপ হিসেবে চলছে।')
      : PW.installEvt ? pwRow('sample', 'ইনস্টল করা যায়', 'হোম স্ক্রিনের অ্যাপ', 'নিচের বাটনে চাপলেই ফোনে অ্যাপের আইকন বসবে।')
      : pwRow('soon', 'ব্রাউজারে', 'হোম স্ক্রিনের অ্যাপ', 'Chrome-এর ⋮ মেনু খুলে “অ্যাপ ইনস্টল করো” বা “হোম স্ক্রিনে যোগ করো” চাপো।');
    var btns = (PW.installEvt && !PW.standalone ? '<button class="mini pri" data-a="pwaInstall">অ্যাপ ইনস্টল করো</button>' : '') +
      (PW.checked && PW.persisted === false ? '<button class="mini" data-a="pwaPersist">স্টোরেজ স্থায়ী করো</button>' : '') +
      (PW.sw === 'ready' && PW.online ? '<button class="mini" data-a="pwaCache"' + (PW.busy ? ' disabled' : '') + '>' + (PW.busy ? 'সংরক্ষণ হচ্ছে…' : 'অ্যাপ ফাইল এখনই সংরক্ষণ করো') + '</button>' : '') +
      '<button class="mini" data-a="pwaCheck">আবার যাচাই করো</button>';
    return '<section class="card" style="display:grid;gap:10px"><h2 style="font-size:1.1rem">অফলাইন ও ইনস্টল</h2><div class="pw">' + rows + '</div><div class="row" style="gap:8px;flex-wrap:wrap">' + btns + '</div></section>';
  }
  async function pwaAction(a) {
    if (a === 'pwaCheck') { await pwaCheck(); render(true); toast('যাচাই হয়েছে'); }
    else if (a === 'pwaPersist') {
      try { PW.persisted = !!(await navigator.storage.persist()); } catch (e) { PW.persisted = false; }
      toast(PW.persisted ? 'স্টোরেজ স্থায়ী করা হয়েছে' : 'ব্রাউজার এখন অনুমতি দেয়নি — অ্যাপ ইনস্টল করে ব্যবহার করলে সাধারণত দেয়'); render(true);
    } else if (a === 'pwaInstall') {
      var ev = PW.installEvt; if (!ev) return;
      try { ev.prompt(); var ch = await ev.userChoice; if (ch && ch.outcome === 'accepted') toast('ইনস্টল হচ্ছে…'); } catch (e) { /* ignore */ }
      PW.installEvt = null; render(true);
    } else if (a === 'pwaCache') {
      if (PW.busy) return;
      PW.busy = true; render(true);
      var res = null;
      try {
        var reg = await navigator.serviceWorker.getRegistration(), w = reg && reg.active;
        if (w) res = await new Promise(function (resolve) {
          var mc = new MessageChannel(), t = setTimeout(function () { resolve(null); }, 20000);
          mc.port1.onmessage = function (m) { clearTimeout(t); resolve(m.data); };
          w.postMessage({ type: 'precache' }, [mc.port2]);
        });
      } catch (e) { res = null; }
      PW.busy = false; await pwaCheck(); render(true);
      toast(res ? (res.ok ? 'সব ফাইল সংরক্ষিত' : 'কিছু ফাইল সংরক্ষণ করা যায়নি (ইন্টারনেট দুর্বল?)') : 'সংরক্ষণ করা যায়নি');
    }
  }
  function pwaInit() {
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('popstate', function (e) {
        if (ignorePop > 0) { ignorePop--; return; }
        var n = (e && e.state && e.state.n) || 0;
        if (n > H) { ignorePop++; try { history.back(); } catch (x) { ignorePop--; } return; }
        H = n;
        var sh = $('sheet'); if (sh && !sh.hidden) { closeSheet(); hPush(); return; }
        backNow();
      });
      /* কিবোর্ড খুললে নিচের বার লুকাও, বন্ধ হলে ফেরাও */
      var kbT = null;
      document.addEventListener('focusin', function (e) { var t = e && e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && t.type !== 'range' && t.type !== 'checkbox') { var n = $('nav'); if (n) n.classList.add('kb'); clearTimeout(kbT); } });
      /* নিচের বার একটু দেরিতে ফেরে: ইনপুট ছাড়ার মুহূর্তে লেআউট সরে গেলে “সংরক্ষণ করো” বোতামের ট্যাপ ফসকে যায় */
      document.addEventListener('focusout', function () { clearTimeout(kbT); kbT = setTimeout(function () { var n = $('nav'); if (n) n.classList.remove('kb'); }, 450); });
    }
    PW.online = netNow(); netUi();
    var hadCtl = false;
    try { hadCtl = !!(navigator.serviceWorker && navigator.serviceWorker.controller); } catch (e) { /* ignore */ }
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('online', function () { PW.online = true; netUi(); toast('ইন্টারনেট ফিরেছে'); if (S.view === 'settings') { pwaCheck().then(function () { render(true); }); } });
      window.addEventListener('offline', function () { PW.online = false; netUi(); toast('ইন্টারনেট নেই — সংরক্ষিত কনটেন্ট পড়া যাবে'); if (S.view === 'settings') render(true); });
      window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); PW.installEvt = e; if (S.view === 'settings') render(true); });
      window.addEventListener('appinstalled', function () { PW.installEvt = null; PW.standalone = true; toast('অ্যাপ ইনস্টল হয়েছে'); if (S.view === 'settings') render(true); });
    }
    try {
      if (!window.__PREVIEW__ && navigator.serviceWorker) {
        navigator.serviceWorker.addEventListener('controllerchange', function () { if (hadCtl) toast('অ্যাপের নতুন সংস্করণ চালু হয়েছে'); });
      }
      if (!window.__PREVIEW__ && navigator.storage && navigator.storage.persist) navigator.storage.persist().then(function (g) { PW.persisted = !!g; }, function () { /* ignore */ });
    } catch (e) { /* ignore */ }
  }

  /* ---------- অ্যাডমিন: ব্যাকআপ ও রিস্টোর (ধাপ ১২) ---------- */
  var BK_DEF = { scope: 'all', pdfs: true, images: true, progress: true, settings: true };
  function bkOpt() { S.p.bk = S.p.bk || {}; Object.keys(BK_DEF).forEach(function (k) { if (S.p.bk[k] === undefined) S.p.bk[k] = BK_DEF[k]; }); return S.p.bk; }
  function fmtDate(iso) {
    var d = new Date(iso); if (isNaN(d.getTime())) return 'তারিখ জানা নেই';
    var p = function (n) { return bn(n < 10 ? '0' + n : String(n)); };
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + bn(d.getFullYear()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function bkEstimate(o) {
    var n = 40000 + D.notes.length * 600 + D.mcqs.length * 500 + D.saqs.length * 300 + D.activities.length * 300;
    if (o.pdfs) D.pdfs.forEach(function (f) { n += Math.round((f.size || 0) * 1.34); });
    if (o.images) D.images.forEach(function (m) { n += (m.size || 0); });
    return n;
  }
  function bkScopeArg(o) {
    var st = S.sel.bk || {};
    if (o.scope === 'class') return st.c ? { type: 'class', id: st.c } : null;
    if (o.scope === 'subject') return st.s ? { type: 'subject', id: st.s } : null;
    return { type: 'all' };
  }
  function bkScopeLabel(sc, data) {
    if (sc.type === 'all') return 'পুরো অ্যাপ';
    if (sc.type === 'class') { var c = (data.classes || [])[0]; return 'শুধু ' + (c ? c.name : 'একটি ক্লাস'); }
    var s = (data.subjects || [])[0], c2 = (data.classes || [])[0];
    return 'শুধু বিষয়: ' + (s ? s.name : '') + (c2 ? ' (' + c2.name + ')' : '');
  }
  function bkSw(k, label, on, note) {
    return '<button class="sw" role="switch" aria-checked="' + on + '" data-a="admBkOpt" data-k="' + k + '"><span>' + label + (note ? '<br><span class="muted small">' + note + '</span>' : '') + '</span><i></i></button>';
  }
  function bkRestoreHtml() {
    var r = S.p.bkRes; if (!r) return '';
    if (r.error || !r.v.ok) {
      var errs = (r.error ? [r.error] : r.v.errors).slice(0, 8).map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('');
      return '<section class="card form"><div class="row"><span class="tag tag-bad">নেওয়া যাবে না</span><b class="grow">' + esc(r.name) + '</b></div><ul class="imp-err">' + errs + '</ul><div class="muted small">কিছুই বদলানো হয়নি।</div><button class="mini" data-a="admBkNo">বন্ধ করো</button></section>';
    }
    var i = r.v.info, lbl = W.db.backupLabels, rows = Object.keys(lbl).filter(function (k) { return k !== 'pdfdata' && i.counts[k]; }).map(function (k) {
      return '<div class="small">' + lbl[k] + ': <b>' + bn(i.counts[k]) + '</b>' + (i.existing[k] ? ' <span class="muted">(এখন আছে: ' + bn(i.existing[k]) + ')</span>' : '') + '</div>';
    }).join('') || '<div class="small muted">কোনো কনটেন্ট নেই।</div>';
    var mode = S.p.bkMode || 'merge', canSet = i.hasSettings && i.scope.type === 'all';
    var seg = function (v, l) { return '<button data-a="admBkMode" data-v="' + v + '" aria-pressed="' + (mode === v) + '">' + l + '</button>'; };
    var warn = mode === 'replace' ? '<div class="small warn-t">⚠ “বদলে দাও” মোডে ' + (i.scope.type === 'all' ? 'এখনকার সব বিষয়, অধ্যায়, নোট, প্রশ্ন ও PDF' : 'এখনকার ওই ' + (i.scope.type === 'class' ? 'ক্লাসের' : 'বিষয়ের') + ' সব কনটেন্ট') + ' মুছে ব্যাকআপেরটা বসবে। আগে এখনকার ব্যাকআপ নিয়ে রাখা ভালো।</div>' : '<div class="muted small">“যোগ করো” মোডে কিছু মোছে না; একই আইডির জিনিস ব্যাকআপের সংস্করণে হালনাগাদ হয়, বাকি যোগ হয়।</div>';
    var confirm = S.p.bkConfirm ? '<div class="delbox" role="alertdialog"><b>নিশ্চিত?</b><div class="small">এখনকার কনটেন্ট মুছে ব্যাকআপের কনটেন্ট বসবে। এটি ফেরানো যাবে না।</div><div class="row" style="gap:8px"><button class="mini dng" data-a="admBkYes">হ্যাঁ, বদলে দাও</button><button class="mini" data-a="admBkNo2">না</button></div></div>' : '';
    return '<section class="card form"><div class="row"><span class="tag tag-ok">ঠিক আছে</span><b class="grow">' + esc(r.name) + '</b></div>' +
      '<div class="small">ধরন: <b>' + esc(bkScopeLabel(i.scope, r.bk.data)) + '</b> · তৈরি: ' + fmtDate(i.created) + '</div>' + rows +
      '<div class="small muted">PDF: ' + (i.includes.pdfs ? 'আছে' : 'নেই') + ' · ছবি: ' + (i.includes.images ? 'আছে' : 'নেই') + ' · অগ্রগতি/বুকমার্ক: ' + (i.includes.progress ? 'আছে' : 'নেই') + '</div>' +
      '<div class="field"><label>কীভাবে ফেরাবে?</label><div class="seg">' + seg('merge', 'যোগ করো (নিরাপদ)') + seg('replace', 'বদলে দাও') + '</div></div>' + warn +
      (canSet ? bkSw('set', 'সেটিংসও ফেরাও (নাম, রং, হোম সাজ)', S.p.bkSet !== false) : '') +
      (confirm || '<div class="row" style="gap:10px"><button class="btn grow' + (S.p.busy ? ' busy' : '') + '" data-a="admBkGo"' + (S.p.busy ? ' disabled' : '') + '>' + (S.p.busy ? 'ফেরানো হচ্ছে…' : 'রিস্টোর করো') + '</button><button class="mini" data-a="admBkNo">বাতিল</button></div>') + '</section>';
  }
  function bkReportHtml() {
    var r = S.p.bkReport; if (!r) return '';
    if (!r.ok) return '<section class="card form" role="status"><span class="tag tag-bad">ব্যর্থ</span><div class="small">' + r.errors.map(esc).join('<br>') + '</div></section>';
    var lbl = W.db.backupLabels, parts = Object.keys(lbl).filter(function (k) { return (r.added[k] || 0) + (r.updated[k] || 0) > 0; }).map(function (k) {
      return lbl[k] + ' ' + bn((r.added[k] || 0) + (r.updated[k] || 0));
    });
    return '<section class="card form" role="status"><span class="tag tag-ok">রিস্টোর সফল</span><div class="small">মোড: ' + (r.mode === 'replace' ? 'বদলে দেওয়া হয়েছে' : 'যোগ করা হয়েছে') + '</div><div class="small">' + (parts.join(' · ') || 'কিছু নেই') + '</div></section>';
  }
  V.adminBackup = function () {
    if (!S.admin) return V.admin();
    var o = bkOpt(), last = ls.get('lastBackup', ''), est = bkEstimate(o);
    var sc = function (v, l) { return '<button data-a="admBkScope" data-v="' + v + '" aria-pressed="' + (o.scope === v) + '">' + l + '</button>'; };
    var html = '<div class="notice" id="adm-msg" hidden></div>' +
      '<section class="card form"><h2 style="font-size:1.1rem">ব্যাকআপ নাও</h2>' +
      '<div class="muted small">সব কনটেন্ট একটি ফাইলে সেভ হয়। ফোন বদলালে বা অ্যাপের ডেটা মুছে গেলে এই ফাইল দিয়ে ফেরানো যায়। ফাইলটি Google Drive বা অন্য নিরাপদ জায়গায় রেখো। <b>অ্যাডমিন পাসওয়ার্ড ব্যাকআপে যায় না।</b></div>' +
      '<div class="small">' + (last ? 'শেষ ব্যাকআপ: <b>' + fmtDate(last) + '</b>' : '<b>এখনো কোনো ব্যাকআপ নেওয়া হয়নি।</b>') + '</div>' +
      '<div class="field"><label>কতটুকু?</label><div class="seg">' + sc('all', 'সব') + sc('class', 'একটি ক্লাস') + sc('subject', 'একটি বিষয়') + '</div></div>' +
      (o.scope !== 'all' ? '<div class="muted small">' + (o.scope === 'class' ? 'ক্লাস বাছো:' : 'ক্লাস ও বিষয় বাছো:') + '</div>' + selBlock('bk') : '') +
      bkSw('pdfs', 'PDF সহ', o.pdfs, D.pdfs.length ? bn(D.pdfs.length) + 'টি PDF · ফাইল বড় হবে' : 'এখনো কোনো PDF নেই') +
      bkSw('images', 'লোগো ও ছবি সহ', o.images) + bkSw('progress', 'অগ্রগতি ও বুকমার্ক সহ', o.progress) +
      (o.scope === 'all' ? bkSw('settings', 'সেটিংস সহ (নাম, রং, হোম সাজ)', o.settings) : '') +
      '<div class="muted small">আনুমানিক ফাইলের আকার: <b>' + fmtBytes(est) + '</b>' + (est > 150 * 1024 * 1024 ? ' — অনেক বড়; PDF বাদ দিয়ে আলাদা ব্যাকআপ নেওয়া ভালো।' : '') + '</div>' +
      '<div class="row" style="gap:10px;flex-wrap:wrap"><button class="btn grow' + (S.p.busy ? ' busy' : '') + '" data-a="admBkDl"' + (S.p.busy ? ' disabled' : '') + '>' + (S.p.busy ? 'তৈরি হচ্ছে…' : 'ব্যাকআপ ডাউনলোড') + '</button>' + (o.pdfs ? '' : '<button class="mini" data-a="admBkShow">লেখা আকারে দেখাও / কপি</button>') + '</div>' +
      (S.p.bkText ? '<textarea id="bk-text" class="code-ta" readonly rows="8" aria-label="ব্যাকআপের লেখা">' + esc(S.p.bkText) + '</textarea><button class="mini" data-a="admBkCopy">কপি করো</button>' : '') + '</section>' +
      bkReportHtml() +
      '<section class="card form"><h2 style="font-size:1.1rem">রিস্টোর (ব্যাকআপ থেকে ফেরাও)</h2><div class="muted small">আগে নেওয়া ব্যাকআপ ফাইলটি (.json) বাছো। ফেরানোর আগে ফাইলটি যাচাই করে কী কী আছে দেখানো হবে।</div>' +
      '<label class="btn block' + (S.p.busy ? ' busy' : '') + '" for="bk-file">ব্যাকআপ ফাইল বেছে নাও</label><input class="vh" id="bk-file" type="file" accept=".json,application/json,text/plain" data-ch="bkFile"' + (S.p.busy ? ' disabled' : '') + '></section>' +
      bkRestoreHtml();
    return { title: 'ব্যাকআপ ও রিস্টোর', sub: 'ফোন বদলালেও কনটেন্ট থাকবে', back: true, html: html };
  };
  async function bkLoadFile(file) {
    if (!S.admin || !file || S.p.busy) return;
    S.p.bkReport = null; S.p.bkConfirm = false; S.p.bkMode = 'merge'; S.p.bkSet = true;
    var rec = { name: file.name || 'ব্যাকআপ', size: file.size || 0 };
    S.p.busy = true; render(true);
    try {
      if (file.size > 300 * 1024 * 1024) throw new Error('big');
      var txt = (await readText(file)).replace(/^﻿/, ''), obj;
      try { obj = JSON.parse(txt); } catch (e) { rec.error = 'ফাইলটি পড়া যায়নি — JSON ঠিক নেই (অসম্পূর্ণ ডাউনলোড বা অন্য ধরনের ফাইল হতে পারে)।'; }
      if (!rec.error) { rec.bk = obj; rec.v = await W.db.validateBackup(obj); }
    } catch (e) { rec.error = e && e.message === 'big' ? 'ফাইল খুব বড় (সর্বোচ্চ ৩০০ MB)।' : 'ফাইলটি পড়া যায়নি।'; }
    S.p.busy = false; S.p.bkRes = rec; render(true);
  }
  async function bkRun() {
    var r = S.p.bkRes; if (!r || !r.v || !r.v.ok || S.p.busy) return;
    S.p.busy = true; S.p.bkConfirm = false; render(true);
    var res;
    try { res = await W.db.restoreBackup(r.bk, { mode: S.p.bkMode || 'merge', settings: S.p.bkSet !== false }); }
    catch (e) { res = { ok: false, errors: ['রিস্টোর করা যায়নি।'] }; }
    await refresh(); applyBrand();
    S.p.busy = false; S.p.bkReport = res; if (res.ok) S.p.bkRes = null;
    render(true); toast(res.ok ? 'রিস্টোর শেষ' : 'রিস্টোর ব্যর্থ');
  }
  async function bkBuild() {
    var o = bkOpt(), sc = bkScopeArg(o);
    if (!sc) { admMsg(o.scope === 'class' ? 'আগে একটি ক্লাস বাছো।' : 'আগে ক্লাস ও বিষয় বাছো।'); return null; }
    S.p.busy = true; render(true);
    var r;
    try { r = await W.db.exportBackup({ scope: sc, pdfs: o.pdfs, images: o.images, progress: o.progress, settings: o.settings }); }
    catch (e) { r = { ok: false, error: 'ব্যাকআপ তৈরি করা যায়নি (মেমরি কম?) — PDF বাদ দিয়ে চেষ্টা করো।' }; }
    S.p.busy = false; render(true);
    if (!r.ok) { admMsg(r.error); return null; }
    return { bk: r.backup, scope: sc };
  }
  async function bkAction(a, d) {
    var o = bkOpt();
    if (a === 'admBkScope') { o.scope = d.v; S.p.bkText = ''; render(true); }
    else if (a === 'admBkOpt') {
      if (d.k === 'set') S.p.bkSet = S.p.bkSet === false; else o[d.k] = !o[d.k];
      S.p.bkText = ''; render(true);
    }
    else if (a === 'admBkDl') {
      var b = await bkBuild(); if (!b) return;
      var d0 = new Date(), pad = function (n) { return n < 10 ? '0' + n : '' + n; };
      var nm = 'wbbse-backup-' + d0.getFullYear() + '-' + pad(d0.getMonth() + 1) + '-' + pad(d0.getDate()) + '-' + b.scope.type + '.json';
      saveText(JSON.stringify(b.bk), nm);
      ls.set('lastBackup', b.bk.created); render(true);
      toast('ব্যাকআপ ডাউনলোড শুরু হয়েছে');
    }
    else if (a === 'admBkShow') {
      var b2 = await bkBuild(); if (!b2) return;
      var t = JSON.stringify(b2.bk);
      if (t.length > 1.5 * 1024 * 1024) { admMsg('লেখা আকারে দেখানোর জন্য ব্যাকআপ বড়। ডাউনলোড ব্যবহার করো বা ছবি/অগ্রগতি বাদ দাও।'); return; }
      S.p.bkText = t; ls.set('lastBackup', b2.bk.created); render(true);
    }
    else if (a === 'admBkCopy') {
      try { await navigator.clipboard.writeText(S.p.bkText || ''); toast('কপি হয়েছে'); } catch (e) { var ta = $('bk-text'); if (ta && ta.select) ta.select(); toast('কপি করা গেল না — লেখাটি বেছে হাতে কপি করো'); }
    }
    else if (a === 'admBkMode') { S.p.bkMode = d.v; S.p.bkConfirm = false; render(true); }
    else if (a === 'admBkGo') { if ((S.p.bkMode || 'merge') === 'replace') { S.p.bkConfirm = true; render(true); } else await bkRun(); }
    else if (a === 'admBkYes') await bkRun();
    else if (a === 'admBkNo2') { S.p.bkConfirm = false; render(true); }
    else if (a === 'admBkNo') { S.p.bkRes = null; S.p.bkConfirm = false; render(true); }
  }

  /* ================= AI ASK YOUR BOOK — ধাপ A: বই ম্যানেজার ও ইনডেক্স ================= */
  var IX = { id: null, n: 0, total: 0, stop: false, all: false };
  var IX_LBL = { none: ['sample', 'ইনডেক্স হয়নি'], processing: ['soon', 'চলছে…'], done: ['ok', 'প্রস্তুত'], partial: ['sample', 'আংশিক প্রস্তুত'], error: ['bad', 'ত্রুটি'], stale: ['sample', 'আবার ইনডেক্স দরকার'] };
  function ixOf(f) { return f.idx || { status: 'none' }; }
  function bookRow(f) {
    var ix = ixOf(f), lb = IX_LBL[ix.status] || IX_LBL.none, busy = IX.id === f.id, id = esc(f.id);
    if (S.p.bookEdit === f.id) {
      return '<div class="card"><form class="form" data-f="saveBook" data-id="' + id + '"><b>' + esc(f.name) + '</b>' +
        '<div class="field"><label for="bk-name">বইয়ের নাম</label><input id="bk-name" name="bookName" type="text" maxlength="120" value="' + esc(f.bookName || '') + '" placeholder="যেমন: ইতিহাস ও পরিবেশ (নমুনা)"></div>' +
        '<div class="field"><label for="bk-ed">সংস্করণ / বছর</label><input id="bk-ed" name="edition" type="text" maxlength="40" value="' + esc(f.edition || '') + '" placeholder="যেমন: ২০২৫"></div>' +
        '<div class="muted small">ক্লাস ও বিষয় বদলাতে “PDF ম্যানেজার”-এ যাও।</div>' +
        '<div class="row"><button class="btn grow" type="submit">সংরক্ষণ করো</button><button class="btn ghost grow" type="button" data-a="admBookEditNo">বাতিল</button></div></form></div>';
    }
    var stat = '';
    if (busy) stat = 'পাতা ' + bn(IX.n) + '/' + bn(IX.total) + ' পড়া হচ্ছে…';
    else if (ix.status === 'done' || ix.status === 'partial') stat = bn(ix.pages) + 'টি পাতা · ' + bn(ix.chunks) + 'টি টুকরো · ' + fmtDate(ix.at);
    else if (ix.status === 'stale') stat = esc(ix.note || '');
    else if (ix.status === 'error') stat = esc(ix.error || '');
    var warn = (ix.warnings || []).map(function (w) { return '<div class="muted small warn-t">⚠ ' + esc(w) + '</div>'; }).join('');
    var smp = (S.p.sample && S.p.sample.id === f.id) ? S.p.sample : null;
    return '<div class="card" style="display:grid;gap:8px"><div class="row"><span class="si g5">' + ic('pdf') + '</span><div class="grow"><b>' + esc(f.bookName || f.name) + '</b>' + (f.edition ? ' <span class="muted small">(' + esc(f.edition) + ')</span>' : '') +
      '<br><span class="muted small">' + esc(pdfLabel(f)) + ' · ' + fmtBytes(f.size) + '</span></div><span class="tag tag-' + lb[0] + '">' + lb[1] + '</span></div>' +
      (stat ? '<div class="muted small" id="ix-stat-' + id + '">' + stat + '</div>' : '') + warn +
      '<button class="sw" role="switch" aria-checked="' + !!f.aiEnabled + '" data-a="admBookAi" data-id="' + id + '"><span>AI প্রশ্নের জন্য এই বই চালু</span><i></i></button>' +
      '<div class="row" style="flex-wrap:wrap;gap:8px">' +
      (busy ? mini('থামাও', 'data-a="admBookStop"') : mini(ix.status === 'none' ? 'ইনডেক্স করো' : 'আবার ইনডেক্স করো', 'data-a="admBookIndex" data-id="' + id + '"' + (IX.id ? ' disabled' : ''), 'pri')) +
      (!busy && ((ix.status === 'error' && /OCR/.test(ix.error || '')) || (ix.ocrPages && ix.ocrPages.length)) ? mini('OCR দিয়ে ইনডেক্স (পরীক্ষামূলক)', 'data-a="admBookOcr" data-id="' + id + '"' + (IX.id ? ' disabled' : '')) : '') +
      mini('নমুনা পাঠ', 'data-a="admBookSample" data-id="' + id + '"' + (IX.id ? ' disabled' : '')) + mini('নাম/সংস্করণ', 'data-a="admBookEdit" data-id="' + id + '"') + '</div>' +
      (S.p.ocrAsk === f.id ? '<div class="notice warn-t" style="display:grid;gap:6px"><b>OCR দিয়ে ইনডেক্স — আগে জেনে নাও</b><span class="small">• এটি <b>পরীক্ষা করা হয়নি</b> (আসল স্ক্যান বইয়ে নয়)। বাংলা বানান ভুল হতে পারে; ভুল লেখা থেকে AI ভুল উত্তর দিতে পারে।<br>• প্রথমবার বাংলা ভাষার ডেটা (কয়েক MB) ইন্টারনেট থেকে নামবে।<br>• ধীর: প্রতি পাতায় কয়েক সেকেন্ড, ফোন গরম হতে পারে। চলার সময় অ্যাপ খোলা রাখো।<br>• এক দফায় সর্বোচ্চ ' + bn(400) + ' পাতা।</span><div class="row"><button class="btn grow" data-a="admBookOcrGo" data-id="' + id + '">বুঝেছি, শুরু করো</button><button class="btn ghost grow" data-a="admBookOcrNo">বাতিল</button></div></div>' : '') +
      (smp ? '<div class="card" style="background:var(--bg2,transparent)"><div class="row" style="gap:6px;flex-wrap:wrap"><b>পাতা ' + bn(smp.page || 1) + (smp.pages ? '/' + bn(smp.pages) : '') + '</b><span class="grow"></span>' +
        mini('‹ আগের', 'data-a="admBookSample" data-id="' + id + '" data-pg="' + ((smp.page || 1) - 1) + '"') + mini('পরের ›', 'data-a="admBookSample" data-id="' + id + '" data-pg="' + ((smp.page || 1) + 1) + '"') + mini('বন্ধ', 'data-a="admBookSampleNo"') + '</div>' +
        '<pre class="code" style="white-space:pre-wrap">' + (smp.error ? esc(smp.error) : esc(smp.text || '(এই পাতায় কোনো লেখা পাওয়া যায়নি)').slice(0, 1500)) + '</pre>' +
        '<div class="muted small">এই লেখাটা ঠিকঠাক বাংলা না দেখালে ওই বইয়ের PDF-এ ভাঙা ফন্ট আছে — AI-র জন্য ভালো কাজ করবে না।</div></div>' : '') + '</div>';
  }
  V.adminBooks = function () {
    if (!S.admin) return V.admin();
    if (S.p.packs === undefined) packLoad().then(function () { render(true); });
    var list = pdfSorted(D.pdfs);
    var n = list.length, on = list.filter(function (f) { return f.aiEnabled; }).length;
    var ok = list.filter(function (f) { var s = ixOf(f).status; return s === 'done' || s === 'partial'; }).length;
    var errs = list.filter(function (f) { return ixOf(f).status === 'error'; });
    var todo = list.filter(function (f) { var s = ixOf(f).status; return s === 'none' || s === 'stale' || s === 'error'; }).length;
    var html = '<div class="notice" id="adm-msg" hidden></div>' +
      '<div class="notice">এখানে PDF থেকে লেখা বের করে পাতার নম্বরসহ ছোট টুকরো বানানো হয়। ছবি-মাত্র (স্ক্যান) PDF-এর জন্য “OCR দিয়ে ইনডেক্স” আছে — এটি <b>পরীক্ষামূলক ও অপরীক্ষিত</b>, ভুল বানান হতে পারে।</div>' +
      '<section class="card" style="display:grid;gap:6px"><h2 style="font-size:1.1rem">সারসংক্ষেপ</h2><div>মোট বই (PDF): <b>' + bn(n) + '</b> · AI-র জন্য চালু: <b>' + bn(on) + '</b> · ইনডেক্স প্রস্তুত: <b>' + bn(ok) + '</b> · ত্রুটি: <b>' + bn(errs.length) + '</b></div>' +
      (todo ? '<button class="btn block" data-a="admBookAll"' + (IX.id ? ' disabled' : '') + '>বাকি ' + bn(todo) + 'টি বই ইনডেক্স করো</button>' : '') +
      '<div class="muted small">নতুন PDF আপলোড বা বদলাতে “PDF ম্যানেজার” ব্যবহার করো। ফাইল বদলালে ইনডেক্স পুরনো হয়ে যায়, তখন এখানে আবার ইনডেক্স করতে হয়।</div>' +
      '<button class="btn ghost block" data-a="go" data-v="adminPdfs">PDF ম্যানেজারে যাও</button></section>' +
      searchBox() + packSection() + aiSection() +
      '<section class="card" style="display:grid;gap:6px"><h2 style="font-size:1.1rem">রিপোর্ট</h2><div class="muted small">সব বইয়ের অবস্থা, ত্রুটি ও সতর্কতা এক জায়গায়। সমস্যা জানাতে কপি করে পাঠাতে পারো।</div><div class="row">' + mini(S.p.report ? 'রিপোর্ট বন্ধ করো' : 'রিপোর্ট দেখো', 'data-a="admBookReport"') + (S.p.report ? mini('কপি করো', 'data-a="admBookReportCopy"', 'pri') : '') + '</div>' + (S.p.report ? '<pre class="code" style="white-space:pre-wrap">' + esc(reportText()) + '</pre>' : '') + '</section>' +
      (errs.length ? '<section class="card" style="display:grid;gap:6px"><h2 style="font-size:1.1rem">ব্যর্থ প্রক্রিয়ার রিপোর্ট</h2>' + errs.map(function (f) { return '<div><b>' + esc(f.bookName || f.name) + '</b><br><span class="muted small">' + esc(ixOf(f).error || '') + '</span></div>'; }).join('') + '</section>' : '') +
      '<section><div class="sec-h"><h2>সব বই</h2><small>' + bn(n) + 'টি</small></div><div class="grid g-list" style="margin-top:10px">' +
      (n ? list.map(bookRow).join('') : empty('pdf', 'এখনো কোনো PDF নেই', '“PDF ম্যানেজার” থেকে পাঠ্যবইয়ের PDF আপলোড করো।')) + '</div></section>';
    return { title: 'AI বই ম্যানেজার', sub: 'Ask Your Book · ইনডেক্স', back: true, html: html };
  };

  async function ixRun(id, ocr) {
    IX.id = id; IX.n = 0; IX.total = 0; IX.stop = false;
    render(true);
    var r = await W.indexer.run(id, {
      loadLib: loadPdfJs, ocr: ocr || null,
      shouldStop: function () { return IX.stop; },
      onProgress: function (n, t) { IX.n = n; IX.total = t; var el = $('ix-stat-' + id); if (el) el.textContent = 'পাতা ' + bn(n) + '/' + bn(t) + ' পড়া হচ্ছে…'; }
    });
    IX.id = null;
    await refresh();
    return r;
  }
  /* ---------- OCR (পরীক্ষামূলক, অপরীক্ষিত): Tesseract.js ব্রাউজারেই চলে; লাইব্রেরি ও ভাষা-ডেটা ইন্টারনেট থেকে নামে ---------- */
  var OCRJS = { lib: 'https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.1.1/tesseract.min.js', p: null };
  function loadOcrLib() {
    if (window.Tesseract && window.Tesseract.createWorker) return Promise.resolve(window.Tesseract);
    if (!OCRJS.p) OCRJS.p = loadScript(OCRJS.lib).then(function () { return window.Tesseract; }).catch(function (e) { OCRJS.p = null; throw e; });
    return OCRJS.p;
  }
  async function makeOcr() {
    var T = await loadOcrLib(), worker = await T.createWorker('ben+eng');
    return {
      max: 400,
      recognizePage: async function (page) {
        var base = page.getViewport({ scale: 1 }), sc = Math.min(3, Math.max(1, 1600 / base.width)), vp = page.getViewport({ scale: sc });
        var cv = document.createElement('canvas'); cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
        await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
        var r = await worker.recognize(cv); cv.width = cv.height = 0;
        return (r && r.data && r.data.text) || '';
      },
      close: function () { return worker.terminate(); }
    };
  }
  function reportText() {
    var L = ['WBBSE Smart Study — AI বই ইনডেক্স রিপোর্ট (' + fmtDate(Date.now()) + ')', ''];
    pdfSorted(D.pdfs).forEach(function (f) {
      var ix = ixOf(f);
      L.push('• ' + (f.bookName || f.name) + ' [' + (IX_LBL[ix.status] || IX_LBL.none)[1] + '] AI: ' + (f.aiEnabled ? 'চালু' : 'বন্ধ') + (ix.pages ? ' · পাতা ' + ix.pages + ' · টুকরো ' + ix.chunks : ''));
      if (ix.error) L.push('   ত্রুটি: ' + ix.error);
      (ix.warnings || []).forEach(function (w) { L.push('   সতর্কতা: ' + w); });
      if (ix.ocrPages && ix.ocrPages.length) L.push('   লেখাহীন পাতা: ' + ix.ocrPages.slice(0, 40).join(', ') + (ix.ocrPages.length > 40 ? ' …' : ''));
      if (ix.ocrUsed && ix.ocrUsed.length) L.push('   OCR-এ পড়া পাতা: ' + ix.ocrUsed.length + 'টি');
    });
    var u = W.ai.usage(), lg = W.ai.log();
    L.push('', 'AI ব্যবহার (এই ডিভাইস): মোট প্রশ্ন ' + u.total.asked + ', AI উত্তর ' + u.total.answered + ', “পাওয়া যায়নি” ' + u.total.notFound + ', ত্রুটি ' + u.total.errors);
    if (lg.length) L.push('সাম্প্রতিক AI ত্রুটি: ' + lg.slice(-10).map(function (x) { return x.code; }).join(', '));
    return L.join('\n');
  }
  async function bookAction(a, d) {
    if (a === 'admBookAi') {
      var f = D.pdfs.filter(function (x) { return x.id === d.id; })[0]; if (!f) return;
      var ixs = ixOf(f).status;
      if (!f.aiEnabled && ixs !== 'done' && ixs !== 'partial') { admMsg('আগে বইটি ইনডেক্স করো, তারপর AI-র জন্য চালু করো।'); return; }
      await W.db.books.setMeta(d.id, { aiEnabled: !f.aiEnabled }); await refresh(); render(true);
    } else if (a === 'admBookEdit') { S.p.bookEdit = d.id; render(true); }
    else if (a === 'admBookEditNo') { S.p.bookEdit = null; render(true); }
    else if (a === 'admBookStop') { IX.stop = true; toast('থামানো হচ্ছে…'); }
    else if (a === 'admBookOcr') { S.p.ocrAsk = d.id; render(true); }
    else if (a === 'admBookOcrNo') { S.p.ocrAsk = null; render(true); }
    else if (a === 'admBookOcrGo') {
      S.p.ocrAsk = null; IX.id = d.id; IX.n = 0; IX.total = 0; render(true);
      var oc = null, rr0;
      try { oc = await makeOcr(); rr0 = await ixRun(d.id, oc); }
      catch (e) { IX.id = null; rr0 = { ok: false, error: 'OCR শুরু করা যায়নি: ' + String(e && e.message || e).slice(0, 120) + ' (ইন্টারনেট ও ভাষা-ডেটা লোড দেখো)' }; await refresh(); }
      finally { if (oc && oc.close) { try { await oc.close(); } catch (e2) { /* ignore */ } } }
      toast(rr0.ok ? 'OCR সহ ইনডেক্স হয়েছে' : (rr0.error || 'ব্যর্থ')); render(true);
    }
    else if (a === 'admBookReport') { S.p.report = !S.p.report; render(true); }
    else if (a === 'admBookReportCopy') {
      try { navigator.clipboard.writeText(reportText()).then(function () { toast('রিপোর্ট কপি হয়েছে'); }, function () { toast('কপি করা যায়নি'); }); } catch (e3) { toast('কপি করা যায়নি'); }
    }
    else if (a === 'admBookSampleNo') { S.p.sample = null; render(true); }
    else if (a === 'admBookSample') {
      S.p.sample = { id: d.id, page: parseInt(d.pg, 10) || 1, text: 'পড়া হচ্ছে…' }; render(true);
      var r0 = await W.indexer.samplePage(d.id, d.pg || 1, loadPdfJs);
      S.p.sample = r0.ok ? { id: d.id, page: r0.page, pages: r0.pages, text: r0.text } : { id: d.id, page: 1, error: r0.error };
      render(true);
    } else if (a === 'admBookIndex') {
      var r = await ixRun(d.id);
      toast(r.ok ? 'ইনডেক্স তৈরি হয়েছে' : (r.error || 'ইনডেক্স করা যায়নি')); render(true);
    } else if (a === 'admBookAll') {
      var todo = D.pdfs.filter(function (f) { var s = ixOf(f).status; return s === 'none' || s === 'stale' || s === 'error'; }).map(function (f) { return f.id; });
      var okN = 0;
      for (var i = 0; i < todo.length && !IX.stop; i++) { var rr = await ixRun(todo[i]); if (rr.ok) okN++; }
      IX.stop = false; toast(bn(okN) + '/' + bn(todo.length) + 'টি বই ইনডেক্স হয়েছে'); render(true);
    }
  }
  async function bookSave(f) {
    var r = await W.db.books.setMeta(f.dataset.id, { bookName: f.elements.bookName.value, edition: f.elements.edition.value });
    if (!r.ok) { admMsg(r.error); return; }
    S.p.bookEdit = null; await refresh(); toast('সংরক্ষিত হয়েছে'); render(true);
  }

  /* ================= AI ASK YOUR BOOK — ধাপ B: খোঁজা পরীক্ষা ও বুক প্যাক ================= */
  function saveBytes(u8, name, type) {
    var url = URL.createObjectURL(new Blob([u8], { type: type || 'application/octet-stream' }));
    var a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 8000);
  }
  function hitSnippet(t, terms) {
    t = String(t || ''); var i = -1;
    for (var k = 0; k < terms.length && i < 0; k++) i = t.indexOf(terms[k]);
    var st = Math.max(0, i < 0 ? 0 : i - 60);
    return (st ? '… ' : '') + t.slice(st, st + 240) + (t.length > st + 240 ? ' …' : '');
  }
  function searchBox() {
    var r = S.p.bsr, opts = '<option value="">সব ক্লাস</option>' + D.classes.map(function (c) { return '<option value="' + c.number + '"' + (S.p.bsc == c.number ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('');
    var out = '<section class="card" style="display:grid;gap:8px"><h2 style="font-size:1.1rem">খোঁজার পরীক্ষা</h2><div class="muted small">ছাত্ররা প্রশ্ন করলে অ্যাপ বইয়ের কোন অংশ খুঁজে পাবে, তা এখানে আগেই দেখে নাও। AI ছাড়াই চলে, ইন্টারনেট লাগে না।</div>' +
      '<form class="form" data-f="bkSearch"><div class="field"><label for="bs-q">প্রশ্ন (বাংলা বা ইংরেজি)</label><input id="bs-q" name="q" type="text" maxlength="200" value="' + esc(S.p.bsq || '') + '" placeholder="যেমন: আলোর প্রতিফলনের নিয়ম কী?" required></div>' +
      '<div class="field"><label for="bs-c">ক্লাস</label><select id="bs-c" name="cls">' + opts + '</select></div>' +
      '<label class="row chk" style="gap:10px"><input type="checkbox" name="dis"' + (S.p.bsd ? ' checked' : '') + '> <span class="small">AI বন্ধ থাকা বইও খোঁজো</span></label>' +
      '<button class="btn block" type="submit">বইয়ে খোঁজো</button></form>';
    if (r) {
      if (r.busy) out += '<div class="muted">খোঁজা হচ্ছে…</div>';
      else {
        out += (r.sufficient ? '<div class="notice">✔ বইয়ে মিল পাওয়া গেছে। (' + bn(r.searched) + 'টি টুকরোর মধ্যে খোঁজা হয়েছে)</div>' :
          '<div class="notice warn-t"><b>এই প্রশ্নের উত্তর নির্বাচিত পাঠ্যবইয়ে পাওয়া যায়নি।</b><br><span class="small">' + esc(r.reason || '') + ' (' + bn(r.searched) + 'টি টুকরোর মধ্যে খোঁজা হয়েছে)</span></div>');
        if (!r.sufficient && r.hits && r.hits.length) out += '<div class="muted small">সবচেয়ে কাছের অংশ (মিল কম, উত্তর হিসেবে ধরা হবে না):</div>';
        out += (r.hits || []).slice(0, 5).map(function (h) {
          var c = h.chunk;
          return '<div class="card" style="display:grid;gap:4px"><div class="row" style="flex-wrap:wrap;gap:6px"><b class="grow">' + esc(c.bookName) + '</b><span class="tag tag-sample">পাতা ' + bn(c.page) + '</span></div>' +
            '<div class="muted small">' + esc(c.className || '') + ' · ' + esc(c.subjectName || '') + (c.chapter ? ' · ' + esc(c.chapter) : '') + ' · মিল ' + bn(Math.round(h.coverage * 100)) + '%</div>' +
            '<div class="small" style="white-space:pre-wrap">' + esc(hitSnippet(c.text, h.matched)) + '</div></div>';
        }).join('');
      }
    }
    return out + '</section>';
  }
  function aiSection() {
    var c = W.ai.cfg(), u = W.ai.usage(), t = S.p.aiTest;
    return '<section class="card" style="display:grid;gap:8px"><h2 style="font-size:1.1rem">AI সংযোগ</h2>' +
      '<div class="muted small">AI-র উত্তর দিতে একটি নিরাপদ “প্রক্সি” সার্ভার লাগে (proxy/README দেখো)। API কী কখনো এই অ্যাপে বা GitHub-এ রাখা হয় না — কী থাকে শুধু প্রক্সির গোপন সেটিংসে। প্রক্সির ঠিকানা গোপন নয়।</div>' +
      '<form class="form" data-f="aiCfg"><div class="field"><label for="ai-url">প্রক্সির ঠিকানা (https://…)</label><input id="ai-url" name="url" type="text" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="200" value="' + esc(W.ai.cfg().proxyUrl || '') + '" placeholder="https://wbbse-proxy.আপনার-নাম.workers.dev"></div>' +
      '<label class="row chk" style="gap:10px"><input type="checkbox" name="on"' + (c.enabled ? ' checked' : '') + '> <span class="small">ছাত্রদের জন্য AI উত্তর চালু</span></label>' +
      '<button class="btn block" type="submit">সংরক্ষণ করো</button></form>' +
      '<button class="btn ghost block" data-a="admAiTest">সংযোগ পরীক্ষা করো</button>' +
      '<div class="small" role="status">' + (t ? esc(t) : (c.source === 'remote' ? 'এই ডিভাইসে সেটিং হোস্ট করা index.json থেকে এসেছে।' : '')) + '</div>' +
      '<div class="muted small">এই ডিভাইসে ব্যবহার — আজ: প্রশ্ন ' + bn(u.d.asked) + ', AI উত্তর ' + bn(u.d.answered) + ', “পাওয়া যায়নি” ' + bn(u.d.notFound) + ', ত্রুটি ' + bn(u.d.errors) + ' · মোট প্রশ্ন ' + bn(u.total.asked) + '। (শুধু এই ফোনের হিসাব; সব ছাত্রের মোট হিসাব প্রদানকারীর ড্যাশবোর্ডে দেখো।)</div>' +
      (W.ai.log().length ? '<div class="muted small">সাম্প্রতিক AI ত্রুটি (এই ডিভাইস): ' + W.ai.log().slice(-5).map(function (x) { return fmtDay(x.at) + ' ' + esc(x.code); }).join(' · ') + '</div>' : '') +
      '<div class="row">' + mini('হিসাব শূন্য করো', 'data-a="admAiReset"') + '</div>' +
      '<form class="form" data-f="aiUsage"><div class="field"><label for="ai-tk">প্রক্সির অ্যাডমিন টোকেন (সংরক্ষণ হয় না)</label><input id="ai-tk" name="tk" type="password" autocomplete="off" maxlength="100"></div><button class="btn ghost block" type="submit">সব ছাত্র মিলিয়ে আজকের ব্যবহার দেখো</button></form>' +
      (S.p.aiRemote ? '<div class="small" role="status">' + esc(S.p.aiRemote) + '</div>' : '') +
      '<div class="muted small">সেটিং ছাত্রদের কাছে পৌঁছাতে “বুক প্যাক ZIP” আবার তৈরি করে books/ ফোল্ডার হোস্ট করো।</div></section>';
  }
  function aiSave(f) {
    var raw = f.elements.url.value.trim(), v = W.ai.validProxy(raw);
    if (raw && !v) { admMsg('ঠিকানা ঠিক নেই। https:// দিয়ে শুরু করো।'); return; }
    var on = !!f.elements.on.checked;
    if (on && !v) { admMsg('AI চালু করতে আগে প্রক্সির ঠিকানা দাও।'); return; }
    W.ai.setCfg({ enabled: on, proxyUrl: v }); S.p.aiTest = ''; toast('সংরক্ষিত হয়েছে'); render(true);
  }
  async function aiAction(a) {
    if (a === 'admAiReset') { W.ai.resetUsage(); toast('হিসাব শূন্য হয়েছে'); render(true); return; }
    if (a === 'admAiTest') {
      var el = $('ai-url'), url = el ? el.value : W.ai.cfg().proxyUrl;
      S.p.aiTest = 'পরীক্ষা হচ্ছে…'; render(true);
      var r = await W.ai.health(url);
      S.p.aiTest = r.ok ? (r.configured ? '✔ প্রক্সি পাওয়া গেছে এবং কী/মডেল সেট করা আছে।' : '⚠ প্রক্সি পাওয়া গেছে, কিন্তু সেখানে API কী বা মডেল এখনো সেট করা হয়নি।') : '✘ ' + r.error;
      render(true);
    }
  }
  function packSection() {
    var list = S.p.packs || [];
    return '<section class="card" style="display:grid;gap:8px"><h2 style="font-size:1.1rem">বুক প্যাক (ছাত্রদের কাছে বই পৌঁছানো)</h2>' +
      '<div class="muted small">তোমার ফোনে ইনডেক্স করা বই ছাত্রদের ফোনে নিজে নিজে যায় না। তাই বইয়ের “লেখার টুকরো ও পাতার নম্বর” একটি ZIP-এ (বুক প্যাক) নাও, তারপর ওই ZIP খুলে `books` ফোল্ডারটি অ্যাপের সঙ্গে হোস্ট করো (README-তে ধাপগুলো আছে)। ছাত্রের অ্যাপ নিজে নতুন বই নামিয়ে নেবে।</div>' +
      '<label class="row chk" style="gap:10px"><input type="checkbox" id="pk-pdf"' + (S.p.pkPdf ? ' checked' : '') + ' data-a="admPackPdfOpt"> <span class="small">PDF ফাইলও ZIP-এ দাও (ছাত্র “পাতা খোলো” চাপলে পড়তে পারবে; ZIP বড় হবে)</span></label>' +
      '<button class="btn block" data-a="admPackZip"' + (S.p.busy ? ' disabled' : '') + '>বুক প্যাক ZIP তৈরি করো (শুধু “AI চালু” বই)</button>' +
      '<label class="btn ghost block" for="pk-file">বুক প্যাক ফাইল (.json) ইমপোর্ট করো</label><input class="vh" id="pk-file" type="file" accept="application/json,.json" multiple data-ch="packFiles">' +
      '<button class="btn ghost block" data-a="admPackSync">হোস্ট করা বইগুলো এখনই আনো (books/ ফোল্ডার থেকে)</button>' +
      '<div id="pk-msg" class="muted small" role="status"></div>' +
      (list.length ? '<div style="display:grid;gap:6px"><b>এই ডিভাইসে আনা বুক প্যাক (' + bn(list.length) + ')</b>' + list.map(function (m) {
        return '<div class="row"><div class="grow"><b>' + esc(m.name) + '</b><br><span class="muted small">ক্লাস ' + bn(m.classNum) + ' · ' + esc(m.subjectName) + ' · ' + bn(m.chunks) + 'টি টুকরো' + (m.edition ? ' · ' + esc(m.edition) : '') + '</span></div>' + mini('সরাও', 'data-a="admPackRm" data-id="' + esc(m.id) + '"') + '</div>';
      }).join('') + '</div>' : '<div class="muted small">এই ডিভাইসে এখনো কোনো বুক প্যাক আনা হয়নি।</div>') + '</section>';
  }
  async function packLoad() { try { S.p.packs = await W.db.packs.list(); } catch (e) { S.p.packs = []; } }
  function pkMsg(m) { var el = $('pk-msg'); if (el) el.textContent = m; toast(m); }
  async function packAction(a, d) {
    if (a === 'admPackPdfOpt') { S.p.pkPdf = !!($('pk-pdf') && $('pk-pdf').checked); return; }
    if (a === 'admPackZip') {
      S.p.busy = true; render(true);
      var zm = '';
      try {
        var r = await W.packs.exportAll({ withPdf: !!S.p.pkPdf });
        if (!r.ok) { zm = r.error; }
        else {
          saveBytes(r.zip, 'wbbse-book-packs.zip', 'application/zip');
          zm = (bn(r.index.length) + 'টি বইয়ের প্যাক ZIP তৈরি হয়েছে (' + fmtBytes(r.zip.length) + ')।' + (r.skipped.length ? ' বাদ পড়েছে: ' + r.skipped.join(' | ') : ''));
        }
      } catch (e) { zm = 'ZIP তৈরি করা যায়নি: ' + (e && e.message || e); }
      S.p.busy = false; render(true); if (zm) admMsg(zm);
    } else if (a === 'admPackRm') { await W.db.packs.remove(d.id); W.search.resetCache(); await packLoad(); render(true); toast('সরানো হয়েছে'); }
    else if (a === 'admPackSync') {
      pkMsg('বই খোঁজা হচ্ছে…');
      var s = await W.packs.sync();
      await packLoad(); render(true);
      pkMsg(s.none ? 'হোস্ট করা কোনো বুক প্যাক পাওয়া যায়নি (books/ ফোল্ডার নেই)।' : s.offline ? s.error : (bn(s.added) + 'টি নতুন, ' + bn(s.updated) + 'টি হালনাগাদ, ' + bn(s.same) + 'টি আগের মতোই।' + (s.errors && s.errors.length ? ' সমস্যা: ' + s.errors.join('; ') : '')));
    }
  }
  async function packFiles(files) {
    var ok = 0, bad = [];
    for (var i = 0; i < files.length; i++) {
      var f = files[i], r;
      if (f.size > 25 * 1024 * 1024) { bad.push(f.name + ': ফাইল অনেক বড়'); continue; }
      try { r = await W.packs.importText(await f.text()); } catch (e) { r = { ok: false, error: 'ফাইল পড়া যায়নি' }; }
      if (r.ok) ok++; else bad.push(f.name + ': ' + r.error);
    }
    await packLoad(); render(true);
    pkMsg(bn(ok) + 'টি বুক প্যাক ইমপোর্ট হয়েছে।' + (bad.length ? ' সমস্যা: ' + bad.join('; ') : ''));
  }
  async function bookSearch(f) {
    var q = f.elements.q.value.trim(); if (!q) return;
    S.p.bsq = q; S.p.bsc = f.elements.cls.value; S.p.bsd = !!f.elements.dis.checked;
    S.p.bsr = { busy: true }; render(true);
    var r = await W.search.search(q, { classNum: S.p.bsc ? Number(S.p.bsc) : 0, includeDisabled: S.p.bsd });
    S.p.bsr = r; render(true);
  }
  /* ছাত্রের সেটিংসে ছোট কার্ড: আনা বইয়ের সংখ্যা ও হালনাগাদ বোতাম */
  function packCard() {
    if (PK.n === null) packCount().then(function () { if (S.view === 'settings') render(true); });
    var st = ls.get('packSync', null), n = (PK.n == null ? '…' : PK.n);
    return '<section class="card" style="display:grid;gap:6px"><h2 style="font-size:1.1rem">বইয়ের তথ্য (Ask Your Book)</h2>' +
      '<div class="muted small">এই ফোনে ' + (n === '…' ? '…' : bn(n)) + 'টি বইয়ের সূচি আছে। ইন্টারনেট থাকলে অ্যাপ নিজেই নতুন বই নামিয়ে নেয়।' + (st ? ' শেষ চেষ্টা: ' + fmtDate(st.at) + (st.none ? ' (এখনো কোনো বই হোস্ট করা নেই)' : '') : '') + '</div>' +
      '<button class="btn ghost block" data-a="packSyncNow">এখনই হালনাগাদ করো</button></section>';
  }
  async function packSyncNow() {
    toast('হালনাগাদ হচ্ছে…');
    var s = await W.packs.sync(); await packCount(); render(true);
    toast(s.none ? 'এখনো কোনো বই হোস্ট করা নেই' : s.offline ? 'ইন্টারনেট নেই' : (bn(s.added + s.updated) + 'টি বই হালনাগাদ হয়েছে'));
  }
  var PK = { n: null };
  async function packCount() { try { PK.n = (await W.db.packs.list()).length; } catch (e) { PK.n = 0; } }

  /* ================= AI ASK YOUR BOOK — ধাপ D: ছাত্রের চ্যাট ================= */
  var AK = { lib: null, cls: '', subj: '', book: '', chap: '', fmt: 'simple', lang: 'bn', msgs: null, busy: false, draft: '' };
  function akLoadHist() {
    if (AK.msgs) return;
    var h = ls.get('askHist', []); AK.msgs = Array.isArray(h) ? h.filter(function (m) { return m && typeof m.q === 'string' && m.res; }).slice(-30) : [];
  }
  function akSlimRes(r) {
    var o = JSON.parse(JSON.stringify(r || {}));
    delete o.searched;
    if (o.passages) o.passages = o.passages.slice(0, 5).map(function (c) { return { bookName: c.bookName, chapter: c.chapter, page: c.page, pdfId: c.pdfId, packId: c.packId, className: c.className, subjectName: c.subjectName, text: String(c.text || '').slice(0, 400) }; });
    if (o.closest) o.closest = o.closest.slice(0, 2).map(function (h) { var c = h.chunk || h; return { bookName: c.bookName, chapter: c.chapter, page: c.page, pdfId: c.pdfId, packId: c.packId, text: String(c.text || '').slice(0, 300) }; });
    return o;
  }
  function akSave() { ls.set('askHist', (AK.msgs || []).filter(function (m) { return !m.pending; }).slice(-30).map(function (m) { return { q: m.q, fmt: m.fmt, at: m.at, res: m.res }; })); }
  async function akLib() {
    try {
      var all = await W.search.eligible({}), by = {};
      all.forEach(function (c) {
        var b = by[c.pdfId] || (by[c.pdfId] = { key: c.pdfId, name: c.bookName || '', classNum: c.classNum || 0, subjectName: c.subjectName || '', chapters: [] });
        if (c.chapter && b.chapters.indexOf(c.chapter) < 0) b.chapters.push(c.chapter);
      });
      AK.lib = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return a.classNum - b.classNum || a.subjectName.localeCompare(b.subjectName) || a.name.localeCompare(b.name); });
    } catch (e) { AK.lib = []; }
  }
  function akOpts(list, cur, label) { return '<option value="">' + label + '</option>' + list.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(cur) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); }
  function akCite(c) {
    var label = (c.book || c.bookName || '') + (c.chapter ? ' · ' + c.chapter : '') + ' · পাতা ' + bn(c.page);
    return '<div class="row" style="gap:8px;flex-wrap:wrap"><span class="grow small">' + (c.n ? '<b>[' + bn(c.n) + ']</b> ' : '') + esc(label) + '</span>' + mini('পাতা ' + bn(c.page) + ' খোলো', 'aria-label="বইয়ের পাতা ' + bn(c.page) + ' খোলো" data-a="askOpen" data-pdf="' + esc(c.pdfId || '') + '" data-pack="' + esc(c.packId || '') + '" data-page="' + esc(c.page) + '" data-name="' + esc(c.book || c.bookName || '') + '"') + '</div>';
  }
  function akMsg(m, i) {
    var r = m.res, h = '<div class="card" style="background:var(--primary-soft,var(--surface));justify-self:end;max-width:88%;min-width:0;overflow-wrap:anywhere"><b class="small">তুমি</b><div style="white-space:pre-wrap">' + esc(m.q) + '</div></div>';
    if (m.pending) return h + '<div class="card muted" role="status">বইয়ে খোঁজা হচ্ছে… <span class="small">(AI-র উত্তর আসতে একটু সময় লাগতে পারে)</span></div>';
    var b = '<div class="card" style="display:grid;gap:8px;max-width:96%;min-width:0;overflow-wrap:anywhere">';
    if (r.ok === false) b += '<div class="notice warn-t">' + esc(r.error || 'কিছু ভুল হয়েছে।') + '</div>';
    else if (r.found === false) {
      b += '<div class="notice warn-t"><b>' + esc(r.message || W.ai.NOT_FOUND) + '</b></div><div class="muted small">অন্য শব্দে লিখে বা অধ্যায়/বই বদলে আবার চেষ্টা করো।</div>';
      if (r.closest && r.closest.length) b += '<details><summary class="small">কাছাকাছি অংশ (মিল কম — এগুলো উত্তর নয়)</summary>' + r.closest.map(function (h) { var c = h.chunk || h; return '<div class="small" style="margin-top:6px">' + esc(String(c.text).slice(0, 200)) + '…</div>' + akCite(c); }).join('') + '</details>';
    } else if (r.mode === 'search') {
      b += '<div class="notice">' + esc(r.note || '') + '</div><b class="small">বইয়ে পাওয়া অংশ (হুবহু বই থেকে)</b>' + (r.passages || []).slice(0, 3).map(function (c) { return '<div style="display:grid;gap:4px;border-top:1px solid var(--border);padding-top:6px"><div class="small" style="white-space:pre-wrap">' + esc(c.text) + '</div>' + akCite(c) + '</div>'; }).join('');
    } else {
      b += '<div><b class="small">📘 বই থেকে</b><div style="white-space:pre-wrap;margin-top:4px">' + esc(r.bookAnswer) + '</div></div>' +
        (r.lowGrounding ? '<div class="notice warn-t small">⚠ এই উত্তরের কিছু শব্দ বইয়ের অংশে মেলেনি। নিচের পাতাটি খুলে নিজে মিলিয়ে নাও।</div>' : '') +
        '<div style="display:grid;gap:6px"><b class="small">সূত্র</b>' + r.citations.map(akCite).join('') + '</div>' +
        (r.extra ? '<div style="border-left:3px solid var(--border);padding-left:10px"><b class="small">💡 বাড়তি ব্যাখ্যা (বইয়ের অংশ নয়, AI-র সাধারণ জ্ঞান)</b><div class="small" style="white-space:pre-wrap">' + esc(r.extra) + '</div></div>' : '');
    }
    var fu = (r.followups || []).map(function (f, j) { return '<button class="mini" data-a="askFu" data-i="' + i + '" data-j="' + j + '">' + esc(f) + '</button>'; }).join('');
    if (fu) b += '<div class="row" style="flex-wrap:wrap;gap:6px">' + fu + '</div>';
    if (r.found !== false && r.ok !== false) b += '<div class="row">' + mini('কপি করো', 'data-a="askCopy" data-i="' + i + '"') + '</div>';
    return h + b + '</div>';
  }
  V.ask = function () {
    akLoadHist();
    if (!AK.lib) { akLoad(); return { title: 'বইকে জিজ্ঞাসা করো', sub: 'Ask Your Book', back: true, html: '<div class="empty"><span>বইয়ের তালিকা দেখা হচ্ছে…</span></div>' }; }
    var lib = AK.lib, cl = W.ai.cfg();
    if (!lib.length) return { title: 'বইকে জিজ্ঞাসা করো', sub: 'Ask Your Book', back: true, html: empty('book', 'এখনো কোনো বই চালু নেই', 'অ্যাডমিন বই যোগ করে AI-র জন্য চালু করলে এখানে বেছে প্রশ্ন করতে পারবে। ইন্টারনেট থাকলে “সেটিংস”-এ গিয়ে “এখনই হালনাগাদ করো” চাপো।') + '<button class="btn ghost block" data-a="packSyncNow">এখনই হালনাগাদ করো</button>' };
    var classes = [], seen = {}; lib.forEach(function (b) { if (!seen[b.classNum]) { seen[b.classNum] = 1; classes.push([b.classNum, b.classNum ? 'ক্লাস ' + bn(b.classNum) : 'ক্লাস ঠিক করা নেই']); } });
    var inCls = lib.filter(function (b) { return !AK.cls || String(b.classNum) === String(AK.cls); });
    var subjects = [], s2 = {}; inCls.forEach(function (b) { if (!s2[b.subjectName]) { s2[b.subjectName] = 1; subjects.push([b.subjectName, b.subjectName]); } });
    var books = inCls.filter(function (b) { return !AK.subj || b.subjectName === AK.subj; });
    var cur = lib.filter(function (b) { return b.key === AK.book; })[0];
    var chs = cur ? cur.chapters.map(function (c) { return [c, c]; }) : [];
    var h = '<div class="notice small">উত্তর শুধু নির্বাচিত বই থেকে আসে, পাতার সূত্রসহ। বইয়ে না থাকলে অ্যাপ সেটাই বলবে। AI ব্যবহার করতে ইন্টারনেট লাগে; ' + (cl.ready ? '' : '<b>এখন AI চালু নেই — শুধু বইয়ে পাওয়া অংশ দেখাবে।</b> ') + 'প্রশ্নে নিজের নাম/ফোন নম্বর লিখো না।</div>' +
      '<details class="card"' + ((AK.selOpen === undefined ? !AK.msgs.length : AK.selOpen) ? ' open' : '') + '><summary><b>বই বাছাই</b> <span class="muted small">' + esc((AK.cls ? 'ক্লাস ' + bn(AK.cls) : 'সব ক্লাস') + ' · ' + (AK.subj || 'সব বিষয়') + ' · ' + (cur ? cur.name : 'সব বই') + (AK.chap ? ' · ' + AK.chap : '') + ' · ' + W.ai.FORMATS[AK.fmt]) + '</span></summary><div class="sel-grid" style="margin-top:8px">' +
      '<div class="field"><label for="ak-c">ক্লাস</label><select id="ak-c" data-ch="askSel" data-k="cls">' + akOpts(classes, AK.cls, 'সব ক্লাস') + '</select></div>' +
      '<div class="field"><label for="ak-s">বিষয়</label><select id="ak-s" data-ch="askSel" data-k="subj">' + akOpts(subjects, AK.subj, 'সব বিষয়') + '</select></div>' +
      '<div class="field"><label for="ak-b">বই</label><select id="ak-b" data-ch="askSel" data-k="book">' + akOpts(books.map(function (b) { return [b.key, b.name]; }), AK.book, 'সব বই') + '</select></div>' +
      '<div class="field"><label for="ak-h">অধ্যায় (ঐচ্ছিক)</label><select id="ak-h" data-ch="askSel" data-k="chap"' + (cur ? '' : ' disabled') + '>' + akOpts(chs, AK.chap, 'পুরো বই') + '</select></div>' +
      '<div class="field"><label for="ak-f">উত্তরের ধরন</label><select id="ak-f" data-ch="askSel" data-k="fmt">' + akOpts(Object.keys(W.ai.FORMATS).map(function (k) { return [k, W.ai.FORMATS[k]]; }), AK.fmt, 'সহজ') .replace('<option value="">সহজ</option>', '') + '</select></div>' +
      '<div class="field"><label for="ak-l">ভাষা</label><select id="ak-l" data-ch="askSel" data-k="lang"><option value="bn"' + (AK.lang === 'bn' ? ' selected' : '') + '>বাংলা</option><option value="en"' + (AK.lang === 'en' ? ' selected' : '') + '>English</option></select></div></div></details>';
    h += '<div id="ak-chat" style="display:grid;gap:10px" aria-live="polite">' + (AK.msgs.length ? AK.msgs.map(akMsg).join('') : '<div class="muted small" style="text-align:center;padding:12px">প্রশ্ন লিখে পাঠাও। যেমন: “আলোর প্রতিফলনের নিয়ম কী?”</div>') + '</div>';
    h += '<form class="form" data-f="askQ" style="position:sticky;bottom:8px;background:var(--bg);padding:8px 0"><div class="row" style="gap:8px"><input id="ak-q" name="q" type="text" maxlength="500" autocomplete="off" placeholder="তোমার প্রশ্ন লেখো…" aria-label="প্রশ্ন" class="grow" style="border:1px solid var(--border);background:var(--bg);color:var(--fg);border-radius:14px;padding:12px 14px;min-width:0"' + (AK.busy ? ' disabled' : '') + ' value="' + esc(AK.draft) + '"><button class="btn" type="submit"' + (AK.busy ? ' disabled' : '') + '>' + (AK.busy ? 'অপেক্ষা…' : 'পাঠাও') + '</button></div></form>' +
      (AK.msgs.length ? '<div class="row"><button class="mini dng" data-a="askClear">সব চ্যাট মুছে ফেলো</button><span class="muted small grow" style="text-align:right">ইতিহাস শুধু এই ফোনে থাকে</span></div>' : '');
    return { title: 'বইকে জিজ্ঞাসা করো', sub: 'Ask Your Book', back: true, html: h };
  };
  async function akLoad() { if (AK.loading) return; AK.loading = true; await akLoadLib(); AK.loading = false; if (S.view === 'ask') render(true); }
  function akLoadLib() { return akLib(); }
  function akScroll() { var el = $('ak-chat'); if (el && el.lastElementChild && el.lastElementChild.scrollIntoView) el.lastElementChild.scrollIntoView({ block: 'end' }); }
  async function akSend(q) {
    q = String(q || '').trim(); if (!q || AK.busy) return;
    if (q.length > 500) { toast('প্রশ্ন একটু ছোট করো'); return; }
    akLoadHist(); AK.busy = true; AK.draft = ''; AK.selOpen = false;
    var hist = AK.msgs.filter(function (m) { return m.res && m.res.mode === 'ai'; }).slice(-3).map(function (m) { return { q: m.q, a: String(m.res.bookAnswer || '').slice(0, 500) }; });
    var m = { q: q, fmt: AK.fmt, at: Date.now(), pending: true, res: null }; AK.msgs.push(m);
    if (S.view === 'ask') { render(true); akScroll(); }
    var cur = (AK.lib || []).filter(function (b) { return b.key === AK.book; })[0], res;
    try {
      res = await W.ai.ask({ question: q, classNum: AK.cls ? Number(AK.cls) : 0, subjectName: AK.subj, bookKey: AK.book, chapter: AK.chap, format: AK.fmt, lang: AK.lang, history: hist });
    } catch (e) { res = { ok: false, error: 'কিছু ভুল হয়েছে। আবার চেষ্টা করো।' }; }
    m.pending = false; m.res = akSlimRes(res); AK.busy = false; akSave();
    if (S.view === 'ask') { render(true); akScroll(); }
  }
  function akAction(a, d) {
    if (a === 'askClear') { AK.msgs = []; ls.set('askHist', []); render(true); toast('চ্যাট মুছে ফেলা হয়েছে'); }
    else if (a === 'askFu') { var m = AK.msgs[+d.i], f = m && m.res && m.res.followups && m.res.followups[+d.j]; if (f) akSend(f); }
    else if (a === 'askCopy') {
      var m2 = AK.msgs[+d.i]; if (!m2 || !m2.res) return; var r = m2.res;
      var txt = 'প্রশ্ন: ' + m2.q + '\n\n' + (r.bookAnswer || '') + (r.citations && r.citations.length ? '\n\nসূত্র:\n' + r.citations.map(function (c) { return '[' + bn(c.n) + '] ' + c.book + (c.chapter ? ', ' + c.chapter : '') + ', পাতা ' + bn(c.page); }).join('\n') : '') + (r.extra ? '\n\nবাড়তি ব্যাখ্যা (বইয়ের অংশ নয়): ' + r.extra : '');
      try { navigator.clipboard.writeText(txt).then(function () { toast('কপি হয়েছে'); }, function () { toast('কপি করা যায়নি'); }); } catch (e) { toast('কপি করা যায়নি'); }
    } else if (a === 'askOpen') {
      var page = parseInt(d.page, 10) || 1;
      if (d.pdf && D.pdfs.some(function (f) { return f.id === d.pdf; })) { go('pdfView', { id: d.pdf, page: page }); return; }
      if (d.pack) {
        W.db.packs.get(d.pack).then(function (meta) {
          if (meta && meta.pdf) go('pdfView', { pack: d.pack, url: meta.pdf, name: meta.name, page: page });
          else toast('এই বইয়ের PDF এই ফোনে নেই। বইয়ের পাতা ' + bn(page) + ' দেখো।');
        });
        return;
      }
      toast('এই বইয়ের PDF এই ফোনে নেই। বইয়ের পাতা ' + bn(page) + ' দেখো।');
    }
  }
  function akChange(t) {
    var k = t.dataset.k; if (!k) return;
    AK[k] = t.value; AK.selOpen = true;
    if (k === 'cls') { AK.subj = ''; AK.book = ''; AK.chap = ''; } else if (k === 'subj') { AK.book = ''; AK.chap = ''; } else if (k === 'book') AK.chap = '';
    var q = $('ak-q'); if (q) AK.draft = q.value;
    render(true);
  }

  /* ---------- রেন্ডার ---------- */
  async function render(keepScroll) {
    if (S.view !== 'pdfView' && S.pdfDoc) {
      S.pdfTok++;
      try { S.pdfDoc.destroy(); } catch (e) { /* ignore */ }
      S.pdfDoc = null;
    }
    if (S.admin) { if (W.auth.sessionValid()) W.auth.sessionTouch(); else { S.admin = false; toast('নিষ্ক্রিয় থাকায় লগআউট হয়েছে'); } }
    if (S.view === 'admin' && S.admin) { try { S.stats = await W.db.stats(); } catch (e) { S.stats = null; } }
    var openIdx = [];
    if (keepScroll === true && typeof document.querySelectorAll === 'function') {
      [].forEach.call(document.querySelectorAll('.qa details'), function (x, i) { if (x.open) openIdx.push(i); });
    }
    var r = (V[S.view] || V.home)();
    $('top').hidden = !!r.bare;
    $('nav').hidden = !!r.bare;
    if (!r.bare) { topbar(r); renderNav(); }
    $('app').innerHTML = '<div class="view' + (keepScroll === true ? ' still' : '') + '">' + r.html + '</div>';
    if (openIdx.length) [].forEach.call(document.querySelectorAll('.qa details'), function (x, i) { if (openIdx.indexOf(i) >= 0) x.open = true; });
    if (keepScroll !== true) window.scrollTo(0, 0);
    if (S.view === 'pdfView' && keepScroll !== true) startPdfView();
    if (S.view === 'settings' && keepScroll !== true) pwaCheck().then(function () { if (S.view === 'settings') render(true); });
  }

  /* ---------- MCQ অনুশীলন ---------- */
  function shuffled(a) {
    var r = a.slice();
    for (var i = r.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = r[i]; r[i] = r[j]; r[j] = t; }
    return r;
  }
  function startPractice(chid, replace, base, partial) {
    var all = base || items(D.mcqs, chid);
    if (!all.length) { toast('অনুশীলনের জন্য কোনো MCQ নেই'); return; }
    var cfg = mcqCfg();
    var qs = cfg.shuffle ? shuffled(all).map(function (q) { return Object.assign({}, q, { options: shuffled(q.options) }); }) : all;
    S.pr = { chid: chid, base: all, qs: qs, i: 0, picked: null, score: 0, answers: [], mode: cfg.mode, partial: !!partial };
    go('practice', { id: chid }, { replace: !!replace });
  }
  function recordAnswer(pr) {
    var q = pr.qs[pr.i], opt = q.options[pr.picked], ok = opt === q.answer;
    if (ok) pr.score++;
    pr.answers.push({ qid: q.id, picked: opt, correct: ok });
  }
  function pick(i) {
    var pr = S.pr;
    if (!pr) return;
    if (pr.mode === 'exam') { pr.picked = i; render(true); return; }
    if (pr.picked !== null) return;
    pr.picked = i;
    recordAnswer(pr);
    render(true);
  }
  function nextQ() {
    var pr = S.pr;
    if (pr.picked === null) { toast('আগে একটি উত্তর বেছে নাও'); return; }
    if (pr.mode === 'exam') recordAnswer(pr);
    if (pr.i + 1 < pr.qs.length) { pr.i++; pr.picked = null; render(); return; }
    var p = prog(pr.chid);
    p.history = (p.history || []).concat([{ at: Date.now(), score: pr.score, total: pr.qs.length, mode: pr.mode, partial: !!pr.partial }]).slice(-20);
    if (!pr.partial) {
      p.mcqBest = Math.max(p.mcqBest || 0, pr.score);
      p.mcqTotal = pr.qs.length;
      p.mcqAttempts = (p.mcqAttempts || 0) + 1;
    }
    p.lastOpened = Date.now();
    savePg(p);
    markToday();
    S.view = 'result';
    render();
  }

  /* ---------- ক্লিক ও ফর্ম ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-a]');
    if (!t) return;
    var a = t.dataset.a, d = t.dataset;
    if (a.indexOf('pdf') === 0) { pdfAction(a, d); return; }
    if (a.indexOf('ask') === 0) { akAction(a, d); return; }
    if (a.indexOf('pwa') === 0) { pwaAction(a); return; }
    if (a.indexOf('adm') === 0) { adminAction(a, d); return; }
    switch (a) {
      case 'go': closeSheet(); go(d.v, { id: d.id, tab: d.tab, type: d.type }, { top: d.top === '1', replace: d.replace === '1' }); break;
      case 'filter': S.p.filter = d.f; render(true); break;
      case 'fs':
        var nf = Math.max(14, Math.min(22, ls.get('fs', 16) + (d.d === '1' ? 1 : -1)));
        ls.set('fs', nf); applyFont(nf); toast('লেখার আকার: ' + bn(nf)); break;
      case 'resetAsk': S.p.confirmReset = true; render(true); break;
      case 'resetNo': S.p.confirmReset = false; render(true); break;
      case 'resetYes':
        W.db.clear('progress').then(function () { D.progress = []; ls.set('days', []); S.p.confirmReset = false; toast('অগ্রগতি মুছে ফেলা হয়েছে'); render(true); });
        break;
      case 'back': back(); break;
      case 'theme': setTheme(isDark() ? 'light' : 'dark'); break;
      case 'setTheme': setTheme(d.t); break;
      case 'fav': toggleBm('chapter', d.id); break;
      case 'bm': toggleBm(d.k, d.id); break;
      case 'tab': S.p.tab = d.tab; render(); break;
      case 'notesDone': var p = prog(d.id); p.notesRead = !p.notesRead; p.lastOpened = Date.now(); savePg(p); markToday(); toast(p.notesRead ? 'পড়া শেষ হিসেবে চিহ্নিত হয়েছে' : 'চিহ্ন সরানো হয়েছে'); render(true); break;
      case 'start': startPractice(d.id); break;
      case 'pick': pick(+d.i); break;
      case 'next': nextQ(); break;
      case 'retry': startPractice(S.pr.chid, true, S.pr.base, S.pr.partial); break;
      case 'startBm': startPractice(d.id, false, items(D.mcqs, d.id).filter(function (q) { return isBm(bmId('mcq', q.id)); }), true); break;
      case 'startWrong':
        var wr = S.pr.answers.filter(function (x) { return !x.correct; }).map(function (x) { return S.pr.base.find(function (q) { return q.id === x.qid; }); }).filter(Boolean);
        startPractice(S.pr.chid, true, wr, true); break;
      case 'mcqCfg':
        var mc0 = mcqCfg();
        if (d.k === 'mode') mc0.mode = d.v; else mc0.shuffle = !mc0.shuffle;
        ls.set('mcqCfg', mc0); render(true); break;
      case 'jump':
        var el = document.getElementById('note-' + d.i);
        if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        break;
      case 'expand':
        if (typeof document.querySelectorAll === 'function') [].forEach.call(document.querySelectorAll('.qa details'), function (x) { x.open = d.open === '1'; });
        break;
      case 'backToChapter': go('chapter', { id: S.pr.chid, tab: 'mcq' }, { replace: true }); break;
      case 'sheet': openSheet(); break;
      case 'sheetClose': closeSheet(); break;
      case 'welcomeDone': ls.set('welcomed', true); go('home', {}, { top: true }); break;
      case 'welcomeAgain': S.view = 'welcome'; S.stack = []; render(); break;
      case 'homeToggle': var hc = homeCfg(); hc[d.k] = !hc[d.k]; ls.set('home', hc); render(true); break;
      case 'packSyncNow': packSyncNow(); break;
      case 'pwRecoverToggle': S.p.recover = !S.p.recover; render(true); break;
      case 'logout': S.admin = false; W.auth.sessionEnd(); S.stack = []; toast('লগআউট হয়েছে'); go('admin', {}, { top: true }); break;
      case 'pwToggle':
        var pi = $(d.t);
        if (pi) { var show = pi.type === 'password'; pi.type = show ? 'text' : 'password'; if (t.setAttribute) { t.setAttribute('aria-pressed', show ? 'true' : 'false'); t.classList.toggle('on', show); } }
        break;
    }
  });

  document.addEventListener('submit', function (e) {
    var f = e.target.closest('form[data-f]');
    if (!f) return;
    e.preventDefault();
    var kind = f.dataset.f;
    if (/^(addClass|renameClass|renameSubject|renameChapter|addSubject|addChapter|saveItem|savePdf)$/.test(kind)) { adminSubmit(f, kind); return; }
    if (kind === 'brandText') { if (S.admin) brandSubmit(f); return; }
    if (kind === 'saveBook') { if (S.admin) bookSave(f); return; }
    if (kind === 'bkSearch') { if (S.admin) bookSearch(f); return; }
    if (kind === 'askQ') { var qi = f.elements.q; var qv = qi.value; qi.value = ''; akSend(qv); return; }
    if (kind === 'aiCfg') { if (S.admin) aiSave(f); return; }
    if (kind === 'aiUsage') {
      if (!S.admin) return; var tkv = f.elements.tk.value; f.elements.tk.value = ''; S.p.aiRemote = 'দেখা হচ্ছে…'; render(true);
      W.ai.remoteUsage(W.ai.cfg().proxyUrl, tkv).then(function (r) { S.p.aiRemote = r.ok ? ('আজ (' + r.day + ') সব ছাত্র মিলিয়ে ' + bn(r.total) + 'টি অনুরোধ, দৈনিক সীমা ' + bn(r.cap) + (r.durable ? '' : '। ⚠ KV নেই, তাই এই সংখ্যা সার্ভার রিস্টার্টে শূন্য হতে পারে')) : '✘ ' + r.error; if (S.view === 'adminBooks') render(true); });
      return;
    }
    if (kind === 'search') {
      var q = f.elements.q.value.trim();
      if (q) go('search', { q: q });
    } else if (kind === 'login') {
      var lb = f.querySelector ? f.querySelector('button[type=submit]') : null; if (lb) lb.disabled = true;
      W.auth.login(f.elements.un.value, f.elements.pw.value).then(function (r) {
        if (r.ok) { S.admin = true; toast('স্বাগতম, অ্যাডমিন'); render(); }
        else { if (lb) lb.disabled = false; $('login-err').textContent = r.error; f.elements.pw.value = ''; }
      });
    } else if (kind === 'recover') {
      var rb = f.querySelector ? f.querySelector('button[type=submit]') : null; if (rb) rb.disabled = true;
      W.auth.recover(f.elements.rc.value, f.elements.rn.value).then(function (r) {
        if (r.ok) { S.admin = true; S.p.recover = false; toast('নতুন পাসওয়ার্ড বসেছে'); render(); }
        else { if (rb) rb.disabled = false; $('rc-err').textContent = r.error; f.elements.rc.value = ''; }
      });
    } else if (kind === 'chpw') {
      var np = f.elements.np.value;
      if (np !== f.elements.np2.value) { $('pw-err').textContent = 'নতুন পাসওয়ার্ড দুটি মিলছে না।'; return; }
      W.auth.change(f.elements.op.value, np).then(function (r) {
        if (r.ok) { toast('পাসওয়ার্ড বদলানো হয়েছে'); render(); } else { $('pw-err').textContent = r.error; }
      });
    }
  });

  document.addEventListener('input', function (e) {
    var tg = e.target;
    if (tg && tg.dataset && tg.dataset.live === 'paste') {
      S.p.pasteText = tg.value;
      if (tg.value.length < 400000) ls.set('pasteDraft', tg.value);
      return;
    }
    if (tg && tg.dataset && tg.dataset.live) {
      S.p.q = tg.value;
      var isAdm = tg.dataset.live === 'admPdfQ', box = $(isAdm ? 'adm-pdf-list' : 'pdf-list');
      if (box) box.innerHTML = isAdm ? admPdfRows() : pdfRowsHtml(libList());
      return;
    }
    if (e.target && e.target.id === 'fs') {
      var v = +e.target.value;
      ls.set('fs', v);
      applyFont(v);
      var s = e.target.nextElementSibling;
      if (s) s.textContent = 'এখন: ' + bn(v) + ' px — নোট পড়তে সুবিধামতো বদলে নাও।';
    }
  });

  /* ---------- চালু ---------- */
  async function boot() {
    try {
      $('splash-logo').innerHTML = logo(96);
      applyFont(ls.get('fs', 16));
      var th = ls.get('theme', 'auto');
      if (th === 'light' || th === 'dark') applyTheme(th);
      await W.db.init();
      await refresh();
      applyBrand();
      S.admin = W.auth.sessionValid();
      pwaInit();
      packCount();
      if (!window.__PREVIEW__ && navigator.onLine !== false) setTimeout(function () { W.packs.sync().then(function (r) { if (r && (r.added || r.updated)) { toast(bn(r.added + r.updated) + 'টি বইয়ের তথ্য হালনাগাদ হয়েছে'); packCount(); } }).catch(function () { /* ঠিক আছে */ }); }, 3000);
      if (!ls.get('welcomed', false)) S.view = 'welcome';
      await render();
      if (!window.__PREVIEW__ && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
        navigator.serviceWorker.register('sw.js').catch(function (err) { console.warn('Service worker চালু হয়নি:', err && err.message); });
      }
    } catch (err) {
      console.error(err);
      $('app').innerHTML = '<div class="card empty"><b>অ্যাপ চালু করা যায়নি</b><span>পেজটি রিফ্রেশ করো। সমস্যা থাকলে ব্রাউজারের সাইট ডেটা মুছে আবার খোলো।</span></div>';
    }
  }
  W.app = { S: S, D: D, go: go, refresh: refresh, render: render };
  boot();
})();
