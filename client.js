// THE MCP CLIENT: starts the server, asks which tools it has, and calls them.
// Run `npm run demo` to watch it work in the terminal.
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

// The transport carries messages. This one also reports each message it carries,
// which is only for learning: a normal client uses StdioClientTransport directly.
class LoggingTransport extends StdioClientTransport {
  constructor(options, onMessage) {
    super(options);
    this.report = onMessage;
  }
  async start() {
    const receive = this.onmessage; // set by the client just before start()
    this.onmessage = (message) => {
      this.report('received', message);
      receive(message);
    };
    await super.start();
  }
  async send(message) {
    this.report('sent', message);
    await super.send(message);
  }
}

export async function connect(onMessage = () => {}) {
  const transport = new LoggingTransport(
    { command: process.execPath, args: [fileURLToPath(new URL('server.js', import.meta.url))] },
    onMessage,
  );
  const client = new Client({ name: 'learning-client', version: '1.0.0' });
  await client.connect(transport); // starts server.js and does the handshake
  return client;
}

// Runs only for `node client.js`, not when web.js imports this file.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log('STEP 1: connect (handshake)');
  const client = await connect((direction, message) =>
    console.log(direction === 'sent' ? '  client -> server' : '  client <- server', JSON.stringify(message)),
  );

  console.log('\nSTEP 2: ask which tools exist');
  const { tools } = await client.listTools();
  console.log('Tools:', tools.map((t) => t.name).join(', '));

  console.log('\nSTEP 3: call a tool');
  const result = await client.callTool({ name: 'calculate', arguments: { operation: 'add', a: 2, b: 3 } });
  console.log('2 + 3 =', result.content[0].text);

  await client.close(); // also stops server.js
}
