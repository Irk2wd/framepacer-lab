import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { serve } from './server.js';

const server = await serve();
let browser;
try {
  const url = 'http://127.0.0.1:' + server.address().port;
  assert.equal((await fetch(url + '/samples/spikes.csv')).status, 200);
  assert.equal((await fetch(url + '/src/unknown.js')).status, 404);
  assert.equal((await fetch(url + '/cli.js')).status, 404);
  browser = await chromium.launch({channel:'chrome', headless:true});
  const page = await browser.newPage({viewport:{width:1440,height:960}});
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const text = id => page.locator('#' + id).innerText();
  const upload = csv => page.setInputFiles('#fileB', {name:'data.csv', mimeType:'text/csv',buffer:Buffer.from(csv)});
  await page.goto(url);
  await page.waitForSelector('#spans button');
  assert.equal(await text('status'), '检测到回退');
  assert.match(await text('metrics'), /76\.36/);
  for (const width of [1440, 980, 768, 390, 320]) {
    await page.setViewportSize({width, height:900});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow at ' + width);
    await page.screenshot({path:`dist/screen-${width}.png`, fullPage:true});
  }
  await page.click('#zoom');
  assert.equal(await text('zoom'), '查看全程');
  await page.locator('#spans button').nth(1).click();
  await page.locator('#graph').press('ArrowLeft');
  await page.click('#tuned');
  assert.equal(await text('status'), '通过回退检查');
  await page.selectOption('#target', '30');
  assert.match(await text('count'), /共 0 段/);
  await page.click('#swap');
  await page.click('#import');
  const before = await text('metrics');
  await upload('frame_ms\n0');
  await page.click('#apply');
  await page.waitForSelector('#error:not(:empty)');
  assert.match(await text('error'), /第 2 行/);
  assert.equal(await text('metrics'), before);
  await upload('frame_ms\n10\n30');
  await page.click('#apply');
  await page.waitForSelector('#loader', {state:'hidden'});
  assert.match(await text('metrics'), /50\.00/);
  const download = page.waitForEvent('download');
  await page.click('#export');
  const file = await download;
  const report = JSON.parse(await readFile(await file.path(), 'utf8'));
  assert.equal(report.candidate.fps, 50);
  assert.equal(report.target, 30);
  assert.equal(report.candidate.overCount, 0);
  assert.deepEqual(errors, []);
  console.log('Browser checks passed · responsive chart, comparison, validation, import and JSON export');
} finally {
  await browser?.close();
  server.close();
}
