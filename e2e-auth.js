/* আসল ব্রাউজারে অ্যাডমিন লগইনের পুরো পরীক্ষা। চালাও:
   WSS_INITIAL_PW='প্রথম-পাসওয়ার্ড' node tests/e2e-auth.js   (Playwright লাগে) */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const PW = process.env.WSS_INITIAL_PW; if (!PW) { console.error('WSS_INITIAL_PW দাও'); process.exit(2); }
const root = process.cwd(), U = 'prithwish.admin', NEW = 'MyNew#Pass2026';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); fs.readFile(path.join(root, u === '/' ? 'index.html' : u), (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(u)] || 'text/html' }); r.end(d); }); }).listen(8771, async () => {
  let fails = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) fails++; };
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await ctx.route(/cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load/.test(m.text())) errs.push(m.text()); });
  const txt = async () => await p.evaluate(() => document.getElementById('app').innerText);
  const wait = ms => p.waitForTimeout(ms);
  const open = async () => { await p.goto('http://localhost:8771/'); await p.waitForSelector('#app *'); await wait(1500); };
  const login = async (u, pw) => { await p.fill('#un', u); await p.fill('#pw', pw); await p.click('form[data-f=login] button[type=submit]'); await wait(1200); };
  await open();
  await p.evaluate(() => localStorage.setItem('wss.welcomed', 'true')); await open();
  // admin entry: আরও → অ্যাডমিন প্যানেল
  await p.click('#nav [data-a=sheet]'); await wait(300);
  await p.click('.sheet [data-v=admin]'); await wait(500);
  ok(!!(await p.$('#un')) && !!(await p.$('#pw')), 'login page opens from More menu with username + password fields');
  await p.screenshot({ path: '/tmp/auth-login.png' });
  // 2 wrong
  await login(U, 'wrong-password'); ok(/ভুল/.test(await p.evaluate(() => document.getElementById('login-err').innerText)), 'wrong password shows clear error');
  ok(!!(await p.$('#un')), 'still on login page after wrong password');
  await login('nobody', PW); ok(/ভুল/.test(await p.evaluate(() => document.getElementById('login-err').innerText)), 'wrong username shows error');
  // visibility toggle
  await p.fill('#pw', 'abc'); ok(await p.evaluate(() => document.getElementById('pw').type) === 'password', 'password hidden by default');
  await p.click('[data-t=pw]'); ok(await p.evaluate(() => document.getElementById('pw').type) === 'text', 'toggle shows password');
  await p.click('[data-t=pw]'); ok(await p.evaluate(() => document.getElementById('pw').type) === 'password', 'toggle hides password again');
  // 1/2 correct login
  await login(U, PW); const t1 = await txt();
  ok(/ড্যাশবোর্ড/.test(t1) && /Prithwish Bhusan Mahato \(96\)/.test(t1), 'correct credentials open the Admin Dashboard');
  ok(/প্রথমে নিজের পাসওয়ার্ড বানাও/.test(t1), 'warning to change the initial password is shown');
  ok(/prithwish\.admin/.test(t1) && /Super Administrator/.test(t1), 'account name/username/role shown');
  await p.screenshot({ path: '/tmp/auth-dash.png' });
  // 8 all admin sections
  const secs = [['adminContent', /ক্লাস|বিষয়/], ['adminPdfs', /PDF/], ['adminImport', /JSON/], ['adminPaste', /JSON/], ['adminTheme', /রং|থিম/], ['adminBackup', /ব্যাকআপ/]];
  for (const [v, re] of secs) {
    await p.evaluate(x => WSS.app.go(x, {}, { top: true }), v); await wait(400);
    const t = await txt(); ok(re.test(t) && !(await p.$('#un')), 'admin section opens: ' + v);
  }
  // content CRUD reachable: add class form on content page
  await p.evaluate(() => WSS.app.go('adminContent', {}, { top: true })); await wait(300);
  ok(/নোট|চ্যাপ্টার|অধ্যায়/.test(await txt()), 'content management lists structure');
  // 9 refresh keeps session
  await open(); await p.click('#nav [data-a=sheet]'); await wait(300); await p.click('.sheet [data-v=admin]'); await wait(700);
  ok(/ড্যাশবোর্ড/.test(await txt()), 'after refresh the admin session is still active (same tab)');
  // 4 logout
  await p.click('[data-a=logout]'); await wait(500);
  ok(!!(await p.$('#un')), 'logout returns to login page');
  await p.evaluate(() => WSS.app.go('adminTheme', {}, { top: true })); await wait(300);
  ok(!!(await p.$('#un')), 'protected route shows login after logout');
  await open(); await p.click('#nav [data-a=sheet]'); await wait(300); await p.click('.sheet [data-v=admin]'); await wait(500);
  ok(!!(await p.$('#un')), 'after logout + refresh still logged out');
  // 5 login again
  await login(U, PW); ok(/ড্যাশবোর্ড/.test(await txt()), 'login again works');
  // 6 change password: validation
  const chpw = async (o, n, n2) => { await p.fill('#op', o); await p.fill('#np', n); await p.fill('#np2', n2); await p.click('form[data-f=chpw] button[type=submit]'); await wait(1500); };
  await chpw('wrong', NEW, NEW); ok(/বর্তমান পাসওয়ার্ড ভুল/.test(await p.evaluate(() => document.getElementById('pw-err').innerText)), 'change: wrong current password refused');
  await chpw(PW, NEW, 'different'); ok(/মিলছে না/.test(await p.evaluate(() => document.getElementById('pw-err').innerText)), 'change: mismatch refused');
  await chpw(PW, 'short', 'short'); ok(/৮ অক্ষর/.test(await p.evaluate(() => document.getElementById('pw-err').innerText)), 'change: too short refused');
  await p.click('[data-t=np]'); ok(await p.evaluate(() => document.getElementById('np').type) === 'text', 'change form: visibility toggle works');
  await chpw(PW, NEW, NEW);
  ok(/ড্যাশবোর্ড/.test(await txt()) && !/প্রথম \(অস্থায়ী\) পাসওয়ার্ড/.test(await txt()), 'password changed; initial-password warning gone');
  const stored = await p.evaluate(() => JSON.stringify(localStorage));
  ok(!stored.includes(NEW) && !stored.includes(PW), 'no plain-text password in LocalStorage');
  ok(!(await p.evaluate(() => JSON.stringify(sessionStorage))).includes(NEW), 'no plain-text password in sessionStorage');
  // 7 logout, old fails, new works
  await p.click('[data-a=logout]'); await wait(500);
  await login(U, PW); ok(!!(await p.$('#un')), 'old (initial) password no longer works');
  await login(U, NEW); ok(/ড্যাশবোর্ড/.test(await txt()), 'login with the new password works');
  // new password survives a full reload (stored on this device)
  await p.evaluate(() => sessionStorage.clear()); await open();
  await p.click('#nav [data-a=sheet]'); await wait(300); await p.click('.sheet [data-v=admin]'); await wait(500);
  ok(!!(await p.$('#un')), 'after session cleared, login is required again');
  await login(U, NEW); ok(/ড্যাশবোর্ড/.test(await txt()), 'new password still valid after reload');
  // student side untouched
  await p.evaluate(() => WSS.app.go('home', {}, { top: true })); await wait(300);
  ok(/ক্লাস নির্বাচন করো/.test(await txt()), 'student home still works');
  // lockout
  await p.click('#nav [data-a=sheet]'); await wait(300); await p.click('.sheet [data-v=admin]'); await wait(300);
  await p.click('[data-a=logout]').catch(() => {}); await wait(300);
  await p.evaluate(() => { WSS.app.S.admin = false; WSS.auth.sessionEnd(); WSS.app.go('admin', {}, { top: true }); }); await wait(400);
  for (let i = 0; i < 5; i++) await login(U, 'bad' + i);
  ok(/১ মিনিট|সেকেন্ড/.test(await p.evaluate(() => document.getElementById('login-err').innerText)), 'lock-out message after 5 wrong attempts');
  await login(U, NEW); ok(!!(await p.$('#un')), 'correct password refused while locked');
  // ---- সংকট-মেরামত: পুরোনো সংরক্ষিত অবস্থা, কিবোর্ড অ্যাট্রিবিউট, তালা শেষ, রিকভারি ----
  const RC = process.env.WSS_RECOVERY_CODE;
  await p.evaluate(() => { localStorage.setItem('wss.adminAuth', JSON.stringify({ salt: 'stale', hash: 'f'.repeat(64), changed: 1 })); localStorage.setItem('wss.adminLock', JSON.stringify({ n: 0, until: Date.now() + 9e6 })); sessionStorage.clear(); });
  await open(); await p.click('#nav [data-a=sheet]'); await wait(300); await p.click('.sheet [data-v=admin]'); await wait(500);
  ok(!/সেকেন্ড পরে/.test(await p.evaluate(() => document.getElementById('login-err').innerText)), 'absurd stored lock is not shown/applied after reload');
  ok(await p.evaluate(() => document.getElementById('pw').getAttribute('autocapitalize') === 'none' && document.getElementById('pw').getAttribute('autocorrect') === 'off' && document.getElementById('pw').getAttribute('spellcheck') === 'false'), 'password field disables auto-capitalise/auto-correct');
  await p.click('[data-a=pwToggle]'); ok(await p.evaluate(() => document.getElementById('pw').type) === 'text' && await p.evaluate(() => document.getElementById('pw').getAttribute('autocapitalize')) === 'none', 'still no auto-capitalise while the password is visible');
  await login(U, PW); const t5 = await txt();
  ok(/স্বাগতম, অ্যাডমিন/.test(t5) || /ড্যাশবোর্ড/.test(t5), 'initial password logs in even after stale old-version data (was the lock-out cause)');
  ok(/প্রথমে নিজের পাসওয়ার্ড বানাও/.test(t5) && !!(await p.$('form[data-f=chpw]')), 'first login shows change-password form at the top');
  ok((await p.evaluate(() => (localStorage.getItem('wss.adminLock') || 'null'))) === 'null', 'stale lock cleared from storage');
  // তালা ৬০ সেকেন্ডে শেষ হয় (ঘড়ি এগিয়ে নিয়ে)
  await p.evaluate(() => { WSS.app.S.admin = false; WSS.auth.sessionEnd(); WSS.app.go('admin', {}, { top: true }); }); await wait(400);
  for (let i = 0; i < 5; i++) await login(U, 'bad' + i);
  ok(/সেকেন্ড|মিনিট/.test(await p.evaluate(() => document.getElementById('login-err').innerText)), 'locked after 5 bad attempts');
  await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('wss.adminLock')); l.until = Date.now() - 1; localStorage.setItem('wss.adminLock', JSON.stringify(l)); });
  await login(U, PW); ok(/স্বাগতম, অ্যাডমিন|ড্যাশবোর্ড/.test(await txt()), 'after the lock expires the correct password logs in again');
  if (RC) {
    await p.evaluate(() => { WSS.app.S.admin = false; WSS.auth.sessionEnd(); WSS.app.go('admin', {}, { top: true }); }); await wait(400);
    await p.click('[data-a=pwRecoverToggle]'); await wait(300);
    await p.fill('#rc', 'wrong'); await p.fill('#rn', 'Recovered#Pass99'); await p.click('form[data-f=recover] button[type=submit]'); await wait(1200);
    ok(/মেলেনি/.test(await p.evaluate(() => document.getElementById('rc-err').innerText)), 'wrong recovery code shows an error');
    await p.fill('#rc', RC); await p.fill('#rn', 'Recovered#Pass99'); await p.click('form[data-f=recover] button[type=submit]'); await wait(1500);
    ok(/স্বাগতম, অ্যাডমিন|ড্যাশবোর্ড/.test(await txt()), 'recovery code sets a new password and logs in');
    await p.evaluate(() => { WSS.app.S.admin = false; WSS.auth.sessionEnd(); WSS.app.go('admin', {}, { top: true }); }); await wait(400);
    await login(U, 'Recovered#Pass99'); ok(/স্বাগতম, অ্যাডমিন|ড্যাশবোর্ড/.test(await txt()), 'new password from recovery works on the next login');
    ok(!(await p.evaluate(() => JSON.stringify(localStorage)).then(x => x.includes('Recovered#Pass99') || x.includes(RC))), 'no plain-text password or recovery code in storage');
  }
  console.log('errors:', JSON.stringify(errs.slice(0, 5))); ok(errs.length === 0, 'no page/console errors');
  await b.close(); srv.close(); console.log(fails ? 'AUTH E2E FAILED ' + fails : 'AUTH E2E PASSED'); process.exit(fails ? 1 : 0);
});
