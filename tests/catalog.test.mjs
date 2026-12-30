import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../',import.meta.url));
const read = (path,encoding = 'utf8') => readFileSync(resolve(root,path), encoding);
const input = read('projects.json');
const {projects, categories, totals} = JSON.parse(input);
const ids = 'prism cronloom tidemark diffvault cairn cadence invoice trellis logprism markdown marklens drift cardmint ratecraft glyph folio rillway schemaforge'.split(' ');
const lower = new Set('cronloom diffvault logprism marklens ratecraft schemaforge'.split(' '));
const markup = read('index.html');
const pathCheck = (name,base = root) => {
  assert(!/^([a-z]+:|\/)/i.test(name));
  const path = resolve(base,name.split(/[?#]/)[0]);
  assert(!relative(base,path).startsWith('..'));
  const s = statSync(path);
  assert(s.isFile() && s.size > 0,name);
};
const refs = doc => Array.from(doc.matchAll(/\s(?:src|href)\s*=\s*["']([^"']+)["']/gi),m=>m[1]);
const signature = '89504e470d0a1a0a';
test('Fixed edition and unique product order', () => {
  assert.equal(projects.length,18);
  assert.equal(new Set(projects.map(p=>p.id)).size,18);
  assert.deepEqual(projects.map(p=>p.id),ids);
  projects.forEach((p,i)=>assert.equal(p.index,String(i+1).padStart(2,'0')));
});
test('Category order and counts match the actual collection', () => {
  assert.deepEqual(categories.map(c=>c.label),['Developer Tools','Design & Media','Data & Ops','Finance & Business','Productivity','Landing & Portfolio']);
  assert.deepEqual(categories.map(c=>c.count),[5,3,3,2,3,2]);
  for (const c of categories) assert.equal(projects.filter(p=>p.category === c.label).length,c.count);
});
test('Recorded counts by product and in aggregate', () => {
  assert.deepEqual(projects.map(p=>p.tests),[71,65,52,65,71,63,58,71,60,61,65,75,77,60,75,70,30,61]);
  assert.equal(projects.reduce((a,p)=>a+p.tests,0),1150);
  assert.deepEqual(totals,{products:18,tests:1150,minPrice:15});
});
test('Per-product prices, tier names and handoff terms', () => {
  for (const p of projects) {
    assert.deepEqual(p.tiers.map(t=>t.name),['Basic','Standard','Premium']);
    assert.deepEqual(p.tiers.map(t=>t.price),lower.has(p.id) ? [15,35,75] : [15,40,90]);
    p.tiers.forEach((t,i) => {
      assert(t.scope.trim());
      assert.match(t.delivery,/^\d days?$/);
      assert.equal(t.revisions,i+1);
    });
  }
});
test('Complete details and feature lists', () => {
  for (const p of projects) {
    assert.equal(p.description.length,2);
    assert(p.highlights.length >= 4);
    assert(p.tags.includes('Zero-build') && p.tags.includes('Tested'));
    assert.equal(p.testsLabel,p.tests + ' tests passed');
    for (const label of [p.name,p.subtitle,p.tagline,p.stack,p.previewLabel,...p.description,...p.highlights]) assert(label.trim());
  }
});
test('Distinct 1280 by 769 PNG covers', () => {
  const covers = [];
  for (const p of projects) {
    const img = read(p.cover,null);
    assert.equal(img.subarray(0,8).toString('hex'),signature);
    assert.equal(img.toString('ascii',12,16),'IHDR');
    assert.equal(img.readUInt32BE(16),1280);
    assert.equal(img.readUInt32BE(20),769);
    assert(!covers.some(b=>b.equals(img)));
    covers.push(img);
  }
});
test('Gallery paths and captions, cover first', () => {
  for (const p of projects) {
    assert(p.gallery.length >= (p.id === 'tidemark' ? 2 : 3));
    assert.equal(p.gallery[0].src,p.cover);
    assert.equal(new Set(p.gallery.map(g=>g.src)).size,p.gallery.length);
    for (const shot of p.gallery) {
      assert(shot.caption.trim());
      pathCheck(shot.src);
      assert.equal(read(shot.src,null).subarray(0,8).toString('hex'),signature);
    }
  }
});
test('Local demo entries and their relative references', () => {
  for (const p of projects) {
    assert.equal(p.preview,'demos/' + p.id + '/index.html');
    pathCheck(p.preview);
    for (const ref of refs(read(p.preview))) {
      if (!/^(#|mailto:|data:)/i.test(ref)) pathCheck(ref,resolve(root,dirname(p.preview)));
    }
  }
});
test('Classic data script is an exact copy of the canonical object', () => {
  assert.equal(read('data.js'),'window.KAWAAOKI = ' + input.trim() + ';\n');
  assert(markup.indexOf('src="data.js"') < markup.indexOf('src="app.js"'));
  assert(!markup.includes('type="module"'));
});
test('Home landmarks, image descriptions and dialog', () => {
  assert.equal(markup.match(/<h1\b/g)?.length,1);
  assert.match(markup,/<dialog\b/);
  assert.match(markup,/<template\b/);
  for (const tag of markup.match(/<img\b[^>]*>/g)) assert.match(tag,/\balt="[^"]+"/);
  for (const id of ['main','work','estimator','services','process','faq','contact']) assert(markup.includes('id="'+id+'"'));
});
test('Local assets, anchors and sole outbound link', () => {
  assert.equal(markup.match(/<a [^>]*href="https:\/\/kawaaoki\.cv"/g)?.length,1);
  assert.equal(refs(markup).filter(x=>x.startsWith('https://')).length,1);
  for (const ref of refs(markup)) {
    if (ref.startsWith('#')) assert(markup.includes('id="'+ref.slice(1)+'"'));
    else if (!ref.startsWith('data:') && ref !== 'https://kawaaoki.cv') pathCheck(ref);
  }
});
test('No unsafe rendering operations or network clients in catalogue code', () => {
  const script = [read('app.js'),read('data.js'),markup].join('\n').replace(/\s/g,'').toLowerCase();
  for (const part of ['inner'+'html','outer'+'html','insertadjacent'+'html','document'+'.write','ev'+'al(','new'+'function','fet'+'ch(','xmlhttp'+'request','web'+'socket','send'+'beacon','java'+'script:']) {
    assert(!script.includes(part));
  }
  assert(!/\son\w+\s*=/i.test(markup));
});
test('Full text audit, including copied apps and QA scripts', () => {
  const terms = ['s'+'k-', 'api'+'_key', 'sec'+'ret', 'tok'+'en', 'Bearer'+' ', 'PRIVATE'+' '+'KEY', 'pass'+'word'];
  let hits = 0;
  for (const path of readdirSync(root,{recursive:true})) {
    if (!/\.(?:html|css|js|mjs|json|md|sh|txt|svg)$/i.test(path)) continue;
    const text = read(path,'latin1').toLowerCase();
    for (const term of terms) hits += text.split(term.toLowerCase()).length - 1;
  }
  assert.equal(hits,0);
});
