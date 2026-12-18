import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { samples } from '../src/samples.js';
import { toCsv } from '../src/csv.js';

const site = 'dist/site';
for (const dir of ['src', 'samples']) mkdirSync(`${site}/${dir}`, {recursive: true});
for (const file of ['index.html', 'style.css', 'app.js', 'chart.js', 'mark.svg']) {
  copyFileSync('web/' + file, site + '/' + file);
}
for (const file of ['metrics.js', 'csv.js', 'samples.js']) copyFileSync('src/' + file, site + '/src/' + file);
for (const [key, frames] of Object.entries(samples())) {
  writeFileSync(`${site}/samples/${key}.csv`, toCsv(frames));
}
console.log('Built dist/site');
