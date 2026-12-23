// THE WEB APP: a small page on top of the MCP client.
// Browser --HTTP--> web.js (holds the MCP client) --MCP--> server.js
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { connect } from './client.js';

const log = [];
export const client = await connect((direction, message) => {
  log.push({ direction, message, time: new Date().toLocaleTimeString() });
  if (log.length > 200) log.shift();
});
const { tools } = await client.listTools();


async function handle(req, res) {
  const json = (status, data) =>
    res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data));

  // Only answer this computer's own pages, so other websites can't call your tools.
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? '')) return json(403, { error: 'Local use only' });

  if (req.method === 'GET' && req.url === '/') {
    const page = await readFile(new URL('index.html', import.meta.url));
    return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page);
  }
  if (req.method === 'GET' && req.url === '/api/state') return json(200, { tools, log });

  if (req.method === 'POST' && req.url === '/api/call') {
    if (req.headers['content-type'] !== 'application/json') return json(415, { error: 'Send JSON' });
    let body = '';
    for await (const chunk of req.setEncoding('utf8')) body += chunk;
    let call;
    try {
      call = JSON.parse(body);
    } catch {
      return json(400, { error: 'Body is not valid JSON' });
    }
    try {
      const result = await client.callTool({ name: call?.name, arguments: call?.arguments });
      return json(200, { result, log });
    } catch (error) {
      // The request itself was rejected, e.g. a tool name that does not exist.
      return json(502, { error: error.message, log });
    }
  }
  json(404, { error: 'Not found' });
}

export const web = http.createServer((req, res) =>
  handle(req, res).catch((error) => {
    console.error(error);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }),
);
web.listen(process.env.PORT ?? 4321, '127.0.0.1', () =>
  console.log(`Open http://localhost:${web.address().port}`),
);
