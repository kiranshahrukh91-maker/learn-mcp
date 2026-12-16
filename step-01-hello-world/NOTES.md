Live MCP URL: https://learn-mcp-step-01.kiranshahrukh91.workers.dev/mcp

Status: step 01 completed on 16 December 2026 (tag `step-01-done`).

# Step 01 notes: Hello World

A small remote MCP server on Cloudflare Workers. It has two read-only tools and no sign-in yet (sign-in comes in step 04):

- `greet` takes a required `name` and returns a friendly greeting.
- `get_time` takes an optional IANA `timezone`, such as `Asia/Karachi`, and returns the current time. Without one it uses UTC.

## Where things are

| File | What it does |
| --- | --- |
| `src/index.ts` | Serves `/mcp`. The handler is created once, and a new `McpServer` is built for every request |
| `src/tools.ts` | The two tools, with their descriptions and Zod schemas |
| `test/greet.test.ts` | Sends 20 `greet` calls at once and checks that each reply has its own name |
| `cloudflare.config.ts` | The Worker's name, entry file and compatibility date |

## Run it on your computer

Run every command from inside `step-01-hello-world/`.

1. `npm install` (the first time only)
2. `npm run dev`
3. In a second terminal, run `npx @modelcontextprotocol/inspector`. Choose Streamable HTTP, connect to `http://localhost:5173/mcp`, then list the tools and run each one.

## Test it

- `npm test` runs the test in Cloudflare's own runtime. `npm run dev` doesn't need to be running.
- `npm run typecheck` checks the types.

The 20 calls are sent on the current MCP protocol (2026-07-28) and again on an older one (2025-06-18). With one shared `McpServer`, the older run fails with 500 errors. `greet` is too quick for the current run to catch that mistake.

## Deploy it

1. `npx cf auth login`, then approve it in the browser.
2. The first time only, choose a free workers.dev subdomain in the Cloudflare dashboard.
3. `npm run deploy`

Opening the live URL in a browser shows "Method not allowed". That is normal, because MCP clients send POST requests and a browser sends GET.

## Checked in real clients

- Claude, as a custom connector with no sign-in: `claude.png`
- ChatGPT, as a custom MCP server with no authentication: `chatgpt.png`
- MCP Inspector, against the local server: `inspector.png`

## What I built and why (my own words)

I learned to built a custom MCP server in order to connect a client(agent/coding agent) with the tools which I can offer on Cloud. We tested it againt 20 concurrent calls and for each request the new MCP was built so that eery request should standalone.

## Practice questions

Practice: 1 B, 2 D, 3 A, 4 C, 5 A, 6 C, 7 B, 8 D, 9 B, 10 C, 11 B, 12 C, 13 B, 14 A, 15 C

## Reflection

- What I learned: How to build a custom MCP server and deploy them on Cloudflare.
- What was hard and how I got past it: First time connection was a bit difficult when I opened up MCP inspector but with the guide provided in the step ,I went through it.
- What I will learn next on my own: I would learn how i can add more tools inside my server.
