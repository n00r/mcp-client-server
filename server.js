// THE MCP SERVER: owns the tools and runs them.
// It talks over stdin/stdout, so never console.log() here: that would corrupt
// the protocol. Use console.error() for debugging instead.
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';

const notes = []; // kept in memory, so notes vanish when the server stops

const text = (value) => ({ content: [{ type: 'text', text: value }] });

function createServer() {
  const server = new McpServer({ name: 'learning-server', version: '1.0.0' });

  // Every tool has: a name, a description, an input schema, and a function.

  // 1. The simplest tool: one input, one output.
  server.registerTool(
    'greet',
    {
      description: 'Say hello to someone',
      inputSchema: z.object({ name: z.string().describe('Who to greet') }),
    },
    async ({ name }) => text(`Hello, ${name}! This reply came from the MCP server.`),
  );

  // 2. Several typed inputs, and a tool that can fail.
  server.registerTool(
    'calculate',
    {
      description: 'Do basic maths on two numbers',
      inputSchema: z.object({
        operation: z.enum(['add', 'subtract', 'multiply', 'divide']).describe('What to do'),
        a: z.number().describe('First number'),
        b: z.number().describe('Second number'),
      }),
    },
    async ({ operation, a, b }) => {
      if (operation === 'divide' && b === 0) {
        // isError tells the caller that the tool ran but could not do the job.
        return { ...text('Cannot divide by zero'), isError: true };
      }
      const result = { add: a + b, subtract: a - b, multiply: a * b, divide: a / b }[operation];
      return text(String(result));
    },
  );

  // 3. A tool that changes something on the server.
  server.registerTool(
    'add_note',
    {
      description: 'Save a note on the server',
      inputSchema: z.object({ note: z.string().describe('The note to save') }),
    },
    async ({ note }) => {
      notes.push(note);
      return text(`Saved. The server now holds ${notes.length} note(s).`);
    },
  );

  // 4. A tool with no inputs, which reads what add_note saved.
  server.registerTool(
    'list_notes',
    { description: 'Show every saved note', inputSchema: z.object({}) },
    async () => text(notes.length ? notes.map((n, i) => `${i + 1}. ${n}`).join('\n') : 'No notes yet.'),
  );

  return server;
}

serveStdio(createServer);
