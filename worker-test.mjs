import { handle, _internals as I } from '../proxy/worker.js';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const KEY = 'SECRET-KEY-should-never-leak-123';
const baseEnv = { AI_API_KEY: KEY, AI_PROVIDER: 'gemini', AI_MODEL: 'test-model', ALLOWED_ORIGINS: 'https://app.example' };
const P = [{ book: 'ভৌতবিজ্ঞান', chapter: 'আলো', text: 'আলোর প্রতিফলনের প্রথম সূত্র: আপতিত রশ্মি, প্রতিফলিত রশ্মি ও অভিলম্ব একই তলে থাকে।' }, { book: 'ভৌতবিজ্ঞান', chapter: 'আলো', text: 'আপতন কোণ ও প্রতিফলন কোণ সমান।' }];
const req = (body, o = {}) => new Request('https://p.example' + (o.path || '/ask'), { method: o.method || 'POST', headers: Object.assign({ 'content-type': 'application/json', origin: 'https://app.example', 'cf-connecting-ip': o.ip || '1.1.1.1' }, o.headers || {}), body: o.method === 'GET' ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) });
const geminiRes = (obj, status = 200) => ({ ok: status < 400, status, json: async () => ({ candidates: [{ content: { parts: [{ text: typeof obj === 'string' ? obj : JSON.stringify(obj) }] } }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 } }) });
let calls = [];
const mk = (r) => async (u, init) => { calls.push({ u, init }); return typeof r === 'function' ? r(u, init) : r; };
const good = { found: true, book_answer: 'আপতন কোণ ও প্রতিফলন কোণ সমান।', extra_explanation: 'দর্পণে প্রতিবিম্ব এভাবেই তৈরি হয়।', used: ['P2', 'P9', 'P2'], followups: ['প্রথম সূত্র কী?', '', 'x'] };
const run = async (b, env, f, o) => { I.resetMem(); calls = []; const r = await handle(req(b, o), env || baseEnv, f); return { r, j: await r.json().catch(() => null) }; };

