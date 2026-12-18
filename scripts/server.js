import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { once } from 'node:events';

const types = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.svg':'image/svg+xml', '.csv':'text/csv'};

export async function serve(port = 0) {
  const server = createServer(async (request, response) => {
    const path = request.url.split('?')[0];
    const file = path === '/' ? '/index.html' : path;
    if (!/^\/(?:samples\/|src\/)?[\w-]+\.(?:html|css|js|csv|svg)$/.test(file)) {
      response.writeHead(404).end();
      return;
    }
    try {
      const contents = await readFile('dist/site' + file);
      response.writeHead(200, {'Content-Type':types[extname(file)] + '; charset=utf-8', 'Cache-Control':'no-store'});
      response.end(contents);
    } catch {
      response.writeHead(404).end();
    }
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  return server;
}
