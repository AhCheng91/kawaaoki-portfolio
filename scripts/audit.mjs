import { readFileSync, readdirSync } from 'node:fs';
import { join, extname } from 'node:path';

export function scan(dir) {
  const parts = ['s'+'k-', 'api'+'_key', 'sec'+'ret', 'tok'+'en', 'Bearer'+' ', 'PRIVATE'+' '+'KEY', 'pass'+'word'];
  const extensions = new Set(['.html','.css','.js','.mjs','.json','.md','.sh','.txt','.svg']);
  let files = 0, hits = 0;
  function visit(folder) {
    for (const item of readdirSync(folder, {withFileTypes:true})) {
      const path = join(folder, item.name);
      if (item.isDirectory()) visit(path);
      else if (item.isFile() && extensions.has(extname(path).toLowerCase())) {
        files++;
        const raw = readFileSync(path,'latin1').toLowerCase();
        for (const part of parts) hits += raw.split(part.toLowerCase()).length - 1;
      }
    }
  }
  visit(dir);
  return { files, hits };
}
