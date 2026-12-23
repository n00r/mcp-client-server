# Learn MCP tools

MCP (Model Context Protocol) is a standard way for an AI app to use outside tools.
A **server** offers tools. A **client** finds them and calls them.

```
Browser --HTTP--> web.js + client.js --MCP over stdin/stdout--> server.js
```

## Run it (Node 20 or newer)

```bash
npm install
npm start      # web app at http://localhost:4321
npm run demo   # the same conversation in the terminal
npm test       # checks everything
```

Port busy? `PORT=5000 npm start`

## Read the code in this order

1. `server.js`: defines four tools
2. `client.js`: connects, lists the tools, calls one
3. `web.js`: puts the client behind a web page (`index.html`)

## What happens

1. **Handshake**: `initialize`, its reply, then `notifications/initialized`
2. **Discover**: `tools/list` returns each tool's name, description and input schema
3. **Call**: `tools/call` sends a tool name and arguments, and gets back `content`

There is no AI model here: you choose the tool. In a real AI app the model reads
the `tools/list` descriptions and makes that choice.

## Try these

- `calculate`, divide by 0: the tool runs but reports a failure (`isError: true`)
- `calculate` with an empty number: the server rejects it before your function runs
- `add_note`, then `list_notes`: the server remembers. Restart and the notes are gone

## Exercise: add your own tool

Paste this in `server.js` above `return server;`, then restart `npm start`.
The page builds the form for you.

```js
server.registerTool(
  'shout',
  { description: 'Make text loud', inputSchema: z.object({ words: z.string() }) },
  async ({ words }) => text(words.toUpperCase() + '!'),
);
```

The "discovers all four tools" and "serves the page" tests will then fail, because
they expect exactly four. Updating them is part of the exercise.
