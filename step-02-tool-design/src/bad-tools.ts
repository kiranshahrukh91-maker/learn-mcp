import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// ⚠️ A DELIBERATELY BAD tool, kept only for comparison with create_note in
// tools.ts. Nothing imports this file, so the server never offers this tool.
// See tool-design-comparison.md for what is wrong with it and why.

export function registerBadTools(server: McpServer, kv: KVNamespace): void {
  server.registerTool(
    // Vague name: it doesn't say what it does to a note, or use the words a
    // user would say ("save", "note down", "remember").
    "handle",
    {
      // No title, no description and no annotations.
      // Loose schema: one string with no limits and no description, so the
      // title, text and tag all get squeezed into it however the model likes.
      inputSchema: z.object({ data: z.string() }),
    },
    async ({ data }) => {
      // Throws on bad input instead of returning an error that says what to do.
      if (data === "") throw new Error("bad input");
      // Saves raw text with no metadata, so list_notes couldn't read it, and
      // two calls in the same millisecond would overwrite each other.
      await kv.put(`note:${Date.now()}`, data);
      // Returns no ID, so the model can't read or delete what it just made.
      return { content: [{ type: "text", text: "ok" }] };
    },
  );
}