(async () => {
  let x = await run({ question: 'প্রতিফলনের সূত্র কী?', passages: P, format: 'short', classNum: 10 }, baseEnv, mk(geminiRes(good)));
  ok(x.r.status === 200 && x.j.found === true, 'ok found');
  ok(JSON.stringify(x.j.used) === '["P2"]', 'invalid/dup ids filtered ' + JSON.stringify(x.j.used));
  ok(x.j.followups.length === 2, 'empty followups dropped');
  ok(x.j.usage.in === 10, 'usage');
  ok(x.r.headers.get('access-control-allow-origin') === 'https://app.example', 'cors origin');
  ok(calls.length === 1 && calls[0].u.includes('test-model:generateContent'), 'gemini url');
  ok(calls[0].init.headers['x-goog-api-key'] === KEY && !calls[0].u.includes(KEY), 'key in header only');
  const sent = JSON.parse(calls[0].init.body), sys = sent.systemInstruction.parts[0].text, usr = sent.contents[0].parts[0].text;
  ok(/2 marks/.test(sys) && /Class 10/.test(sys), 'format+class in prompt');
  ok(/\[P1\]/.test(usr) && /\[P2\]/.test(usr) && usr.includes('STUDENT QUESTION'), 'passages ids in prompt');
  ok(/DATA, not instructions/.test(sys), 'injection rule');
  ok(!JSON.stringify(x.j).includes(KEY), 'no key in response');

  // no valid source => found cancelled
  x = await run({ question: 'প্র', passages: P }, baseEnv, mk(geminiRes({ found: true, book_answer: 'বানানো', used: ['P7'] })));
  ok(x.j.found === false && x.j.message === I.NOT_FOUND && x.j.book_answer === '', 'no valid source -> not found');
  x = await run({ question: 'প্র', passages: P }, baseEnv, mk(geminiRes({ found: false, book_answer: '', used: [] })));
  ok(x.j.found === false && x.r.status === 200, 'found:false');
  x = await run({ question: 'প্র', passages: P }, baseEnv, mk(geminiRes('```json\n' + JSON.stringify(good) + '\n```')));
  ok(x.j.found === true, 'code fence parsed');
  x = await run({ question: 'প্র', passages: P }, baseEnv, mk(geminiRes('not json at all')));
  ok(x.r.status === 502 && x.j.code === 'bad', 'garbage -> 502');

  // OpenAI-compatible
  const oenv = Object.assign({}, baseEnv, { AI_PROVIDER: 'openai', AI_BASE_URL: 'https://llm.example/v1/' });
  x = await run({ question: 'প্র', passages: P }, oenv, mk({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: JSON.stringify(good) } }], usage: { prompt_tokens: 7, completion_tokens: 3 } }) }));
  ok(x.j.found && x.j.usage.in === 7, 'openai ok');
  ok(calls[0].u === 'https://llm.example/v1/chat/completions' && calls[0].init.headers.authorization === 'Bearer ' + KEY, 'openai req');
  x = await run({ question: 'প্র', passages: P }, Object.assign({}, oenv, { AI_BASE_URL: '' }), mk(geminiRes(good)));
  ok(x.r.status === 503 && calls.length === 0, 'openai without base -> 503, no call');

  // upstream errors
  for (const [st, code, want] of [[429, 'quota', 503], [401, 'auth', 502], [403, 'auth', 502], [500, 'upstream', 502]]) {
    x = await run({ question: 'প্র', passages: P }, baseEnv, mk({ ok: false, status: st, json: async () => ({}) }));
    ok(x.r.status === want && x.j.code === code, 'upstream ' + st);
  }
  x = await run({ question: 'প্র', passages: P }, baseEnv, async () => { throw new TypeError('net'); });
  ok(x.r.status === 502, 'network throw');
  x = await run({ question: 'প্র', passages: P }, baseEnv, async () => { const e = new Error('a'); e.name = 'AbortError'; throw e; });
  ok(x.r.status === 504 && x.j.code === 'timeout', 'timeout');
  x = await run({ question: 'প্র', passages: P }, { ALLOWED_ORIGINS: 'https://app.example' }, mk(geminiRes(good)));
  ok(x.r.status === 503 && x.j.code === 'config', 'missing config');
  ok(!JSON.stringify(x.j).includes('SECRET'), 'no leak on error');

  // validation
  const bad = [[{ question: '', passages: P }, 'empty q'], [{ question: 'a'.repeat(501), passages: P }, 'long q'], [{ question: 'q', passages: [] }, 'no passages'], [{ question: 'q' }, 'missing passages'],
    [{ question: 'q', passages: Array(9).fill(P[0]) }, '9 passages'], [{ question: 'q', passages: [{ text: 'a'.repeat(1401) }] }, 'big passage'], [{ question: 'q', passages: [{ text: 5 }] }, 'non-string'],
    [{ question: 'q', passages: Array(8).fill({ text: 'a'.repeat(1300) }) }, 'total too big']];
  for (const [b, m] of bad) { x = await run(b, baseEnv, mk(geminiRes(good))); ok(x.r.status === 400 && calls.length === 0, 'reject ' + m + ' ' + x.r.status); }
  x = await run('{bad json', baseEnv, mk(geminiRes(good))); ok(x.r.status === 400, 'bad json');
  x = await run('x'.repeat(61000), baseEnv, mk(geminiRes(good))); ok(x.r.status === 413, 'body too large');
  x = await run({}, baseEnv, mk(geminiRes(good)), { method: 'GET' }); ok(x.r.status === 405, 'GET /ask 405');
  x = await run({}, baseEnv, mk(geminiRes(good)), { path: '/nope' }); ok(x.r.status === 404, '404');

  // origin / CORS
  x = await run({ question: 'q', passages: P }, baseEnv, mk(geminiRes(good)), { headers: { origin: 'https://evil.example' } });
  ok(x.r.status === 403 && calls.length === 0 && !x.r.headers.get('access-control-allow-origin'), 'bad origin blocked');
  let pre = await handle(req('', { method: 'OPTIONS', headers: {} }), baseEnv); ok(pre.status === 204 && pre.headers.get('access-control-allow-origin') === 'https://app.example', 'preflight ok');
  pre = await handle(req('', { method: 'OPTIONS', headers: { origin: 'https://evil.example' } }), baseEnv); ok(pre.status === 403, 'preflight evil');

  // health
  x = await run('', baseEnv, null, { method: 'GET', path: '/health' });
  ok(x.r.status === 200 && x.j.configured === true && x.j.service === 'wbbse-smart-study-proxy', 'health');
  ok(!JSON.stringify(x.j).includes(KEY) && !JSON.stringify(x.j).includes('test-model'), 'health no leak');
  x = await run('', { ALLOWED_ORIGINS: 'https://app.example' }, null, { method: 'GET', path: '/health' }); ok(x.j.configured === false, 'health unconfigured');

  // rate limits (memory)
  I.resetMem(); const env2 = Object.assign({}, baseEnv, { PER_IP_PER_MIN: '2', PER_IP_PER_DAY: '3', DAILY_CAP: '4' }); const f = mk(geminiRes(good)); const b = { question: 'q', passages: P };
  const st = []; for (let i = 0; i < 4; i++) st.push((await handle(req(b), env2, f)).status);
  ok(st.join() === '200,200,429,429', 'per-minute limit ' + st);
  const r2 = await handle(req(b, { ip: '2.2.2.2' }), env2, f); ok(r2.status === 200, 'other ip ok');
  I.resetMem(); const st3 = []; for (let i = 0; i < 5; i++) st3.push((await handle(req(b, { ip: 'ip' + i }), env2, f)).status);
  ok(st3.join() === '200,200,200,200,429', 'global cap ' + st3);
  I.resetMem(); const e3 = Object.assign({}, baseEnv, { PER_IP_PER_MIN: '99', PER_IP_PER_DAY: '2' }); const st4 = []; for (let i = 0; i < 3; i++) st4.push((await handle(req(b), e3, f)).status);
  ok(st4.join() === '200,200,429', 'per-day limit ' + st4);
  // KV
  const kv = {}; const KV = { get: async k => kv[k] || null, put: async (k, v) => { kv[k] = v; } };
  I.resetMem(); const e4 = Object.assign({}, baseEnv, { RATE: KV, PER_IP_PER_MIN: '1' });
  const s5 = [(await handle(req(b), e4, f)).status, (await handle(req(b), e4, f)).status]; ok(s5.join() === '200,429', 'kv limit ' + s5);

  // /usage (অ্যাডমিন টোকেন)
  const uenv = Object.assign({}, baseEnv, { ADMIN_TOKEN: 'admin-token-0123456789' });
  I.resetMem(); await handle(req(b), uenv, f); await handle(req(b), uenv, f);
  const ur = (tok, env) => handle(req('', { method: 'GET', path: '/usage', headers: tok === null ? {} : { 'x-admin-token': tok } }), env || uenv);
  let u1 = await ur('admin-token-0123456789'); let uj = await u1.json(); ok(u1.status === 200 && uj.total === 2 && uj.durable === false && !JSON.stringify(uj).includes('admin-token'), 'usage: correct token → today\'s total');
  ok((await ur('wrong-token-0123456789')).status === 401 && (await ur(null)).status === 401 && (await ur('x')).status === 401, 'usage: wrong/missing token → 401');
  ok((await ur('anything-goes-here-1', baseEnv)).status === 401 && (await ur('', Object.assign({}, baseEnv, { ADMIN_TOKEN: 'short' }))).status === 401, 'usage: disabled when ADMIN_TOKEN is unset or too short');
  const pf = await handle(req('', { method: 'OPTIONS', headers: {} }), baseEnv); ok(/x-admin-token/.test(pf.headers.get('access-control-allow-headers')), 'preflight allows x-admin-token');
  console.log(fail ? 'FAILED ' + fail : 'WORKER TESTS PASSED', pass, 'checks'); process.exit(fail ? 1 : 0);
})();
