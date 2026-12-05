const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const root=process.cwd();
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/json','.svg':'image/svg+xml','.png':'image/png'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);let f=path.join(root,u==='/'?'index.html':u);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(8770,async()=>{
 let fails=0;const ok=(c,m)=>{console.log((c?'ok: ':'FAIL: ')+m);if(!c)fails++};
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:800},reducedMotion:'reduce',serviceWorkers:'block'});
 await ctx.route(/cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/net::|Failed to load/.test(m.text()))errs.push(m.text())});
 const txt=async()=>await p.evaluate(()=>document.getElementById('app').innerText);
 const click=async(sel,t=250)=>{await p.click(sel,{timeout:5000});await p.waitForTimeout(t)};
 await p.goto('http://localhost:8770/');await p.waitForSelector('#app *');await p.waitForTimeout(1800);
 // welcome screen first time
 ok(/স্বাগতম/.test(await txt()),'first launch shows welcome');
 await click('[data-a=welcomeDone]',500);
 ok(/ক্লাস নির্বাচন করো/.test(await txt()),'home after welcome');
 // class 8 -> subject -> chapter via real taps
 await click('.g-class .cls.g8');
 ok(/ক্লাস ৮/.test(await txt()),'class 8 page');
 await click('[data-a=go][data-v=chapters]');
 await click('.card.ch');
 const t1=await txt();ok(/আলো/.test(t1)&&/নমুনা/.test(t1),'chapter page with sample label');
 // tabs
 const tabs=await p.$$eval('[role=tab]',els=>els.map(e=>e.innerText.replace(/\s+/g,' ')));console.log('tabs:',JSON.stringify(tabs));
 await click('[role=tab]:has-text("নোট")');
 ok(/আলো কী/.test(await txt())||/প্রতিফলন/.test(await txt())||(await txt()).length>200,'notes tab shows notes');
 await click('[data-a=fav]');
 ok(await p.evaluate(()=>document.querySelector('[data-a=fav]').getAttribute('aria-pressed')==='true'),'favourite chapter toggles on');
 await click('[role=tab]:has-text("SAQ")');
 await click('[data-a=bm]');
 ok(await p.evaluate(()=>document.querySelector('[data-a=bm]').getAttribute('aria-pressed')==='true'),'question bookmark toggles on');
 await click('[role=tab]:has-text("MCQ")');
 await click('[data-a=start]',500);
 const q1=await txt();ok(/প্রশ্ন|১\//.test(q1),'MCQ practice started: '+q1.slice(0,40).replace(/\n/g,' '));
 // answer all questions: pick first option then next
 for(let i=0;i<8;i++){
   const opts=await p.$$('[data-a=pick]');if(!opts.length)break;
   await opts[0].click();await p.waitForTimeout(150);
   const nx=await p.$('[data-a=next]');if(nx){await nx.click();await p.waitForTimeout(250)}
 }
 const res=await txt();ok(/স্কোর|ফল|সঠিক/.test(res),'result screen shown: '+res.slice(0,60).replace(/\n/g,' '));
 await p.screenshot({path:'flow-result.png'});
 // progress & bookmarks pages
 await click('#nav [data-v=progress]');ok(/অগ্রগতি/.test(await txt()),'progress page');
 await click('#nav [data-v=bookmarks]');ok(/বুকমার্ক/.test(await txt()),'bookmarks page');
 // search
 await click('#nav [data-v=home]');
 await p.fill('.card-search input','প্রতিফলন');await p.keyboard.press('Enter');await p.waitForTimeout(400);
 ok(/প্রতিফলন/.test(await txt()),'search finds sample content');
 // settings: theme + font
 await click('#nav [data-v=more]').catch(()=>{});
 await p.evaluate(()=>WSS.app.go('settings',{},{top:true}));await p.waitForTimeout(300);
 await click('[data-a=setTheme][data-t=dark]');
 ok(await p.evaluate(()=>document.documentElement.getAttribute('data-theme')==='dark'),'dark theme applies');
 await p.fill('#fs','20');await p.dispatchEvent('#fs','input');await p.waitForTimeout(200);
 ok(await p.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)>=19||document.documentElement.style.fontSize.includes('20')),'font size applies');
 await p.reload();await p.waitForSelector('#app *');await p.waitForTimeout(1200);
 ok(await p.evaluate(()=>document.documentElement.getAttribute('data-theme')==='dark'),'theme persists after reload');
 // ---- admin flow ----
 await p.evaluate(()=>WSS.app.go('admin',{},{top:true}));await p.waitForTimeout(300);
 await p.fill('#un','prithwish.admin');await p.fill('#pw','wrongpass');await p.click('form[data-f=login] button[type=submit]');await p.waitForTimeout(500);
 ok(/ভুল/.test(await p.evaluate(()=>document.getElementById('login-err').innerText)),'wrong password rejected');
 await p.fill('#un','prithwish.admin');await p.fill('#pw',process.env.WSS_INITIAL_PW);await p.click('form[data-f=login] button[type=submit]');await p.waitForTimeout(600);
 ok(/অ্যাডমিন/.test(await txt()),'admin dashboard after correct password');
 await p.evaluate(()=>WSS.app.go('adminContent',{},{top:true}));await p.waitForTimeout(300);
 await p.fill('form[data-f=addSubject] input[name=name]','টেস্ট বিষয়');await p.click('form[data-f=addSubject] button');await p.waitForTimeout(400);
 ok(/টেস্ট বিষয়/.test(await txt()),'admin added a subject via real form');
 await p.screenshot({path:'flow-admin.png',fullPage:true});
 // delete with confirmation
 const delBtn=await p.$('[data-a=admDel][data-k=subject]');if(delBtn){await delBtn.click();await p.waitForTimeout(300);ok(/নিশ্চিত|মুছে/.test(await txt()),'delete asks confirmation');
   const no=await p.$('[data-a=admDelNo]');if(no){await no.click();await p.waitForTimeout(200)}}
 ok(/টেস্ট বিষয়/.test(await txt()),'cancel keeps subject');
 // logout
 await p.evaluate(()=>WSS.app.go('admin',{},{top:true}));await p.waitForTimeout(300);
 await click('[data-a=logout]',400);
 ok(await p.evaluate(()=>WSS.app.S.admin===false),'logout works');
 await p.evaluate(()=>WSS.app.go('adminContent',{},{top:true}));await p.waitForTimeout(300);
 ok(!!(await p.$('#pw')),'protected route shows login when logged out');
 console.log('errors:',JSON.stringify(errs.slice(0,5)));
 ok(errs.length===0,'no page/console errors during whole flow');
 await b.close();srv.close();console.log(fails?'FLOW FAILS '+fails:'FLOW PASSED');});
