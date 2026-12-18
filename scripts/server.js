import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { once } from 'node:events';
import { webFiles, modules, demoNames } from './files.js';

const types = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.svg':'image/svg+xml', '.csv':'text/csv'};

async function loadAssets() {
  const assets = new Map();
  const demos = demoNames.map(key => 'samples/' + key + '.csv');
  for (const file of [...webFiles, ...modules, ...demos]) {
    const contents = await readFile('dist/site/' + file);
    assets.set('/' + file, {contents, type:types[extname(file)]});
  }
  assets.set('/', assets.get('/index.html'));
  return assets;
}

export async function serve(port = 0) {
  const assets = await loadAssets();
  const server = createServer((request, response) => {
    const asset = assets.get(request.url.split('?')[0]);
    if (!asset) return response.writeHead(404).end();
    response.writeHead(200, {'Content-Type':asset.type + '; charset=utf-8', 'Cache-Control':'no-store'});
    response.end(asset.contents);
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  return server;
}
