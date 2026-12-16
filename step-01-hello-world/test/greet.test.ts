import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

// The 2026-07-28 protocol has no handshake: every request carries its own
// protocol version and client details, so each call below stands alone.
const PROTOCOL_VERSION = "2026-07-28";
// Clients that have not moved to the new protocol yet send an older version.
// The handler serves them too, through a separate code path.
const OLDER_PROTOCOL_VERSION = "2025-06-18";

async function callGreet(name: string, id: number, version: string): Promise<unknown> {
  const worker = exports.default;
  if (!worker) throw new Error("The Worker has no default export.");
  const isCurrent = version === PROTOCOL_VERSION;
  const response = await worker.fetch("http://localhost/mcp", {
    method: "POST",
    headers: {
      // Real clients always send Host; the handler rejects requests without
      // it (403), as protection against DNS rebinding attacks.
      host: "localhost",
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": version,
      ...(isCurrent && { "mcp-method": "tools/call", "mcp-name": "greet" }),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: {
        name: "greet",
        arguments: { name },
        ...(isCurrent && {
          _meta: {
            "io.modelcontextprotocol/protocolVersion": version,
            "io.modelcontextprotocol/clientInfo": { name: "vitest", version: "1.0.0" },
            "io.modelcontextprotocol/clientCapabilities": {},
          },
        }),
      },
    }),
  });
  expect(response.status).toBe(200);
  return readJsonRpc(response);
}

// The server may answer with plain JSON or as a server-sent event stream,
// so read the JSON-RPC message from either.
async function readJsonRpc(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!response.headers.get("content-type")?.includes("text/event-stream")) {
    return JSON.parse(text);
  }
  const data = text
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice("data:".length).trim())
    .at(-1);
  if (data === undefined) throw new Error(`No data in event stream: ${text}`);
  return JSON.parse(data);
}

describe("greet", () => {
  // Both versions matter. greet answers so fast that calls on the current
  // protocol never overlap, so only the older path catches a shared McpServer.
  it.each([
    PROTOCOL_VERSION,
    OLDER_PROTOCOL_VERSION,
  ])("keeps 20 concurrent requests apart on protocol %s", async (version) => {
    const names = Array.from({ length: 20 }, (_, i) => `Customer ${i + 1}`);

    // Start all 20 calls at once, then wait for them together.
    const replies = await Promise.all(names.map((name, i) => callGreet(name, i + 1, version)));

    replies.forEach((reply, i) => {
      const expected = `Hello, ${names[i]}! Welcome to Stockroom.`;
      expect(reply).toMatchObject({
        jsonrpc: "2.0",
        id: i + 1,
        result: {
          content: [{ type: "text", text: expected }],
          structuredContent: { greeting: expected },
        },
      });
    });
  });
});
