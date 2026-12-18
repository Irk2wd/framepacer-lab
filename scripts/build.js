import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { samples } from '../src/samples.js';
import { toCsv } from '../src/csv.js';
import { webFiles, modules, demoNames } from './files.js';

const site = 'dist/site';
for (const dir of ['src', 'samples']) mkdirSync(`${site}/${dir}`, {recursive: true});
for (const file of webFiles) {
  copyFileSync('web/' + file, site + '/' + file);
}
for (const file of modules) copyFileSync(file, site + '/' + file);
const traces = samples();
for (const key of demoNames) {
  writeFileSync(`${site}/samples/${key}.csv`, toCsv(traces[key]));
}
console.log('Built dist/site');
