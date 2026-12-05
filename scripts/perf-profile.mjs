// CPU profile of the first 5 seconds of the production build: which functions the main thread spends its time in.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import puppeteer from 'puppeteer-core';
const root=path.resolve('dist/client');
const srv=http.createServer((q,s)=>{let p=decodeURIComponent(q.url.split('?')[0]); if(p.endsWith('/'))p+='index.html'; const f=path.join(root,p); if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()} const t={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'}[path.extname(f)]; s.writeHead(200,t?{'content-type':t}:{}).end(fs.readFileSync(f))});
await new Promise(r=>srv.listen(4180,r));
const browser=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new'});
const page=await browser.newPage(); await page.setViewport({width:1440,height:900});
const c=await page.createCDPSession(); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval',{interval:200}); await c.send('Profiler.start');
await page.goto('http://localhost:4180/',{waitUntil:'load'}); await new Promise(r=>setTimeout(r,4500));
const {profile}=await c.send('Profiler.stop');
const byId=new Map(profile.nodes.map(n=>[n.id,n])); const parent=new Map(); for(const n of profile.nodes) for(const ch of n.children||[]) parent.set(ch,n.id);
const self=new Map(); const dt=profile.timeDeltas; profile.samples.forEach((id,i)=>self.set(id,(self.get(id)||0)+dt[i]/1000));
const chunk=u=>(u||'').split('/').pop().replace(/-[A-Za-z0-9_]{8}\.js$/,'')||'(native)';
const byChunk={}, byFn={}, incl={};
for(const [id,ms] of self){const n=byId.get(id); const cf=n.callFrame; if(cf.functionName==='(idle)'||cf.functionName==='(program)'){byChunk[cf.functionName]=(byChunk[cf.functionName]||0)+ms;continue}
  const k=chunk(cf.url); byChunk[k]=(byChunk[k]||0)+ms; const fk=`${cf.functionName||'(anon)'} @${k}:${cf.lineNumber}`; byFn[fk]=(byFn[fk]||0)+ms;
  // inclusive: attribute to the nearest ancestor that is in app code (not framework/react/index)
  let cur=id, seen=new Set(); while(cur){const a=byId.get(cur); const ck=chunk(a.callFrame.url); if(a.callFrame.url&&!/^(framework|index|rolldown-runtime|\(native\))/.test(ck)&&!seen.has(ck)){seen.add(ck); incl[ck]=(incl[ck]||0)+ms} cur=parent.get(cur)} }
const top=(o,n)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>`${v.toFixed(0).padStart(6)}ms  ${k}`).join('\n');
console.log('SELF TIME BY CHUNK\n'+top(byChunk,16)); console.log('\nINCLUSIVE BY APP CHUNK (time under any frame of that chunk)\n'+top(incl,22)); console.log('\nSELF TIME BY FUNCTION\n'+top(byFn,22));
await browser.close(); srv.close();
