const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const root=''+process.cwd()+'';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/json','.svg':'image/svg+xml','.png':'image/png'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);let f=path.join(root,u==='/'?'index.html':u);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(8766,async()=>{
 const b=await chromium.launch();
 const issues={};const add=(k,m)=>{(issues[k]=issues[k]||new Set()).add(m)};
 const sizes=[[320,640],[360,740],[412,860],[768,1024]];
 for(const [w,h] of sizes) for(const scheme of ['light','dark']){
  const ctx=await b.newContext({viewport:{width:w,height:h},colorScheme:scheme,reducedMotion:'reduce',serviceWorkers:'block'});
  const p=await ctx.newPage();let cur='boot';
  p.on('pageerror',e=>add('PAGEERROR',cur+': '+e.message));
  p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|net::|Failed to load resource/.test(m.text()))add('CONSOLE',cur+': '+m.text())});
  await ctx.route(/cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  await p.goto('http://localhost:8766/');await p.waitForSelector('#app *');await p.waitForTimeout(700);
  await p.evaluate(()=>{localStorage.setItem('wss.welcomed','true')});
  // login as admin
  await p.evaluate(()=>WSS.app.go('admin',{},{top:true}));await p.waitForTimeout(200);await p.fill('#un','prithwish.admin');await p.fill('#pw',process.env.WSS_INITIAL_PW);await p.click('form[data-f=login] button[type=submit]');await p.waitForTimeout(400);
  await p.evaluate(async()=>{const chs=['আলো'];await WSS.packs.importPack({format:'wbbse-book-pack',version:1,created:'x',id:'sci8',sig:'abc',book:{name:'নমুনা বিজ্ঞান',edition:'২০২৬',classNum:8,subjectName:'বিজ্ঞান',pages:3,pdf:'books/sci.pdf'},chapters:chs,chunks:[[1,0,'আলো সরলরেখায় চলে। আলোর প্রতিফলনের নিয়ম অনুযায়ী আপতন কোণ ও প্রতিফলন কোণ সমান হয়।']]});
   WSS.ls.set('askHist',[{q:'আলোর প্রতিফলনের নিয়ম কী?',fmt:'short',at:1,res:{ok:true,found:true,mode:'ai',bookAnswer:'আপতন কোণ ও প্রতিফলন কোণ সমান হয়। এটি একটি দীর্ঘ উত্তর যা ছোট পর্দায় সুন্দরভাবে ভাঙতে হবে।',extra:'আয়নায় ছবি দেখা যায়।',followups:['প্রতিসরণ কী?','আয়নার প্রকারভেদ কী কী হয়?'],lowGrounding:true,citations:[{n:1,book:'নমুনা বিজ্ঞান',chapter:'আলো',page:1,packId:'sci8',pdfId:''}]}},{q:'কম্পিউটার কী?',fmt:'simple',at:2,res:{ok:true,found:false,message:'এই প্রশ্নের উত্তর নির্বাচিত পাঠ্যবইয়ে পাওয়া যায়নি।',closest:[{bookName:'নমুনা বিজ্ঞান',chapter:'আলো',page:1,packId:'sci8',pdfId:'',text:'আলো সরলরেখায় চলে।'}]}}]);});
  const seen=new Set();const queue=[{v:'home',p:{}}];
  const tag=`${w}px/${scheme}`;
  while(queue.length&&seen.size<90){
    const st=queue.shift();const key=st.v+JSON.stringify(st.p);if(seen.has(key))continue;seen.add(key);cur=tag+' '+key;
    await p.evaluate(s=>WSS.app.go(s.v,s.p,{top:true}),st);await p.waitForTimeout(160);
    const r=await p.evaluate(()=>{
      const out={over:[],small:[],noname:[],links:[],text:document.getElementById('app').innerText.trim().length};
      const W=innerWidth;
      const inScroller=el=>{for(let e=el.parentElement;e&&e!==document.body;e=e.parentElement){const o=getComputedStyle(e).overflowX;if((o==='auto'||o==='scroll')&&e.scrollWidth>e.clientWidth)return true}return false};
      document.querySelectorAll('#app *, #top *, #nav *').forEach(el=>{
        const cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden')return;const r=el.getBoundingClientRect();if(!r.width||!r.height)return;
        if(r.right>W+1&&!inScroller(el)&&!el.classList.contains('vh'))out.over.push((el.className||el.tagName)+'');
        const inter=el.matches('button,a,input:not([type=hidden]):not(.vh),select,textarea,[role=switch]');
        if(inter&&!el.classList.contains('vh')&&(r.height<30||r.width<30)&&!el.matches('input[type=range]'))out.small.push((el.getAttribute('data-a')||el.tagName)+' '+Math.round(r.width)+'x'+Math.round(r.height));
        if(el.matches('button,a,[role=switch]')&&!el.innerText.trim()&&!el.getAttribute('aria-label')&&!el.getAttribute('title'))out.noname.push(el.getAttribute('data-a')||el.tagName);
      });
      if(document.documentElement.scrollWidth>W+1)out.over.push('PAGE scrollWidth '+document.documentElement.scrollWidth);
      document.querySelectorAll('[data-a="go"]').forEach(e=>{const d={...e.dataset};const v=d.v;delete d.a;delete d.v;delete d.top;out.links.push({v,p:d})});
      return out;
    });
    r.over.forEach(x=>add('OVERFLOW',`${cur} :: ${x}`));
    r.small.forEach(x=>add('SMALL-TARGET',`${tag} ${st.v} :: ${x}`));
    r.noname.forEach(x=>add('NO-NAME',`${st.v} :: ${x}`));
    if(r.text<5)add('EMPTY-PAGE',cur);
    r.links.forEach(l=>{if(l.v)queue.push(l)});
  }
  console.log(tag,'states visited:',seen.size);
  if(w===360&&scheme==='dark'){/*sample shots below*/}
  await ctx.close();
 }
 for(const k of Object.keys(issues)){console.log('\n== '+k+' ('+issues[k].size+')');[...issues[k]].slice(0,25).forEach(x=>console.log('  '+x))}
 await b.close();srv.close();
});
