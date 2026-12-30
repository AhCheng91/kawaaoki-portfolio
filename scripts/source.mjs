import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { plans } from './inventory.mjs';

function readTiers(text, id) {
  const rows = text.split('\n').filter(line => line.startsWith('|')).map(line =>
    line.split('|').slice(1,-1).map(cell => cell.replaceAll('**','').trim()));
  const row = label => rows.find(cells => cells[0] === label);
  const heading = rows.find(cells => cells[1]?.startsWith('Basic'));
  const key = { cairn:'Customisation', trellis:'Starting board', glyph:'Custom patterns' }[id] || 'Scope';
  return plans.map((name, i) => {
    let amount, scope, delivery, rounds;
    if (id === 'markdown') {
      const section = text.split('### ' + name + ' — ')[1].split('###')[0];
      amount = section.split('\n')[0];
      [scope, delivery, rounds] = ['Scope','Turnaround','Revisions'].map(k => section.split('- ' + k + ': ')[1].split('\n')[0]);
    } else if (heading) {
      assert(heading[i+1].startsWith(name));
      amount = (row('Price') || heading)[i+1];
      scope = row(key)[i+1];
      delivery = (row('Delivery') || row('Turnaround'))[i+1];
      rounds = row('Revisions')[i+1];
    } else {
      [,amount,scope,delivery,rounds] = rows.find(cells => cells[0].split(' · ')[0] === name);
    }
    const price = Number(amount.match(/\$(\d+)$/)[1]);
    assert.match(rounds, /^\d+(?: rounds?)?$/);
    return { name, price, scope, delivery, revisions: parseInt(rounds, 10) };
  });
}

export async function facts(dir, project) {
  const read = file => readFile(join(dir, file), 'utf8');
  const doc = await read('README.md');
  // The README title uses the product name, sometimes followed by a different descriptor.
  const product = project.name.split(' · ')[0];
  assert.equal(doc.split(/\r?\n/)[0].slice(2).split(' · ')[0], product, project.id + ' name');
  const section = doc.split(/^## /m).find(part => /verification|checks|tests/i.test(part.split('\n')[0]));
  const counts = [...section.replaceAll('**','').matchAll(/\b(\d+)(?: of \1)? (?:Node )?tests\b/gi)];
  assert(counts.some(match => Number(match[1]) === project.tests), product + ' recorded count');
  const file = (await readdir(dir)).find(name => ['FIVERR_GIG.md','GIG_LISTING.md'].includes(name));
  return readTiers(file ? await read(file) : doc, project.id);
}
