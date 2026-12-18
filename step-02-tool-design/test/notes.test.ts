import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

// The 2026-07-28 protocol has no handshake: every request carries its own
// protocol version and client details, so each call below stands alone.
const PROTOCOL_VERSION = "2026-07-28";
// Clients that have not moved to the new protocol yet send an older version.
// The handler serves them too, through a separate code path.
const OLDER_PROTOCOL_VERSION = "2025-06-18";

interface ToolResult {
  isError?: boolean;
  content: { type: string; text: string }[];
  structuredContent?: Record<string, unknown>;
}

async function callTool(
  name: string,
  args: Record<string, unknown>,
  version = PROTOCOL_VERSION,
): Promise<ToolResult> {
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
      ...(isCurrent && { "mcp-method": "tools/call", "mcp-name": name }),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name,
        arguments: args,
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
  const message = (await readJsonRpc(response)) as { result?: ToolResult };
  if (!message.result) throw new Error(`No tool result: ${JSON.stringify(message)}`);
  return message.result;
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

function textOf(result: ToolResult): string {
  return result.content.map((item) => item.text).join("\n");
}

async function createAndGetId(args: Record<string, unknown>, version?: string): Promise<string> {
  const text = textOf(await callTool("create_note", args, version));
  const id = text.match(/note_[0-9a-f]{12}/)?.[0];
  if (!id) throw new Error(`No note ID in: ${text}`);
  return id;
}

describe("notes tools", () => {
  it("creates, lists, reads and deletes a note", async () => {
    const id = await createAndGetId({
      title: "Karachi Foods: price list",
      body: "Called Ali. Wants a price list on Friday.",
      tag: "call",
    });

    const list = textOf(await callTool("list_notes", {}));
    expect(list).toContain(id);
    // The list stays small: it never includes the note's text.
    expect(list).not.toContain("Called Ali");

    expect(textOf(await callTool("get_note", { id }))).toContain("Called Ali");

    expect((await callTool("delete_note", { id })).isError).toBeFalsy();
    expect((await callTool("get_note", { id })).isError).toBe(true);
    expect(textOf(await callTool("list_notes", {}))).not.toContain(id);
  });

  it("returns structured results beside the text", async () => {
    const created = await callTool("create_note", { title: "Lahore Mart: visit", body: "Monday." });
    const saved = created.structuredContent?.note as { id: string; tag: string };
    expect(saved).toMatchObject({ title: "Lahore Mart: visit", tag: "general" });

    const read = await callTool("get_note", { id: saved.id });
    expect(read.structuredContent).toMatchObject({ id: saved.id, body: "Monday." });

    const deleted = await callTool("delete_note", { id: saved.id });
    expect(deleted.structuredContent).toEqual({ deletedId: saved.id, title: "Lahore Mart: visit" });
  });

  it("filters by tag and pages through the rest", async () => {
    for (const n of [1, 2, 3]) {
      await createAndGetId({ title: `Order ${n}`, body: "Ten boxes.", tag: "order" });
    }
    await createAndGetId({ title: "Team lunch", body: "Thursday." });

    const first = textOf(await callTool("list_notes", { tag: "order", limit: 2 }));
    expect(first).toContain("Showing 2 of 3 notes.");
    const firstPage = await callTool("list_notes", { tag: "order", limit: 2 });
    expect(firstPage.structuredContent).toMatchObject({ total: 3, nextOffset: 2 });
    expect(first).not.toContain("Team lunch");
    const rest = textOf(await callTool("list_notes", { tag: "order", limit: 2, offset: 2 }));
    expect(rest).toContain("Showing 1 of 3 notes.");
  });

  // Each error must say what to do next, not just that something failed.
  it.each([
    ["an unknown tag", "create_note", { title: "T", body: "B", tag: "urgent" }, "call, meeting"],
    ["an empty title", "create_note", { title: "  ", body: "B" }, "Give a short title"],
    ["a badly shaped ID", "get_note", { id: "42" }, "Use list_notes"],
    ["a missing note", "get_note", { id: "note_000000000000" }, "Use list_notes"],
    ["deleting a missing note", "delete_note", { id: "note_000000000000" }, "Use list_notes"],
  ])("explains how to recover from %s", async (_label, tool, args, hint) => {
    const result = await callTool(tool, args);
    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain(hint);
  });

  // The older protocol path is the one that catches an McpServer shared
  // between requests, so both versions run.
  it.each([
    PROTOCOL_VERSION,
    OLDER_PROTOCOL_VERSION,
  ])("keeps 20 concurrent requests apart on protocol %s", async (version) => {
    const titles = Array.from({ length: 20 }, (_, i) => `Customer ${i + 1}`);
    const ids = await Promise.all(
      titles.map((title) => createAndGetId({ title, body: `About ${title}.` }, version)),
    );
    const notes = await Promise.all(ids.map((id) => callTool("get_note", { id }, version)));
    notes.forEach((note, i) => {
      expect(textOf(note)).toContain(`About ${titles[i]}.`);
    });
  });
});
