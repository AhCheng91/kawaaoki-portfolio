import assert from 'node:assert/strict';
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { edition, groups, runtime } from './inventory.mjs';
import { facts } from './source.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const [flag, dir] = process.argv.slice(2);
assert(flag === '--source' && dir, 'Usage: node scripts/build-catalog.mjs --source PATH');
const source = resolve(dir);
const input = join(root, 'projects.json');
const catalog = JSON.parse(await readFile(input, 'utf8'));
const { projects } = catalog;
const found = (await readdir(source,{withFileTypes:true})).filter(d => d.isDirectory() && d.name.startsWith('fiverr-demo-'));
assert.equal(found.length,18);
assert.deepEqual(found.map(d => d.name).sort(), projects.map(p => p.folder).sort());
assert.deepEqual(catalog.categories, groups);
const copies = [];
for (const [i,p] of projects.entries()) {
  const spec = edition[i];
  for (const key of ['id','index','name','folder','category','tests']) assert.equal(p[key], spec[key], key);
  const folder = join(source, p.folder);
  assert.deepEqual(p.tiers, await facts(folder,p), p.id + ' tier terms');
  assert.deepEqual(p.tiers.map(t => t.price),spec.prices);
  const queue = (from,to) => copies.push([join(folder,from),join(root,to)]);
  assert.equal(p.cover, 'assets/covers/' + p.id + '.png');
  assert.equal(p.preview, 'demos/' + p.id + '/index.html');
  queue('gig-cover.png',p.cover);
  assert.equal(p.gallery.length,spec.images.length + 1);
  assert.equal(p.gallery[0].src,p.cover);
  spec.images.forEach((file,n) => {
    const output = 'assets/shots/' + p.id + '-' + (n+1) + '.png';
    assert.equal(p.gallery[n+1].src,output);
    queue(file,output);
  });
  const files = runtime(p.id);
  if (p.id === 'cardmint') {
    assert.deepEqual((await readdir(join(folder,'lib'))).sort(),Object.keys(files).filter(f=>f.startsWith('lib/')).map(f=>f.slice(4)).sort());
  }
  for (const [out,file] of Object.entries(files)) queue(file, 'demos/' + p.id + '/' + out);
}
catalog.totals = {
  products:projects.length, tests:projects.reduce((n,p)=>n+p.tests,0),
  minPrice:Math.min(...projects.map(p=>p.tiers[0].price))
};
assert.equal(catalog.totals.tests,1150);
for (const [src,out] of copies) {
  await mkdir(dirname(out),{recursive:true});
  await copyFile(src,out);
  assert((await readFile(src)).equals(await readFile(out)), out);
}
const json = JSON.stringify(catalog,null,2);
await writeFile(input,json + '\n');
await writeFile(join(root,'data.js'),'window.KAWAAOKI = ' + json + ';\n');
console.log(projects.length + ' projects, ' + copies.length + ' files copied and compared, ' +
  catalog.totals.tests + ' tests, from $' + catalog.totals.minPrice + '.');
