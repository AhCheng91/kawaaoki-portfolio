import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';
import { once } from 'node:events';

const root = fileURLToPath(new URL('../',import.meta.url));
const types = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.svg':'image/svg+xml'};
const errors = [], foreign = [], pending = new Map();
let browser, origin, session, number = 0, requests = 0, profile;
const server = createServer(async (req,res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url,origin).pathname);
    const path = resolve(root,'.' + (pathname === '/' ? '/index.html' : pathname));
    if (!path.startsWith(root)) throw new Error();
    const bytes = await readFile(path);
    res.writeHead(200,{'Content-Type':types[extname(path)] || 'application/octet-stream'});
    res.end(bytes);
  } catch {
    errors.push('Local file missing');
    res.writeHead(404).end();
  }
});

function message({id,result,error,method,params}) {
  const entry = pending.get(id);
  if (entry) {
    clearTimeout(entry.timer);
    pending.delete(id);
    if (error) entry.reject(new Error(entry.method + ' ' + error.message));
    else entry.resolve(result);
    return;
  }
  if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
  if (method === 'Runtime.consoleAPICalled' && params.type === 'error') errors.push('Console error');
  if (method === 'Log.entryAdded' && params.entry.level === 'error') errors.push(params.entry.text);
  if (method === 'Network.requestWillBeSent') {
    requests++;
    const url = new URL(params.request.url);
    const localFile = url.protocol === 'file:' && fileURLToPath(url).startsWith(root);
    if (!(url.origin === origin || localFile || ['data:','blob:','about:'].includes(url.protocol))) foreign.push(url.protocol);
  }
  if (method === 'Network.responseReceived' && params.response.status >= 400) errors.push('HTTP ' + params.response.status);
}
function send(method,params = {},sessionId = session) {
  const id = ++number;
  return new Promise((resolve,reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error('No response for ' + method));
    },15000);
    pending.set(id,{method,resolve,reject,timer});
    browser.stdio[3].write(JSON.stringify({method,params,id,sessionId:sessionId ?? undefined}) + '\0');
  });
}
async function start() {
  await mkdir(join(root,'screenshots'),{recursive:true});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  origin = 'http://127.0.0.1:' + server.address().port;
  profile = await mkdtemp('/tmp/kawaaoki-');
  const bin = existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : 'chromium';
  browser = spawn(bin,[
    '--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--disable-background-networking',
    '--hide-scrollbars','--no-first-run','--disable-component-update','--disable-sync','--disable-extensions',
    '--no-default-browser-check','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--user-data-dir=' + profile,'--remote-debugging-pipe','about:blank'
  ],{stdio:['ignore','ignore','ignore','pipe','pipe']});
  function fail(e) {
    for (const v of pending.values()) { clearTimeout(v.timer); v.reject(e); }
    pending.clear();
  }
  browser.on('error',fail);
  browser.once('exit', () => fail(new Error('Chromium exited')));
  browser.stdio[3].on('error',fail);
  let partial = '';
  browser.stdio[4].setEncoding('utf8').on('data',chunk => {
    const packets = (partial+chunk).split('\0');
    partial = packets.pop();
    for (const packet of packets) if (packet) message(JSON.parse(packet));
  });
}
async function target() {
  const {targetId} = await send('Target.createTarget',{url:'about:blank'},null);
  session = (await send('Target.attachToTarget',{targetId,flatten:true},null)).sessionId;
  for (const name of ['Log','Runtime','Network','Page']) await send(name + '.enable');
}
async function stop() {
  if (browser?.pid && browser.exitCode === null && !browser.signalCode) {
    const ended = once(browser,'exit');
    browser.stdio[3].end();
    await Promise.race([ended,pause(1800,null,{ref:false})]);
    if (browser.exitCode === null && !browser.signalCode) { browser.kill('SIGKILL'); await ended; }
  }
  server.close();
  server.closeAllConnections();
  if (profile) await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:150});
}
async function run(code) {
  const {result,exceptionDetails} = await send('Runtime.evaluate',{
    expression:'(async () => { const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)]; return ('+code+'); })()',
    awaitPromise:true, userGesture:true, returnByValue:true
  });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
  return result.value;
}
const str = JSON.stringify;
const el = css => '$(' + str(css) + ')';
const prop = (css,name) => run(el(css) + '.' + name);
const visible = css => run('!!' + el(css) + '?.getClientRects().length');
const ids = () => run("all('#cards .card').filter(c=>c.offsetWidth).map(c=>c.dataset.project)");
const theme = () => run('document.documentElement.dataset.theme');
const trigger = id => '[data-project="' + id + '"] .details';
const wait = async code => {
  const until = Date.now()+8500;
  while (Date.now()<until) {
    if (await run(code)) return;
    await pause(45);
  }
  throw new Error('Page did not reach ' + code);
};
async function settled() {
  await run(`(async()=>{
    await document.fonts.ready;
    await Promise.all(all("img[src]").map(i=>i.decode()));
    await Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  })()`);
}
async function visit(url) {
  const nav = await send('Page.navigate',{url});
  assert(!nav.errorText,nav.errorText);
  await wait("location.href === " + str(url) + " && document.readyState === 'complete'");
  await settled();
}
async function viewport(width,height,mobile=false) {
  await send('Emulation.setDeviceMetricsOverride',{width,height,mobile,deviceScaleFactor:1});
  await send('Emulation.setTouchEmulationEnabled',{enabled:mobile});
}
async function click(css,touch=false) {
  const hit = await run(`(()=> {
    const node=${el(css)};
    node.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    const b=node.getBoundingClientRect(), x=b.left+b.width/2, y=b.top+b.height/2;
    const top=document.elementFromPoint(x,y);
    return {x,y,ok:node.contains(top),other:top?.tagName};
  })()`);
  assert(hit.ok,'Obscured ' + css + ' by ' + hit.other);
  const {x,y} = hit;
  if (touch) {
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await pause(80);
  } else for (const type of ['mousePressed','mouseReleased']) {
    await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
  }
}
async function key(key) {
  const windowsVirtualKeyCode = key === 'Escape' ? 27 : 191;
  for (const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{
    type,key,code:key==='/'?'Slash':key,windowsVirtualKeyCode
  });
}
async function choose(css,value) {
  await run(`(()=>{ const field=${el(css)};field.value=${str(value)};field.dispatchEvent(new Event('change',{bubbles:true})); })()`);
  assert.equal(await prop(css,'value'),value);
  await settled();
}
async function capture(name,width=1440,height=900) {
  await settled();
  const {data} = await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  const path = join(root,'screenshots',name+'.png');
  await writeFile(path,Buffer.from(data,'base64'));
  const png = await readFile(path);
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[width,height]);
}
async function layout(width,cols) {
  await settled();
  assert.equal(await run('innerWidth'),width);
  assert(await run('document.documentElement.scrollWidth <= innerWidth'),'Page width at ' + width);
  assert.equal(await run("getComputedStyle($('#cards')).gridTemplateColumns.split(' ').length"),cols);
  assert.equal((await ids()).length,18);
  assert.equal(await run("all('.card img').filter(i=>i.complete && i.naturalWidth === 1280 && i.naturalHeight === 769).length"),18);
  assert.deepEqual(await run(`all('a,button,input,select').filter(n=>{
    const target=n.closest('label')||n;
    return target.offsetWidth && (target.offsetWidth<44 || target.offsetHeight<44);
  }).map(n=>n.id||n.textContent)`),[]);
  assert(await run("$('#headline').offsetHeight <= 2.05 * parseFloat(getComputedStyle($('#headline')).lineHeight)"), 'Headline wrapping at ' + width);
}
async function frameReady(id) {
  const path = 'demos/' + id + '/index.html';
  await wait(`(()=>{ const frame=$('dialog iframe'), doc=frame?.contentDocument;
    return frame?.getAttribute('src')===${str(path)} && doc?.URL===${str(origin+'/'+path)}
      && doc.readyState==='complete' && !!doc.title.trim() && doc.body.innerText.trim().length>50
      && frame.getBoundingClientRect().width>260 && frame.getBoundingClientRect().height>200;
  })()`);
  assert.equal(await prop('#open-tab','href'),origin+'/'+path);
  assert.equal(await prop('#open-tab','target'),'_blank');
  assert.equal(await prop('#open-tab','rel'),'noopener');
  assert(await visible('#open-tab'));
}
async function closeSheet() {
  await key('Escape');
  await wait("!$('dialog').open && !new URLSearchParams(location.search).has('project') && !$('iframe')");
}
async function desktop() {
  await viewport(1440,900);
  await visit(origin+'/?theme=light');
  assert.equal(await theme(),'light');
  await layout(1440,3);
  assert.equal(await run('scrollY'),0);
  for (const selector of ['header','nav','.hero','#search','#chips','#estimator']) assert(await visible(selector),selector);
  assert.equal(await prop('#checks','textContent'),'1,150');
  assert.equal(await run("all('#chips button').length"),7);
  await capture('desktop-home');
  await click('[data-category="Developer Tools"]');
  assert.deepEqual(await ids(),['cronloom','diffvault','ratecraft','glyph','schemaforge']);
  await click('[data-category="All"]');
  await key('/');
  assert(await visible('#search:focus'));
  await send('Input.insertText',{text:'cron'});
  assert.deepEqual(await ids(),['cronloom']);
  await key('Escape');
  assert.equal((await ids()).length,18);
  await send('Input.insertText',{text:'zzzz'});
  assert.equal((await ids()).length,0);
  assert(await visible('#empty'));
  await click('#reset');
  assert.equal((await ids()).length,18);
  await choose('#sort','tests');
  assert.equal((await ids())[0],'cardmint');
  await choose('#sort','price');
  assert.equal(await prop('.price strong','textContent'),'From $15');
  assert.equal((await ids())[0],'cronloom');
  await choose('#sort','alpha');
  assert.equal((await ids())[0],'cadence');
  await choose('#sort','featured');
  assert.equal((await ids())[0],'prism');
  await click('#theme');
  assert.equal(await theme(),'dark');
  assert.equal(await run("localStorage.getItem('kawaaoki-theme')"),'dark');
  await click('#theme');
  assert.equal(await theme(),'light');
  await run("$('#work').scrollIntoView({behavior:'instant'})");
  await capture('desktop-grid');
  console.log('Desktop 1440×900 · 18 cards, 18 covers · Developer Tools 5, cron 1, empty 0, reset 18 · four sorts and themes passed');
}
async function previews() {
  for (const id of await ids()) {
    await click(trigger(id));
    assert(await prop('dialog','open'));
    assert.equal(await run("new URLSearchParams(location.search).get('project')"),id);
    await frameReady(id);
    await settled();
    assert.equal(await prop('#project-title','textContent'),await prop('[data-project="'+id+'"] h3','textContent'));
    assert(await visible('#highlights li:nth-child(4)'));
    assert.equal(await run("all('#tiers strong').filter(n=>n.offsetWidth).length"),3);
    assert(await run("$('dialog').scrollWidth <= $('dialog').clientWidth"));
    if (id === 'prism') {
      assert.deepEqual(await run("all('#tiers strong').map(n=>n.textContent)"),['$15','$40','$90']);
      assert(await run("['#project-title','#highlights','#tiers strong'].every(s=>$(s).getBoundingClientRect().bottom<innerHeight)"));
      assert(await run("!!$('iframe').contentDocument.querySelector('#matrix td')"));
      await capture('preview-modal');
      await click('#photos');
      await settled();
      assert.equal(await prop('#position','textContent'),'1 / 4');
      await click('#next');
      assert.equal(await prop('#position','textContent'),'2 / 4');
      await click('#prev');
      assert.equal(await prop('#position','textContent'),'1 / 4');
      await click('#thumbs button:last-child');
      assert.equal(await prop('#position','textContent'),'4 / 4');
      await click('#next');
      assert.equal(await prop('#position','textContent'),'1 / 4');
      await click('#live');
      await click('#reload');
      await frameReady(id);
    }
    if (id === 'cardmint') assert(await run("!!$('iframe').contentDocument.querySelector('#preview svg text')"));
    if (id === 'markdown') assert(await run("!!$('iframe').contentDocument.querySelector('.slide')"));
    await click('#photos');
    await settled();
    assert(await run("all('#thumbs img').every(i=>i.complete && i.naturalWidth>0) && $('#slide').naturalWidth===1280"));
    assert(await run("$('#gallery').offsetHeight>200 && $('#caption').textContent.trim().length>0"));
    await closeSheet();
    assert(await visible(trigger(id)+':focus'));
  }
  await visit(origin+'/?theme=dark&project=prism');
  assert.equal(await theme(),'dark');
  assert(await prop('dialog','open'));
  await frameReady('prism');
  await click('#estimate-build');
  await wait("!location.search.includes('project') && location.hash === '#estimator'");
  assert.equal(await prop('#type','value'),'prism');
  await visit(origin+'/?theme=light');
  console.log('18/18 live frames loaded including Prism, Tidemark, Markdown and Cardmint · deep link, gallery, reload, pricing, Escape and focus passed');
}
async function calculator() {
  const range = async () => {
    const price = await prop('#range','textContent');
    assert.match(price,/^\$\d+ – \$\d+$/);
    assert.match(await prop('#estimator','innerText'),/reference estimate only/i);
    return price;
  };
  assert.equal(await range(),'$15 – $40');
  await choose('#type','cronloom');
  assert.equal(await range(),'$15 – $35');
  await click('#more');
  assert.equal(await range(),'$17 – $40');
  await click('[value="Rush"]');
  assert.equal(await range(),'$23 – $54');
  await click('.options label');
  assert.equal(await range(),'$59 – $127');
  await click('#use');
  assert.match(await prop('#summary','textContent'),/CronLoom.*Custom branding.*Rush.*59.*127/);
  assert(await visible('#brief'));
  assert.equal(await run("all('#questions button').length"),6);
  await click('#questions button');
  await settled();
  assert.equal(await prop('#questions button','ariaExpanded'),'true');
  assert(await prop('#answer-0','offsetHeight')>20);
  await click('#questions button');
  await settled();
  assert.equal(await prop('#answer-0','offsetHeight'),0);
  console.log('Estimator · five ranges, brief and FAQ passed');
}
async function mobile() {
  await viewport(390,844,true);
  await visit(origin+'/index.html?theme=light');
  assert.equal(await theme(),'light');
  await layout(390,1);
  assert.equal(await run('scrollY'),0);
  assert(await visible('#menu') && !await visible('#nav'));
  await capture('mobile-home',390,844);
  await click('#menu',true);
  assert(await visible('#nav'));
  await key('Escape');
  assert(!await visible('#nav'));
  await click(trigger('prism'),true);
  await frameReady('prism');
  assert(await run(`(()=>{ const d=$('dialog'), box=d.getBoundingClientRect(); return d.open &&
    box.left>=0 && box.width<=390 && box.bottom<=innerHeight && d.scrollWidth<=d.clientWidth &&
    document.documentElement.scrollWidth<=innerWidth && $('.table-scroll').scrollWidth>$('.table-scroll').clientWidth; })()`));
  await click('#photos',true);
  assert(await visible('#slide'));
  await click('#close',true);
  await wait("!$('dialog').open");
  for (const [width,count] of [[320,1],[360,1],[425,1],[670,1],[720,2],[768,2],[900,2],[1024,2],[1101,3],[1280,3]]) {
    await viewport(width,844,width<=760);
    await layout(width,count);
  }
  console.log('Mobile 390×844 · 18 cards, 18 covers · menu, touch, single column and sheet passed · additional widths 320–1280');
}
try {
  await start();
  await target();
  await desktop();
  await previews();
  await calculator();
  await mobile();
  await target();
  await viewport(1440,900);
  await visit(pathToFileURL(join(root,'index.html')).href+'?theme=light');
  await layout(1440,3);
  await click(trigger('prism'));
  await wait("$('dialog').open && location.search.includes('project=prism')");
  await closeSheet();
  console.log('Disk preview · 18 cards, 18 covers · four PNGs verified, 3 × 1440×900 and 1 × 390×844');
  assert.equal(foreign.length,0);
  assert.equal(errors.length,0);
  console.log(requests+' page requests · 0 non-local requests · 0 console or runtime errors');
} catch (error) {
  if (errors.length) console.error(errors.length+' browser issues',errors[0].slice(0,160));
  throw error;
} finally {
  await stop();
}
