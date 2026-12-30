import assert from 'node:assert/strict';
import { readFileSync, statSync, realpathSync, readdirSync } from 'node:fs';
import { resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, inflateSync } from 'node:zlib';
import { edition, groups, plans, runtime } from './inventory.mjs';
import { scan } from './audit.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const read = path => readFileSync(resolve(root,path),'utf8');
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
function file(path,base = root) {
  assert(nonempty(path) && !/^(?:[a-z]+:|[/\\])/i.test(path), 'Expected a relative file');
  const absolute = realpathSync(resolve(base,decodeURIComponent(path.split(/[?#]/)[0])));
  assert(absolute.startsWith(realpathSync(base) + sep), 'Outside site or demo');
  const stats = statSync(absolute);
  assert(stats.isFile() && stats.size > 0, 'Missing data for ' + path);
  return absolute;
}
function png(src) {
  const bytes = readFileSync(file(src));
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a',src);
  assert.equal(bytes.toString('ascii',12,16),'IHDR');
  assert.equal(bytes.readUInt32BE(8),13);
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  assert(width && height);
  let offset = 8, type;
  const compressed = [];
  while (offset < bytes.length) {
    const end = offset + 8 + bytes.readUInt32BE(offset);
    type = bytes.toString('ascii',offset+4,offset+8);
    assert.equal(crc32(bytes.subarray(offset+4,end)),bytes.readUInt32BE(end),src);
    if (type === 'IDAT') compressed.push(bytes.subarray(offset+8,end));
    offset = end + 4;
  }
  assert.equal(type,'IEND');
  assert(inflateSync(Buffer.concat(compressed)).length >= height);
  return { width, height, bytes };
}
function references(markup,base,isHome = false) {
  const ids = new Set([...markup.matchAll(/\sid=["']([^"']+)["']/gi)].map(m=>m[1]));
  let external = 0;
  for (const match of markup.matchAll(/<([a-z][\w-]*)\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const [tag,kind] = match;
    if (isHome) {
      assert(!/\son\w+\s*=/i.test(tag),'Inline event');
      if (kind.toLowerCase() === 'img') assert(nonempty(tag.match(/\salt\s*=\s*["']([^"']+)["']/i)?.[1]),'Image description');
    }
    for (const attr of tag.matchAll(/\s(src|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
      const ref = (attr[2] ?? attr[3] ?? attr[4]).trim();
      if (ref.startsWith('#')) {
        if (isHome) assert(ids.has(ref.slice(1)), 'Missing anchor ' + ref);
      } else if (/^data:/i.test(ref) || (!isHome && /^mailto:/i.test(ref))) continue;
      else if (isHome && kind === 'a' && attr[1] === 'href' && ref === 'https://kawaaoki.cv') {
        assert(tag.includes('target="_blank"') && tag.includes('rel="noopener"'));
        external++;
      } else file(ref,base);
    }
  }
  if (isHome) assert.equal(external,1);
}
function catalogue() {
  const raw = read('projects.json');
  const data = JSON.parse(raw);
  const { projects, categories, totals, brand } = data;
  assert.equal(brand,'Jace Reid · Kawaaoki');
  assert(Array.isArray(projects));
  assert.equal(projects.length,18);
  assert.equal(new Set(projects.map(p=>p.id)).size,18);
  assert.deepEqual(categories,groups);
  for (const c of categories) assert.equal(projects.filter(p=>p.category === c.label).length,c.count);
  assert.equal(raw,JSON.stringify(data,null,2)+'\n');
  assert.equal(read('data.js'),'window.KAWAAOKI = ' + raw.trimEnd() + ';\n');
  const covers = [];
  for (const [i,p] of projects.entries()) {
    const expected = edition[i];
    for (const k of ['id','index','folder','name','category','tests']) assert.equal(p[k],expected[k],p.id + ' ' + k);
    for (const k of ['subtitle','tagline','stack','previewLabel']) assert(nonempty(p[k]),p.id + ' ' + k);
    for (const k of ['description','highlights','tags']) assert(Array.isArray(p[k]) && p[k].every(nonempty));
    assert.equal(p.description.length,2);
    assert(p.highlights.length >= 4);
    assert(p.tags.length >= 3 && p.tags.length <= 5 && p.tags.includes('Tested') && p.tags.includes('Zero-build'));
    assert.equal(p.testsLabel,p.tests + ' tests passed');
    assert.equal(p.cover,'assets/covers/' + p.id + '.png');
    assert.equal(p.preview,'demos/' + p.id + '/index.html');
    assert(Array.isArray(p.gallery) && p.gallery.length === expected.images.length + 1);
    for (const [n,shot] of p.gallery.entries()) {
      assert(nonempty(shot.caption));
      assert.equal(shot.src,n ? 'assets/shots/' + p.id + '-' + n + '.png' : p.cover);
      const {width,height,bytes} = png(shot.src);
      if (n === 0) {
        assert.deepEqual([width,height],[1280,769]);
        assert(!covers.some(b=>b.equals(bytes)),'Repeated cover');
        covers.push(bytes);
      }
    }
    assert(Array.isArray(p.tiers) && p.tiers.length === 3);
    for (const [j,t] of p.tiers.entries()) {
      assert.equal(t.name,plans[j]);
      assert.equal(t.price,expected.prices[j]);
      assert(nonempty(t.scope) && nonempty(t.delivery));
      assert.match(t.delivery,/^[1-7] days?$/);
      assert.equal(t.revisions,j+1);
    }
    const base = dirname(file(p.preview));
    const files = Object.keys(runtime(p.id)).sort();
    assert.deepEqual(readdirSync(base,{recursive:true,withFileTypes:true}).filter(entry => entry.isFile())
      .map(entry => resolve(entry.parentPath,entry.name).slice(base.length+1)).sort(),files);
    for (const path of files) {
      const absolute = file(path,base);
      if (path.endsWith('.html')) references(read(absolute),base);
    }
  }
  assert.equal(covers.length,18);
  assert.deepEqual(totals,{products:18,tests:1150,minPrice:15});
  assert.equal(projects.reduce((sum,p)=>sum+p.tests,0),totals.tests);
  assert.equal(Math.min(...projects.map(p=>p.tiers[0].price)),totals.minPrice);
}
function site() {
  file('verify.sh');
  file('README.md');
  assert(statSync(resolve(root,'.nojekyll')).isFile());
  const html = read('index.html');
  references(html,root,true);
  assert.equal(html.match(/<h1\b/gi)?.length,1);
  assert(/<dialog\b/i.test(html) && /<meta name="color-scheme"/i.test(html));
  assert(!/javascript\s*:/i.test(html));
  const css = read('styles.css');
  assert(!/@import|@font-face|url\(\s*['"]?https?:/i.test(css));
  for (const theme of ['light','dark']) assert(new RegExp('\\[data-theme="' + theme + '"\\]\\s*\\{[^}]*--paper:').test(css));
  for (const [,src] of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
    if (!src.startsWith('data:')) file(src);
  }
  const app = read('app.js'), data = read('data.js');
  const sinks = ['inner'+'HTML','outer'+'HTML','insertAdjacent'+'HTML','document'+'.write','ev'+'al(', 'new'+'Function'];
  const network = ['fet'+'ch(','XMLHttp'+'Request','Web'+'Socket','send'+'Beacon'];
  const own = (html+app+data).replace(/\s+/g,'').toLowerCase();
  for (const term of [...sinks,...network]) assert(!own.includes(term.toLowerCase()),'Unexpected operation');
  assert(!/https?:\/\/|javascript\s*:/i.test(app + data));
  assert(!/\b[a-z][a-z0-9+.-]*:\/\//i.test(data));
}
try {
  const {files,hits} = scan(root);
  console.log('Text audit: ' + files + ' files, ' + hits + ' hits.');
  assert.equal(hits,0);
  catalogue();
  site();
  console.log('Catalog valid: 18 projects, 1150 tests, 0 issues.');
} catch (error) {
  console.error(error.message.slice(0,240));
  process.exitCode = 1;
}
