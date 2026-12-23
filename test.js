// Runs the real server, client and web app together: nothing is faked.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';

process.env.PORT = '0'; // any free port
const { client, web } = await import('./web.js');
if (!web.listening) await new Promise((done) => web.once('listening', done));
const url = `http://127.0.0.1:${web.address().port}`;

after(async () => {
  web.closeAllConnections();
  web.close();
  await client.close();
});

const call = async (name, args = {}) => {
  const result = await client.callTool({ name, arguments: args });
  return { text: result.content[0].text, isError: result.isError ?? false };
};
const post = (body, type = 'application/json') =>
  fetch(`${url}/api/call`, { method: 'POST', headers: { 'content-type': type }, body });

test('the client discovers all four tools', async () => {
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ['add_note', 'calculate', 'greet', 'list_notes']);
});

test('greet uses the name', async () => {
  assert.match((await call('greet', { name: 'Ada' })).text, /Hello, Ada!/);
});

test('calculate does all four operations', async () => {
  for (const [operation, expected] of [['add', '8'], ['subtract', '4'], ['multiply', '12'], ['divide', '3']]) {
    assert.deepEqual(await call('calculate', { operation, a: 6, b: 2 }), { text: expected, isError: false });
  }
});

test('dividing by zero is a tool error', async () => {
  assert.deepEqual(await call('calculate', { operation: 'divide', a: 1, b: 0 }), {
    text: 'Cannot divide by zero',
    isError: true,
  });
});

test('the server rejects input that breaks the schema', async () => {
  assert.equal((await call('calculate', { operation: 'add', a: 'six', b: 2 })).isError, true);
});

test('notes are remembered between calls', async () => {
  assert.equal((await call('list_notes')).text, 'No notes yet.');
  await call('add_note', { note: 'learn MCP' });
  assert.equal((await call('list_notes')).text, '1. learn MCP');
});

test('an unknown tool is rejected', async () => {
  await assert.rejects(client.callTool({ name: 'nope', arguments: {} }), /nope/);
});

test('the web app serves the page, the tools and the message log', async () => {
  assert.match(await (await fetch(url)).text(), /<title>/);
  const state = await (await fetch(`${url}/api/state`)).json();
  assert.equal(state.tools.length, 4);
  assert.equal(state.log[0].message.method, 'initialize');
});

test('the web app calls a tool and handles bad requests', async () => {
  const ok = await post(JSON.stringify({ name: 'greet', arguments: { name: 'Web' } }));
  assert.match((await ok.json()).result.content[0].text, /Hello, Web!/);
  assert.equal((await post('{broken')).status, 400);
  assert.equal((await post('null')).status, 502);
  assert.equal((await post(JSON.stringify({ name: 'nope' }))).status, 502);
  assert.equal((await post('{}', 'text/plain')).status, 415);
  assert.equal((await fetch(`${url}/missing`)).status, 404);
});
